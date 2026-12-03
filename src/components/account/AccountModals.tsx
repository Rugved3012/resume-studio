import { useEffect, useState, type FormEvent } from 'react';
import { Check, Crown, LogOut } from 'lucide-react';
import { ApiError, apiPost, formatPrice, useAuthStore } from '@/store/authStore';
import { openSubscriptionCheckout } from '@/services/account/razorpayCheckout';
import type { Entitlement } from '@/types/account';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { Badge, Button, Field, TextInput } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Toast';

const PRO_FEATURES = [
  'Claude-powered AI: deep ATS review, smarter bullet rewrites, JD keyword extraction and cover letters',
  'Premium templates: Creative Editorial and Academic CV',
  'Word (.docx) export',
];

const formatDate = (unix: number | null) => (unix ? new Date(unix * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function AuthModal() {
  const view = useAuthStore((s) => s.authModal);
  const openAuth = useAuthStore((s) => s.openAuth);
  const closeAuth = useAuthStore((s) => s.closeAuth);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const upgradeReason = useAuthStore((s) => s.upgradeReason);
  const closeUpgrade = useAuthStore((s) => s.closeUpgrade);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setError(null);
    setPassword('');
  }, [view]);

  const close = () => {
    closeAuth();
    closeUpgrade(); // abandoning sign-in also abandons the pending upgrade
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (view === 'signup') await signUp(email, password);
      else await signIn(email, password);
      closeAuth(); // keep upgradeReason: the upgrade dialog opens next if one was pending
      toast.success(view === 'signup' ? 'Account created' : 'Signed in');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Is the API running?');
    } finally {
      setBusy(false);
    }
  };

  const isSignup = view === 'signup';
  return (
    <Modal
      open={view !== null}
      onClose={close}
      title={isSignup ? 'Create your account' : 'Sign in'}
      description={upgradeReason ? `${upgradeReason} Sign in or create an account to continue.` : 'Your resumes stay in this browser; the account is used for Pro.'}
      width="max-w-sm"
    >
      <form onSubmit={submit} className="space-y-3">
        <Field label="Email">
          <TextInput type="email" autoComplete="email" required value={email} onValueChange={setEmail} autoFocus />
        </Field>
        <Field label="Password" hint={isSignup ? 'At least 8 characters.' : undefined}>
          <TextInput
            type="password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            required
            minLength={isSignup ? 8 : undefined}
            value={password}
            onValueChange={setPassword}
          />
        </Field>
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" loading={busy}>
          {isSignup ? 'Create account' : 'Sign in'}
        </Button>
        <p className="text-center text-xs text-zinc-500">
          {isSignup ? 'Already have an account? ' : 'New here? '}
          <button type="button" className="font-medium text-brand-600 hover:underline" onClick={() => openAuth(isSignup ? 'signin' : 'signup')}>
            {isSignup ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </form>
    </Modal>
  );
}

