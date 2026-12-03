import { create } from 'zustand';
import type { AccountUser, BillingConfig, Entitlement, SessionInfo } from '@/types/account';
import type { TemplateId } from '@/types/resume';

/** Templates that need Pro to export (anyone can preview them). */
export const PREMIUM_TEMPLATES: ReadonlySet<TemplateId> = new Set<TemplateId>(['creative-editorial', 'academic-cv']);

const NO_ENTITLEMENT: Entitlement = { pro: false, status: 'none', currentEnd: null, cancelAtCycleEnd: false };
const NO_BILLING: BillingConfig = { enabled: false, keyId: null, amount: null, currency: null, period: null, interval: null, planName: null };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export async function apiPost<T>(path: string, body: unknown = {}): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string } & T;
  if (!res.ok) throw new ApiError(json.error ?? `Request failed (${res.status})`, res.status, json.code);
  return json;
}

export type AuthView = 'signin' | 'signup';

interface AuthState {
  /** False until the first session check finishes (or fails because the API server isn't running). */
  ready: boolean;
  /** API server reachable: accounts and payments only exist when it is. */
  online: boolean;
  user: AccountUser | null;
  entitlement: Entitlement;
  billing: BillingConfig;

  authModal: AuthView | null;
  upgradeReason: string | null;
  manageOpen: boolean;

  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setEntitlement: (e: Entitlement) => void;

  openAuth: (view: AuthView) => void;
  closeAuth: () => void;
  /** Opens the upgrade dialog (or sign-in first, when signed out). */
  openUpgrade: (reason: string) => void;
  closeUpgrade: () => void;
  setManageOpen: (open: boolean) => void;
}

export const useAuthStore = create<AuthState>()((set, get) => {
  const apply = (s: SessionInfo) => set({ user: s.user, entitlement: s.entitlement, billing: s.billing, online: true, ready: true });

  return {
    ready: false,
    online: false,
    user: null,
    entitlement: NO_ENTITLEMENT,
    billing: NO_BILLING,
    authModal: null,
    upgradeReason: null,
    manageOpen: false,

    refresh: async () => {
      try {
        const res = await fetch('/api/auth/session', { credentials: 'same-origin' });
        if (!res.ok) throw new Error(String(res.status));
        apply((await res.json()) as SessionInfo);
      } catch {
        // No API server (offline / static hosting): no accounts, no paywall.
        set({ ready: true, online: false, user: null, entitlement: NO_ENTITLEMENT, billing: NO_BILLING });
      }
    },

    signIn: async (email, password) => {
      apply(await apiPost<SessionInfo>('/api/auth/login', { email, password }));
    },

    signUp: async (email, password) => {
      apply(await apiPost<SessionInfo>('/api/auth/signup', { email, password }));
    },

    signOut: async () => {
      await apiPost('/api/auth/logout').catch(() => undefined);
      set({ user: null, entitlement: NO_ENTITLEMENT, manageOpen: false });
    },

    setEntitlement: (entitlement) => set({ entitlement }),

    openAuth: (view) => set({ authModal: view }),
    closeAuth: () => set({ authModal: null }),
    openUpgrade: (reason) => {
      if (!get().user) set({ authModal: 'signup', upgradeReason: reason });
      else set({ upgradeReason: reason });
    },
    closeUpgrade: () => set({ upgradeReason: null }),
    setManageOpen: (manageOpen) => set({ manageOpen }),
  };
});

/** The paywall only exists when the server has payments configured. */
export const paywallActive = (): boolean => useAuthStore.getState().billing.enabled;

export const isPro = (): boolean => !paywallActive() || useAuthStore.getState().entitlement.pro;

export function useIsPro(): boolean {
  return useAuthStore((s) => !s.billing.enabled || s.entitlement.pro);
}

/**
 * Returns true when this export is allowed; otherwise opens the upgrade flow and returns false.
 * Note: these checks run in the browser, so they deter rather than enforce. Claude-powered AI is
 * the part that is enforced on the server.
 */
export function ensureCanExport(templateId: TemplateId, format: 'pdf' | 'docx'): boolean {
  if (isPro()) return true;
  if (format === 'docx') {
    useAuthStore.getState().openUpgrade('Word (.docx) export is a Pro feature.');
    return false;
  }
  if (PREMIUM_TEMPLATES.has(templateId)) {
    useAuthStore.getState().openUpgrade('This template is part of Pro. Switch to a free template, or upgrade to export it.');
    return false;
  }
  return true;
}

export function formatPrice(b: BillingConfig): string {
  if (b.amount === null || !b.currency) return '';
  const value = b.amount / 100;
  const money = new Intl.NumberFormat(b.currency === 'INR' ? 'en-IN' : undefined, {
    style: 'currency',
    currency: b.currency,
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
  const unit = b.period === 'monthly' ? 'month' : b.period === 'yearly' ? 'year' : b.period === 'weekly' ? 'week' : b.period === 'daily' ? 'day' : b.period;
  if (!unit) return money;
  return b.interval && b.interval > 1 ? `${money} / ${b.interval} ${unit}s` : `${money} / ${unit}`;
}
