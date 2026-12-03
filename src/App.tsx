import { useEffect } from 'react';
import { useActiveResume, useStudioStore } from '@/store/studioStore';
import { useThemeMode } from '@/hooks/useThemeMode';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Toaster } from '@/components/ui/Toast';
import { PrintRoot } from '@/components/print/PrintRoot';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { Studio } from '@/components/studio/Studio';
import { AccountModals } from '@/components/account/AccountModals';

export default function App() {
  useThemeMode();
  const resume = useActiveResume();
  const activeId = useStudioStore((s) => s.activeId);
  const setActive = useStudioStore((s) => s.setActive);
  useKeyboardShortcuts(!!resume);

  // A dangling activeId (e.g. deleted in another tab) falls back to the dashboard.
  useEffect(() => {
    if (activeId && !resume) setActive(null);
  }, [activeId, resume, setActive]);

  // Keep multiple tabs in sync: re-read persisted state when another tab writes it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'resume-studio:data') void useStudioStore.persist.rehydrate();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <ErrorBoundary fullScreen label="Resume Studio">
      <div className="h-full bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        {resume ? (
          <ErrorBoundary key={resume.id} label="Studio">
            <Studio resume={resume} />
          </ErrorBoundary>
        ) : (
          <Dashboard />
        )}
      </div>
      <PrintRoot />
      <AccountModals />
      <Toaster />
    </ErrorBoundary>
  );
}
