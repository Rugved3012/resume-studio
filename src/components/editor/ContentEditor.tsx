import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Eye, EyeOff, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStudioStore } from '@/store/studioStore';
import { useUiStore } from '@/store/uiStore';
import { SECTION_LABELS } from '@/data/factories';
import { cn } from '@/lib/cn';
import type { Resume, Section, SectionType } from '@/types/resume';
import { Menu } from '@/components/ui/Menu';
import { ConfirmDialog } from '@/components/ui/Modal';
import { Button, IconButton } from '@/components/ui/primitives';
import { PersonalInfoEditor } from './PersonalInfoEditor';
import { SectionBody } from './SectionEditors';
import { SectionIcon } from './sectionIcons';
import { DragHandle, SortableList, type DragHandleProps } from './SortableList';

function sectionCount(s: Section): string {
  if (s.type === 'summary') return '';
  const n = s.items.length;
  return `${n}`;
}

function Accordion({
  id,
  icon,
  title,
  meta,
  handle,
  hidden,
  actions,
  onRename,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  meta?: string;
  handle?: DragHandleProps;
  hidden?: boolean;
  actions?: ReactNode;
  onRename?: (title: string) => void;
  children: ReactNode;
}) {
  const expanded = useUiStore((s) => s.expandedSectionId === id);
  const setExpanded = useUiStore((s) => s.setExpandedSection);
  const focusTarget = useUiStore((s) => s.focusTarget);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(title);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusTarget?.sectionId === id && !focusTarget.itemId) {
      const t = window.setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
      return () => window.clearTimeout(t);
    }
  }, [focusTarget, id]);

  return (
    <div
      ref={ref}
      id={`editor-${id}`}
      className={cn(
        'scroll-mt-3 rounded-xl border bg-white transition dark:bg-zinc-900',
        expanded ? 'border-zinc-300 shadow-sm dark:border-zinc-700' : 'border-zinc-200 dark:border-zinc-800',
        handle?.isDragging && 'shadow-pop',
      )}
    >
      <div className="flex items-center gap-1.5 px-2 py-2">
        {handle ? <DragHandle handle={handle} label="Drag to reorder section" /> : <span className="w-4" />}
        <span className={cn('flex h-7 w-7 items-center justify-center rounded-md', expanded ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800')}>
          {icon}
        </span>
        {renaming ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              onRename?.(draft.trim() || title);
              setRenaming(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') {
                setDraft(title);
                setRenaming(false);
              }
            }}
            className="input-base h-7 flex-1 py-0 text-sm font-medium"
            aria-label="Section title"
          />
        ) : (
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
            onClick={() => setExpanded(expanded ? null : id)}
            onDoubleClick={() => {
              if (onRename) {
                setDraft(title);
                setRenaming(true);
              }
            }}
            aria-expanded={expanded}
          >
            <span className={cn('truncate text-sm font-semibold', hidden ? 'text-zinc-400 line-through' : 'text-zinc-900 dark:text-zinc-100')}>{title}</span>
            {meta && <span className="rounded bg-zinc-100 px-1.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800">{meta}</span>}
          </button>
        )}
        {actions}
        {onRename && (
          <IconButton label="Rename section" onClick={() => (setDraft(title), setRenaming(true))} className="hidden sm:inline-flex">
            <Pencil className="h-3.5 w-3.5" />
          </IconButton>
        )}
        <IconButton label={expanded ? 'Collapse' : 'Expand'} onClick={() => setExpanded(expanded ? null : id)}>
          <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
        </IconButton>
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.25, 0.8, 0.25, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-zinc-100 p-3 dark:border-zinc-800">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const ADDABLE: SectionType[] = ['summary', 'experience', 'projects', 'education', 'skills', 'certifications', 'awards', 'publications', 'custom'];

export function ContentEditor({ resume }: { resume: Resume }) {
  const moveSection = useStudioStore((s) => s.moveSection);
  const updateSection = useStudioStore((s) => s.updateSection);
  const removeSection = useStudioStore((s) => s.removeSection);
  const addSection = useStudioStore((s) => s.addSection);
  const setExpanded = useUiStore((s) => s.setExpandedSection);
  const [pendingDelete, setPendingDelete] = useState<Section | null>(null);
  const present = new Set(resume.sections.map((s) => s.type));

  return (
    <div className="space-y-2">
      <Accordion id="personal" icon={<SectionIcon type="personal" />} title="Personal Info">
        <PersonalInfoEditor personal={resume.personal} />
      </Accordion>

      <SortableList
        items={resume.sections}
        onMove={moveSection}
        className="space-y-2"
        renderItem={(section, handle) => (
          <Accordion
            id={section.id}
            icon={<SectionIcon type={section.type} />}
            title={section.title}
            meta={sectionCount(section)}
            handle={handle}
            hidden={!section.visible}
            onRename={(title) => updateSection(section.id, { title })}
            actions={
              <>
                <IconButton label={section.visible ? 'Hide section' : 'Show section'} onClick={() => updateSection(section.id, { visible: !section.visible })}>
                  {section.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </IconButton>
                <Menu
                  width={180}
                  trigger={({ toggle }) => (
                    <IconButton label="Section options" onClick={toggle}>
                      <MoreHorizontal className="h-4 w-4" />
                    </IconButton>
                  )}
                  items={[
                    { key: 'toggle', label: section.visible ? 'Hide from resume' : 'Show on resume', icon: section.visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />, onSelect: () => updateSection(section.id, { visible: !section.visible }) },
                    'separator',
                    { key: 'delete', label: 'Delete section', danger: true, icon: <Trash2 className="h-3.5 w-3.5" />, onSelect: () => setPendingDelete(section) },
                  ]}
                />
              </>
            }
          >
            <SectionBody section={section} dateFormat={resume.theme.dateFormat} />
          </Accordion>
        )}
      />

      <Menu
        align="start"
        width={240}
        trigger={({ toggle }) => (
          <Button variant="secondary" size="md" className="w-full border-dashed" icon={<Plus className="h-4 w-4" />} onClick={toggle}>
            Add section
          </Button>
        )}
        items={[
          { heading: 'Standard sections' },
          ...ADDABLE.filter((t) => t !== 'custom').map((t) => ({
            key: t,
            label: SECTION_LABELS[t],
            icon: <SectionIcon type={t} className="h-3.5 w-3.5" />,
            hint: present.has(t) ? 'added' : undefined,
            onSelect: () => {
              const id = addSection(t);
              if (id) setExpanded(id);
            },
          })),
          'separator',
          {
            key: 'custom',
            label: 'Custom section',
            icon: <SectionIcon type="custom" className="h-3.5 w-3.5" />,
            onSelect: () => {
              const id = addSection('custom', 'Volunteering');
              if (id) setExpanded(id);
            },
          },
        ]}
      />

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete section?"
        message={
          <>
            “{pendingDelete?.title}” and all its entries will be removed. You can undo with <span className="kbd">Ctrl+Z</span>.
          </>
        }
        confirmLabel="Delete"
        danger
        onConfirm={() => pendingDelete && removeSection(pendingDelete.id)}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
