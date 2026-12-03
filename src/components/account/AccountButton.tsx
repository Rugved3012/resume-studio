import { Crown, UserRound } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/primitives';

/**
 * Top-bar account control. Hidden entirely when the API server isn't reachable
 * (offline use or static hosting), since accounts and payments need it.
 */
export function AccountButton() {
  const online = useAuthStore((s) => s.online);
  const user = useAuthStore((s) => s.user);
  const billingEnabled = useAuthStore((s) => s.billing.enabled);
  const pro = useAuthStore((s) => s.entitlement.pro);
  const openAuth = useAuthStore((s) => s.openAuth);
  const openUpgrade = useAuthStore((s) => s.openUpgrade);
  const setManageOpen = useAuthStore((s) => s.setManageOpen);

  if (!online) return null;

  if (!user) {
    return (
      <Button size="sm" variant="ghost" icon={<UserRound className="h-3.5 w-3.5" />} onClick={() => openAuth('signin')}>
        <span className="hidden sm:inline">Sign in</span>
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {billingEnabled && !pro && (
        <Button
          size="sm"
          variant="secondary"
          icon={<Crown className="h-3.5 w-3.5 text-amber-500" />}
          onClick={() => openUpgrade('Unlock Claude-powered AI, premium templates and Word export.')}
        >
          <span className="hidden md:inline">Upgrade</span>
        </Button>
      )}
      <button
        type="button"
        onClick={() => setManageOpen(true)}
        title={user.email}
        aria-label="Account"
        className="relative grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-semibold uppercase text-white ring-offset-2 ring-offset-white hover:ring-2 hover:ring-brand-400 dark:ring-offset-zinc-900"
      >
        {user.email.charAt(0)}
        {billingEnabled && pro && (
          <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-amber-400 text-zinc-900">
            <Crown className="h-2.5 w-2.5" />
          </span>
        )}
      </button>
    </div>
  );
}
