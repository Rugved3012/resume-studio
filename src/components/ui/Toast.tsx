import { create } from 'zustand';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

type ToastKind = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
  action?: { label: string; onClick: () => void };
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, 'id'>, ttl?: number) => void;
  dismiss: (id: number) => void;
}

let seq = 0;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t, ttl = 4200) => {
    const id = ++seq;
    set({ toasts: [...get().toasts.slice(-3), { ...t, id }] });
    window.setTimeout(() => get().dismiss(id), ttl);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = {
  success: (title: string, message?: string, action?: Toast['action']) => useToastStore.getState().push({ kind: 'success', title, message, action }),
  error: (title: string, message?: string) => useToastStore.getState().push({ kind: 'error', title, message }, 7000),
  info: (title: string, message?: string, action?: Toast['action']) => useToastStore.getState().push({ kind: 'info', title, message, action }),
  warning: (title: string, message?: string) => useToastStore.getState().push({ kind: 'warning', title, message }, 6000),
};

const ICONS: Record<ToastKind, JSX.Element> = {
  success: <CheckCircle2 className="h-4 w-4 text-emerald-500" />,
  error: <XCircle className="h-4 w-4 text-red-500" />,
  info: <Info className="h-4 w-4 text-brand-500" />,
  warning: <AlertTriangle className="h-4 w-4 text-amber-500" />,
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ type: 'spring', stiffness: 500, damping: 36 }}
            className={cn('pointer-events-auto flex items-start gap-2.5 rounded-lg border border-zinc-200 bg-white p-3 shadow-pop dark:border-zinc-800 dark:bg-zinc-900')}
          >
            <div className="mt-0.5">{ICONS[t.kind]}</div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t.title}</div>
              {t.message && <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{t.message}</div>}
              {t.action && (
                <button
                  type="button"
                  className="mt-1.5 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                  onClick={() => {
                    t.action!.onClick();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
