/** Wire types shared by the API server and the browser client. */

export interface AccountUser {
  id: string;
  email: string;
  createdAt: number;
}

export type SubscriptionStatus =
  | 'none'
  | 'created'
  | 'authenticated'
  | 'active'
  | 'pending'
  | 'halted'
  | 'cancelled'
  | 'completed'
  | 'expired'
  | 'paused';

export interface Entitlement {
  /** True while the user may use Pro features (includes the paid-up period after cancelling). */
  pro: boolean;
  status: SubscriptionStatus;
  /** Unix seconds: end of the current paid period, if known. */
  currentEnd: number | null;
  /** The user cancelled; Pro ends at currentEnd and will not renew. */
  cancelAtCycleEnd: boolean;
}

export interface BillingConfig {
  /** False when Razorpay keys are not configured: every feature is free in that case. */
  enabled: boolean;
  keyId: string | null;
  /** Price in the smallest currency unit (paise for INR). */
  amount: number | null;
  currency: string | null;
  period: string | null;
  interval: number | null;
  planName: string | null;
}

export interface SessionInfo {
  user: AccountUser | null;
  entitlement: Entitlement;
  billing: BillingConfig;
}
