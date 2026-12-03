import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { AccountUser, BillingConfig, Entitlement, SubscriptionStatus } from '../src/types/account';
import { db, nowSec } from './db';
import { HttpError, type Ctx } from './http';
import { requireUser } from './auth';

/**
 * Razorpay Subscriptions (monthly Pro).
 *
 * Flow:
 *  1. POST /api/billing/subscribe  → server creates a Razorpay subscription for the plan and returns its id.
 *  2. Browser opens Razorpay Checkout with that subscription id; the user authorises the mandate and pays.
 *  3. POST /api/billing/verify     → server checks the payment signature, re-fetches the subscription from
 *                                    Razorpay and stores its status. Pro is granted only from server-side data.
 *  4. POST /api/billing/webhook    → Razorpay notifies renewals, failures and cancellations (signature-checked).
 *
 * Environment: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_PLAN_ID, RAZORPAY_WEBHOOK_SECRET.
 * Use rzp_test_… keys while developing; nothing is charged in test mode.
 */

const KEY_ID = process.env.RAZORPAY_KEY_ID?.trim() || '';
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
const PLAN_ID = process.env.RAZORPAY_PLAN_ID?.trim() || '';
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
/** Number of billing cycles in the mandate (Razorpay requires a finite count). 120 monthly = 10 years. */
const TOTAL_COUNT = Number(process.env.RAZORPAY_TOTAL_COUNT) || 120;

export const billingEnabled = (): boolean => Boolean(KEY_ID && KEY_SECRET && PLAN_ID);

/* ------------------------------------------------------------------------------------------------
 * Razorpay REST client
 * ---------------------------------------------------------------------------------------------- */

interface RzpSubscription {
  id: string;
  status: SubscriptionStatus;
  current_end: number | null;
  ended_at: number | null;
  notes?: Record<string, string> | unknown[];
}

interface RzpPlan {
  id: string;
  period: string;
  interval: number;
  item: { name: string; amount: number; currency: string };
}

async function razorpay<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64')}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { description?: string } } & T;
  if (!res.ok) {
    const description = json.error?.description ?? `HTTP ${res.status}`;
    console.error(`[razorpay] ${method} ${path} failed: ${description}`);
    throw new HttpError(502, `Payment provider error: ${description}`);
  }
  return json;
}

let planCache: { at: number; plan: RzpPlan | null } | null = null;
const PLAN_TTL_MS = 10 * 60 * 1000;
const PLAN_FAILURE_TTL_MS = 60 * 1000;

async function getPlan(): Promise<RzpPlan | null> {
  if (!billingEnabled()) return null;
  if (planCache && Date.now() - planCache.at < (planCache.plan ? PLAN_TTL_MS : PLAN_FAILURE_TTL_MS)) return planCache.plan;
  try {
    const plan = await razorpay<RzpPlan>('GET', `/plans/${encodeURIComponent(PLAN_ID)}`);
    planCache = { at: Date.now(), plan };
    return plan;
  } catch {
    // Keep a previously fetched plan; otherwise remember the failure briefly instead of retrying per request.
    planCache = { at: Date.now(), plan: planCache?.plan ?? null };
    return planCache.plan;
  }
}

export async function billingConfig(): Promise<BillingConfig> {
  const plan = await getPlan();
  return {
    enabled: billingEnabled(),
    keyId: billingEnabled() ? KEY_ID : null,
    amount: plan?.item.amount ?? null,
    currency: plan?.item.currency ?? null,
    period: plan?.period ?? null,
    interval: plan?.interval ?? null,
    planName: plan?.item.name ?? null,
  };
}

/* ------------------------------------------------------------------------------------------------
 * Entitlements
 * ---------------------------------------------------------------------------------------------- */

interface SubRow {
  user_id: string;
  razorpay_subscription_id: string;
  status: SubscriptionStatus;
  current_end: number | null;
  cancel_at_cycle_end: number;
}

function getSubRow(userId: string): SubRow | undefined {
  return db.prepare('SELECT user_id, razorpay_subscription_id, status, current_end, cancel_at_cycle_end FROM subscriptions WHERE user_id = ?').get(userId) as SubRow | undefined;
}

const NO_ENTITLEMENT: Entitlement = { pro: false, status: 'none', currentEnd: null, cancelAtCycleEnd: false };

export function entitlementFor(user: AccountUser | null): Entitlement {
  if (!user) return NO_ENTITLEMENT;
  const row = getSubRow(user.id);
  if (!row) return NO_ENTITLEMENT;
  const now = nowSec();
  const paidUp = row.current_end !== null && row.current_end > now;
  let pro: boolean;
  switch (row.status) {
    case 'active':
    case 'authenticated':
      pro = true;
      break;
    case 'pending': // a renewal charge failed and Razorpay is retrying: keep access during retries
      pro = true;
      break;
    case 'cancelled':
    case 'completed':
      pro = paidUp; // keep what they paid for until the period ends
      break;
    default: // created (never paid), halted, expired, paused
      pro = false;
  }
  return { pro, status: row.status, currentEnd: row.current_end, cancelAtCycleEnd: row.cancel_at_cycle_end === 1 };
}

/** Pro is required only when payments are switched on; without Razorpay keys everything is free. */
export function requirePro(ctx: Ctx): void {
  if (!billingEnabled()) return;
  const user = requireUser(ctx);
  if (!entitlementFor(user).pro) throw new HttpError(402, 'This is a Pro feature. Upgrade to use Claude-powered AI.', 'pro_required');
}

