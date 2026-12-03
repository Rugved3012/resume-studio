/** Minimal typing and loader for Razorpay Standard Checkout (loaded only when someone upgrades). */

export interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  prefill?: { email?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', cb: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error('Could not load Razorpay Checkout. Check your internet connection.'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export type CheckoutOutcome = { kind: 'paid'; response: RazorpaySuccess } | { kind: 'dismissed' } | { kind: 'failed'; message: string };

/** Opens Checkout for a subscription and resolves when the user pays, closes it, or the payment fails. */
export async function openSubscriptionCheckout(opts: { keyId: string; subscriptionId: string; email: string; description: string }): Promise<CheckoutOutcome> {
  await loadScript();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error('Razorpay Checkout did not initialise.');
  return new Promise<CheckoutOutcome>((resolve) => {
    let settled = false;
    const done = (o: CheckoutOutcome) => {
      if (!settled) {
        settled = true;
        resolve(o);
      }
    };
    const rzp = new Razorpay({
      key: opts.keyId,
      subscription_id: opts.subscriptionId,
      name: 'Resume Studio',
      description: opts.description,
      prefill: { email: opts.email },
      theme: { color: '#4f46e5' },
      handler: (response) => done({ kind: 'paid', response }),
      modal: { ondismiss: () => done({ kind: 'dismissed' }) },
    });
    rzp.on('payment.failed', (resp) => done({ kind: 'failed', message: resp.error?.description ?? 'Payment failed.' }));
    rzp.open();
  });
}
