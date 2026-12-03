import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/cn';

export interface MenuItem {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export type MenuEntry = MenuItem | 'separator' | { heading: string };

/** Anchored dropdown menu with keyboard navigation, rendered in a portal to escape overflow clipping. */
export function Menu({ trigger, items, align = 'end', width = 220 }: { trigger: (props: { open: boolean; toggle: () => void }) => ReactNode; items: MenuEntry[]; align?: 'start' | 'end'; width?: number }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [activeIdx, setActiveIdx] = useState(-1);
  const actionable = items.filter((i): i is MenuItem => typeof i === 'object' && 'key' in i && !i.disabled);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) return;
    const r = anchorRef.current.getBoundingClientRect();
    const left = align === 'end' ? r.right - width : r.left;
    const maxLeft = window.innerWidth - width - 8;
    setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(left, maxLeft)) });
  }, [open, align, width]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !anchorRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % actionable.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (i <= 0 ? actionable.length - 1 : i - 1));
      } else if (e.key === 'Enter' && activeIdx >= 0) {
        e.preventDefault();
        actionable[activeIdx]?.onSelect();
        setOpen(false);
      }
    };
    const onScroll = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open, actionable, activeIdx]);

  useEffect(() => {
    if (!open) setActiveIdx(-1);
  }, [open]);

  return (
    <>
      <span ref={anchorRef} className="inline-flex">
        {trigger({ open, toggle: () => setOpen((o) => !o) })}
      </span>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={menuRef}
              role="menu"
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.12 }}
              style={{ top: pos.top, left: pos.left, width }}
              className="fixed z-[60] overflow-hidden rounded-lg border border-zinc-200 bg-white p-1 shadow-pop dark:border-zinc-800 dark:bg-zinc-900"
            >
              {items.map((item, i) => {
                if (item === 'separator') return <div key={`sep-${i}`} className="my-1 h-px bg-zinc-100 dark:bg-zinc-800" />;
                if ('heading' in item)
                  return (
                    <div key={`h-${i}`} className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      {item.heading}
                    </div>
                  );
                const isActive = actionable[activeIdx]?.key === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onMouseEnter={() => setActiveIdx(actionable.findIndex((a) => a.key === item.key))}
                    onClick={() => {
                      item.onSelect();
                      setOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-40',
                      item.danger ? 'text-red-600 dark:text-red-400' : 'text-zinc-700 dark:text-zinc-200',
                      isActive && (item.danger ? 'bg-red-50 dark:bg-red-500/10' : 'bg-zinc-100 dark:bg-zinc-800'),
                    )}
                  >
                    {item.icon && <span className="flex h-4 w-4 items-center justify-center text-zinc-400">{item.icon}</span>}
                    <span className="flex-1">{item.label}</span>
                    {item.hint && <span className="text-[10px] text-zinc-400">{item.hint}</span>}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
