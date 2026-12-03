import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Copy, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/store/uiStore';
import { IconButton } from '@/components/ui/primitives';
import { DragHandle, type DragHandleProps } from './SortableList';

/** Collapsible card wrapping a single entry (role, degree, project…) inside a section. */
export function ItemCard({
  sectionId,
  itemId,
  title,
  subtitle,
  handle,
  onDuplicate,
  onRemove,
  defaultOpen,
  children,
}: {
  sectionId: string;
  itemId: string;
  title: string;
  subtitle?: string;
  handle: DragHandleProps;
  onDuplicate?: () => void;
  onRemove: () => void;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const focusTarget = useUiStore((s) => s.focusTarget);
  const ref = useRef<HTMLDivElement>(null);
  const targeted = focusTarget?.sectionId === sectionId && focusTarget.itemId === itemId;

  useEffect(() => {
    if (!targeted) return;
    setOpen(true);
    const t = window.setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 220);
    return () => window.clearTimeout(t);
  }, [targeted, focusTarget?.nonce]);

  return (
    <div
      ref={ref}
      className={cn(
        'scroll-mt-4 rounded-lg border bg-white transition dark:bg-zinc-900/60',
        targeted ? 'border-brand-400 ring-2 ring-brand-500/15' : 'border-zinc-200 dark:border-zinc-800',
        handle.isDragging && 'shadow-pop',
      )}
    >
      <div className="flex items-center gap-1 px-1.5 py-1.5">
        <DragHandle handle={handle} />
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left" aria-expanded={open}>
          <ChevronRight className={cn('h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform', open && 'rotate-90')} />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-100">{title || <span className="text-zinc-400">Untitled entry</span>}</div>
            {subtitle && <div className="truncate text-[11px] text-zinc-500">{subtitle}</div>}
          </div>
        </button>
        {onDuplicate && (
          <IconButton label="Duplicate" onClick={onDuplicate}>
            <Copy className="h-3.5 w-3.5" />
          </IconButton>
        )}
        <IconButton label="Delete entry" onClick={onRemove} className="hover:text-red-600">
          <Trash2 className="h-3.5 w-3.5" />
        </IconButton>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t border-zinc-100 px-3 pb-3 pt-3 dark:border-zinc-800">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