function saveSubscription(userId: string, sub: RzpSubscription, cancelAtCycleEnd?: boolean): void {
  const existing = getSubRow(userId);
  const cancelFlag = cancelAtCycleEnd ?? (existing?.razorpay_subscription_id === sub.id ? existing.cancel_at_cycle_end === 1 : false);
  db.prepare(
    `INSERT INTO subscriptions (user_id, razorpay_subscription_id, status, current_end, cancel_at_cycle_end, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       razorpay_subscription_id = excluded.razorpay_subscription_id,
       status = excluded.status,
       current_end = excluded.current_end,
       cancel_at_cycle_end = excluded.cancel_at_cycle_end,
       updated_at = excluded.updated_at`,
  ).run(userId, sub.id, sub.status, sub.current_end ?? existing?.current_end ?? null, cancelFlag ? 1 : 0, nowSec());
}

/* ------------------------------------------------------------------------------------------------
 * Handlers
 * ---------------------------------------------------------------------------------------------- */

function assertEnabled(): void {
  if (!billingEnabled()) throw new HttpError(503, 'Payments are not configured on this server.');
}

export async function handleSubscribe(ctx: Ctx): Promise<{ subscriptionId: string; keyId: string; email: string }> {
  assertEnabled();
  const user = requireUser(ctx);
  const ent = entitlementFor(user);
  if (ent.pro) {
    throw new HttpError(
      409,
      ent.cancelAtCycleEnd
        ? 'Your Pro access is still active until the end of the paid period. You can subscribe again after it ends.'
        : 'You already have an active Pro subscription.',
    );
  }

  // Reuse an unpaid subscription so abandoned checkouts don't pile up in Razorpay.
  const row = getSubRow(user.id);
  if (row && row.status === 'created') {
    return { subscriptionId: row.razorpay_subscription_id, keyId: KEY_ID, email: user.email };
  }

  const sub = await razorpay<RzpSubscription>('POST', '/subscriptions', {
    plan_id: PLAN_ID,
    total_count: TOTAL_COUNT,
    quantity: 1,
    customer_notify: 1,
    notes: { user_id: user.id, email: user.email },
  });
  saveSubscription(user.id, sub, false);
  return { subscriptionId: sub.id, keyId: KEY_ID, email: user.email };
}

const VerifyBody = z.object({
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_subscription_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
});

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export async function handleVerify(ctx: Ctx): Promise<{ entitlement: Entitlement }> {
  assertEnabled();
  const user = requireUser(ctx);
  const parsed = VerifyBody.safeParse(ctx.body);
  if (!parsed.success) throw new HttpError(400, 'Invalid payment confirmation.');
  const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = parsed.data;

  const row = getSubRow(user.id);
  if (!row || row.razorpay_subscription_id !== razorpay_subscription_id) throw new HttpError(400, 'This subscription does not belong to your account.');

  const expected = createHmac('sha256', KEY_SECRET).update(`${razorpay_payment_id}|${razorpay_subscription_id}`).digest('hex');
  if (!safeEqualHex(expected, razorpay_signature)) throw new HttpError(400, 'Payment signature check failed.');

  // Trust Razorpay's own record of the subscription, not the browser.
  const sub = await razorpay<RzpSubscription>('GET', `/subscriptions/${encodeURIComponent(razorpay_subscription_id)}`);
  saveSubscription(user.id, sub, false);
  return { entitlement: entitlementFor(user) };
}

export async function handleCancel(ctx: Ctx): Promise<{ entitlement: Entitlement }> {
  assertEnabled();
  const user = requireUser(ctx);
  const row = getSubRow(user.id);
  if (!row || !['active', 'authenticated', 'pending'].includes(row.status)) throw new HttpError(400, 'There is no active subscription to cancel.');
  const sub = await razorpay<RzpSubscription>('POST', `/subscriptions/${encodeURIComponent(row.razorpay_subscription_id)}/cancel`, { cancel_at_cycle_end: 1 });
  saveSubscription(user.id, sub, true);
  return { entitlement: entitlementFor(user) };
}

/** Razorpay webhook: verifies the HMAC of the raw body, de-duplicates by event id, updates the subscription. */
export function handleWebhook(ctx: Ctx): { ok: true } {
  if (!WEBHOOK_SECRET) throw new HttpError(503, 'Webhook secret is not configured.');
  const signature = String(ctx.req.headers['x-razorpay-signature'] ?? '');
  const expected = createHmac('sha256', WEBHOOK_SECRET).update(ctx.raw).digest('hex');
  if (!signature || !safeEqualHex(expected, signature)) throw new HttpError(400, 'Invalid webhook signature.');

  const event = ctx.body as { event?: string; payload?: { subscription?: { entity?: RzpSubscription } } };
  const eventId = String(ctx.req.headers['x-razorpay-event-id'] ?? '');
  if (eventId) {
    const inserted = db.prepare('INSERT OR IGNORE INTO webhook_events (id, event, received_at) VALUES (?, ?, ?)').run(eventId, event.event ?? '', nowSec());
    if (inserted.changes === 0) return { ok: true }; // already processed
  }

  const sub = event.payload?.subscription?.entity;
  if (!sub?.id || !event.event?.startsWith('subscription.')) return { ok: true };

  const owner = db.prepare('SELECT user_id FROM subscriptions WHERE razorpay_subscription_id = ?').get(sub.id) as { user_id: string } | undefined;
  const noteUser = !Array.isArray(sub.notes) ? sub.notes?.user_id : undefined;
  const userId = owner?.user_id ?? noteUser;
  if (!userId || !db.prepare('SELECT 1 FROM users WHERE id = ?').get(userId)) {
    console.warn(`[webhook] ${event.event} for unknown subscription ${sub.id}`);
    return { ok: true };
  }
  saveSubscription(userId, sub, event.event === 'subscription.cancelled' ? true : undefined);
  console.log(`[webhook] ${event.event} ${sub.id} → ${sub.status}`);
  return { ok: true };
}
