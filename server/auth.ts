import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { AccountUser } from '../src/types/account';
import { db, nowSec, pruneSessions } from './db';
import { HttpError, isSecureRequest, serializeCookie, type Ctx } from './http';

export const SESSION_COOKIE = 'rs_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

/* ------------------------------------------------------------------------------------------------
 * Password hashing: scrypt (memory-hard), per-user random salt, constant-time comparison.
 * Stored as  scrypt$N$r$p$saltB64$hashB64  so parameters can be raised later.
 * ---------------------------------------------------------------------------------------------- */

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function scryptAsync(password: string, salt: Buffer, N: number, r: number, p: number, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, { N, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, SCRYPT.N, SCRYPT.r, SCRYPT.p, SCRYPT.keylen);
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), key.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, saltB64, hashB64] = stored.split('$');
  if (algo !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const key = await scryptAsync(password, Buffer.from(saltB64, 'base64'), Number(n), Number(r), Number(p), expected.length);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// A fixed hash used to spend the same time when the email doesn't exist (avoids user enumeration by timing).
const DUMMY_HASH = await hashPassword(randomBytes(16).toString('hex'));

/* ------------------------------------------------------------------------------------------------
 * Sessions: random 256-bit token in an HttpOnly cookie; only its SHA-256 is stored server-side.
 * ---------------------------------------------------------------------------------------------- */

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

function startSession(ctx: Ctx, userId: string): void {
  const token = randomBytes(32).toString('base64url');
  const now = nowSec();
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(sha256(token), userId, now, now + SESSION_TTL_SECONDS);
  ctx.setCookies.push(serializeCookie(SESSION_COOKIE, token, { maxAgeSeconds: SESSION_TTL_SECONDS, secure: isSecureRequest(ctx.req) }));
  if (Math.random() < 0.05) pruneSessions();
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  created_at: number;
}

const toUser = (row: UserRow): AccountUser => ({ id: row.id, email: row.email, createdAt: row.created_at });

/** Returns the signed-in user for this request, or null. */
export function currentUser(ctx: Ctx): AccountUser | null {
  const token = ctx.cookies[SESSION_COOKIE];
  if (!token) return null;
  const row = db
    .prepare('SELECT u.id, u.email, u.password_hash, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .get(sha256(token), nowSec()) as UserRow | undefined;
  return row ? toUser(row) : null;
}

export function requireUser(ctx: Ctx): AccountUser {
  const user = currentUser(ctx);
  if (!user) throw new HttpError(401, 'Please sign in first.', 'auth_required');
  return user;
}

/* ------------------------------------------------------------------------------------------------
 * Brute-force protection: at most 10 failed sign-ins per IP+email per 15 minutes.
 * ---------------------------------------------------------------------------------------------- */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const failures = new Map<string, { count: number; first: number }>();

function checkRateLimit(key: string): void {
  const f = failures.get(key);
  if (f && Date.now() - f.first < WINDOW_MS && f.count >= MAX_FAILURES) {
    throw new HttpError(429, 'Too many attempts. Please wait 15 minutes and try again.');
  }
}

function recordFailure(key: string): void {
  const f = failures.get(key);
  if (!f || Date.now() - f.first >= WINDOW_MS) failures.set(key, { count: 1, first: Date.now() });
  else f.count += 1;
  if (failures.size > 10_000) failures.clear();
}

/* ------------------------------------------------------------------------------------------------
 * Handlers
 * ---------------------------------------------------------------------------------------------- */

const Credentials = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(200, 'Password is too long.'),
});

function parseCredentials(body: unknown) {
  const r = Credentials.safeParse(body);
  if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? 'Invalid email or password.');
  return r.data;
}

export async function handleSignup(ctx: Ctx): Promise<{ user: AccountUser }> {
  const { email, password } = parseCredentials(ctx.body);
  checkRateLimit(`signup:${ctx.ip}`);
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    recordFailure(`signup:${ctx.ip}`);
    throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
  }
  const user: UserRow = { id: randomUUID(), email, password_hash: await hashPassword(password), created_at: nowSec() };
  db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)').run(user.id, user.email, user.password_hash, user.created_at);
  startSession(ctx, user.id);
  return { user: toUser(user) };
}

export async function handleLogin(ctx: Ctx): Promise<{ user: AccountUser }> {
  const { email, password } = parseCredentials(ctx.body);
  const key = `login:${ctx.ip}:${email}`;
  checkRateLimit(key);
  const row = db.prepare('SELECT id, email, password_hash, created_at FROM users WHERE email = ?').get(email) as UserRow | undefined;
  const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) {
    recordFailure(key);
    throw new HttpError(401, 'Incorrect email or password.');
  }
  failures.delete(key);
  startSession(ctx, row.id);
  return { user: toUser(row) };
}

export function handleLogout(ctx: Ctx): { ok: true } {
  const token = ctx.cookies[SESSION_COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  ctx.setCookies.push(serializeCookie(SESSION_COOKIE, '', { maxAgeSeconds: 0, secure: isSecureRequest(ctx.req) }));
  return { ok: true };
}