function UpgradeModal() {
  const reason = useAuthStore((s) => s.upgradeReason);
  const authOpen = useAuthStore((s) => s.authModal !== null);
  const user = useAuthStore((s) => s.user);
  const billing = useAuthStore((s) => s.billing);
  const entitlement = useAuthStore((s) => s.entitlement);
  const closeUpgrade = useAuthStore((s) => s.closeUpgrade);
  const setEntitlement = useAuthStore((s) => s.setEntitlement);
  const [busy, setBusy] = useState(false);
  const price = formatPrice(billing);

  const open = reason !== null && !authOpen && !!user;

  // Signing in can reveal the user is already Pro: nothing to buy.
  useEffect(() => {
    if (open && entitlement.pro) {
      closeUpgrade();
      toast.success('You already have Pro', 'Try that again; it is unlocked now.');
    }
  }, [open, entitlement.pro, closeUpgrade]);

  const subscribe = async () => {
    setBusy(true);
    try {
      const { subscriptionId, keyId, email } = await apiPost<{ subscriptionId: string; keyId: string; email: string }>('/api/billing/subscribe');
      const outcome = await openSubscriptionCheckout({ keyId, subscriptionId, email, description: price ? `Pro · ${price}` : 'Pro subscription' });
      if (outcome.kind === 'dismissed') return;
      if (outcome.kind === 'failed') {
        toast.error('Payment failed', outcome.message);
        return;
      }
      const { entitlement: ent } = await apiPost<{ entitlement: Entitlement }>('/api/billing/verify', outcome.response);
      setEntitlement(ent);
      closeUpgrade();
      if (ent.pro) toast.success('Welcome to Pro! 🎉', 'All Pro features are unlocked.');
      else toast.info('Payment received', 'Your subscription is being activated; this can take a minute.');
    } catch (e) {
      toast.error('Could not start checkout', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={closeUpgrade}
      title="Upgrade to Pro"
      description={reason ?? undefined}
      width="max-w-md"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={closeUpgrade}>
            Not now
          </Button>
          <Button variant="primary" size="sm" icon={<Crown className="h-3.5 w-3.5" />} loading={busy} onClick={() => void subscribe()}>
            Subscribe{price ? ` · ${price}` : ''}
          </Button>
        </>
      }
    >
      <ul className="space-y-2">
        {PRO_FEATURES.map((f) => (
          <li key={f} className="flex gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            {f}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[11px] leading-relaxed text-zinc-500">
        Billed {billing.period ?? 'monthly'} through Razorpay (UPI, cards, netbanking). Cancel anytime; Pro stays active until the end of the period you paid for. The free
        version keeps all editing, the offline AI engine and PDF export of free templates.
      </p>
    </Modal>
  );
}

function ManageModal() {
  const open = useAuthStore((s) => s.manageOpen);
  const setOpen = useAuthStore((s) => s.setManageOpen);
  const user = useAuthStore((s) => s.user);
  const billing = useAuthStore((s) => s.billing);
  const ent = useAuthStore((s) => s.entitlement);
  const setEntitlement = useAuthStore((s) => s.setEntitlement);
  const openUpgrade = useAuthStore((s) => s.openUpgrade);
  const signOut = useAuthStore((s) => s.signOut);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);

  const cancel = async () => {
    setBusy(true);
    try {
      const { entitlement } = await apiPost<{ entitlement: Entitlement }>('/api/billing/cancel');
      setEntitlement(entitlement);
      toast.success('Subscription cancelled', entitlement.currentEnd ? `Pro stays active until ${formatDate(entitlement.currentEnd)}.` : undefined);
    } catch (e) {
      toast.error('Could not cancel', (e as Error).message);
    } finally {
      setBusy(false);
      setConfirmCancel(false);
    }
  };

  const statusLine = ent.pro
    ? ent.cancelAtCycleEnd
      ? `Cancelled. Pro ends on ${formatDate(ent.currentEnd)}.`
      : ent.status === 'pending'
        ? 'Your last renewal payment failed; Razorpay is retrying it.'
        : ent.currentEnd
          ? `Renews on ${formatDate(ent.currentEnd)}.`
          : 'Active.'
    : ent.status === 'halted'
      ? 'Paused after repeated failed payments.'
      : 'Free plan.';

  return (
    <>
      <Modal open={open && !!user} onClose={() => setOpen(false)} title="Account" width="max-w-sm">
        <div className="space-y-4 text-sm">
          <div>
            <p className="text-xs text-zinc-500">Signed in as</p>
            <p className="font-medium text-zinc-900 dark:text-zinc-100">{user?.email}</p>
          </div>
          {billing.enabled && (
            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">Plan</span>
                {ent.pro ? <Badge tone="brand">Pro</Badge> : <Badge>Free</Badge>}
              </div>
              <p className="mt-1 text-xs text-zinc-500">{statusLine}</p>
              <div className="mt-3 flex gap-2">
                {ent.pro && !ent.cancelAtCycleEnd && (
                  <Button size="sm" variant="secondary" onClick={() => setConfirmCancel(true)} loading={busy}>
                    Cancel subscription
                  </Button>
                )}
                {!ent.pro && (
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<Crown className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setOpen(false);
                      openUpgrade('Unlock Claude-powered AI, premium templates and Word export.');
                    }}
                  >
                    Upgrade to Pro
                  </Button>
                )}
              </div>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={<LogOut className="h-3.5 w-3.5" />}
            onClick={() => {
              void signOut();
              toast.info('Signed out');
            }}
          >
            Sign out
          </Button>
        </div>
      </Modal>
      <ConfirmDialog
        open={confirmCancel}
        title="Cancel Pro?"
        message={`You won't be charged again. Pro stays active until ${formatDate(ent.currentEnd) || 'the end of the paid period'}.`}
        confirmLabel="Cancel subscription"
        danger
        onConfirm={() => void cancel()}
        onClose={() => setConfirmCancel(false)}
      />
    </>
  );
}

/** Mounted once at the app root. Also loads the session on startup. */
export function AccountModals() {
  const refresh = useAuthStore((s) => s.refresh);
  const ready = useAuthStore((s) => s.ready);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  if (!ready) return null;
  return (
    <>
      <AuthModal />
      <UpgradeModal />
      <ManageModal />
    </>
  );
}
