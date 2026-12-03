import { useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { useStudioStore, useActiveResume } from '@/store/studioStore';
import { useUiStore } from '@/store/uiStore';
import type { Bullet } from '@/types/resume';
import { cn } from '@/lib/cn';
import { htmlToInline } from '@/lib/text';
import { diagnoseBullet } from '@/services/analysis/ats';
import { Button, IconButton } from '@/components/ui/primitives';
import { RichTextEditor } from './RichTextEditor';
import { DragHandle, SortableList } from './SortableList';
import { BulletRewriter } from './BulletRewriter';

export function BulletListEditor({
  sectionId,
  itemId,
  bullets,
  role,
  company,
  label = 'Achievements',
  placeholder = 'Accomplished [X] as measured by [Y], by doing [Z]',
}: {
  sectionId: string;
  itemId: string;
  bullets: Bullet[];
  role?: string;
  company?: string;
  label?: string;
  placeholder?: string;
}) {
  const addBullet = useStudioStore((s) => s.addBullet);
  const updateBullet = useStudioStore((s) => s.updateBullet);
  const removeBullet = useStudioStore((s) => s.removeBullet);
  const moveBullet = useStudioStore((s) => s.moveBullet);
  const jobDescription = useActiveResume()?.jobDescription ?? '';
  const focusTarget = useUiStore((s) => s.focusTarget);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [rewriteId, setRewriteId] = useState<string | null>(null);
  const rewriting = bullets.find((b) => b.id === rewriteId);

  const add = (afterId?: string) => {
    const id = addBullet(sectionId, itemId, afterId);
    if (id) setFocusId(id);
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="field-label mb-0">{label}</span>
        <span className="text-[10px] text-zinc-400">Enter = new bullet · Ctrl+K = link</span>
      </div>
      <SortableList
        items={bullets}
        onMove={(a, o) => moveBullet(sectionId, itemId, a, o)}
        className="space-y-1.5"
        renderItem={(b, handle, idx) => {
          const text = htmlToInline(b.html);
          const issues = text ? diagnoseBullet(text) : [];
          const highlighted = focusTarget?.sectionId === sectionId && focusTarget.itemId === itemId;
          return (
            <div className={cn('group/bullet flex items-start gap-1', highlighted && idx === 0 && 'scroll-mt-24')}>
              <DragHandle handle={handle} className="mt-1.5" />
              <div className="min-w-0 flex-1">
                <RichTextEditor
                  value={b.html}
                  singleLine
                  autoFocus={focusId === b.id}
                  placeholder={placeholder}
                  ariaLabel={`Bullet ${idx + 1}`}
                  onChange={(html) => updateBullet(sectionId, itemId, b.id, html)}
                  onEnter={() => add(b.id)}
                  onBackspaceEmpty={() => {
                    if (bullets.length > 1) {
                      const prev = bullets[idx - 1];
                      removeBullet(sectionId, itemId, b.id);
                      if (prev) setFocusId(prev.id);
                    }
                  }}
                />
                {issues.length > 0 && text.length > 12 && (
                  <div className="mt-0.5 truncate pl-1 text-[10.5px] text-amber-600 dark:text-amber-400" title={issues.join('\n')}>
                    {issues[0]}
                    {issues.length > 1 && ` (+${issues.length - 1} more)`}
                  </div>
                )}
              </div>
              <div className="mt-1 flex flex-col opacity-60 transition group-hover/bullet:opacity-100">
                <IconButton label="Rewrite with AI" onClick={() => setRewriteId(b.id)} disabled={!text} className="text-brand-500 hover:text-brand-600">
                  <Sparkles className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton label="Delete bullet" onClick={() => removeBullet(sectionId, itemId, b.id)} className="hover:text-red-600">
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
              </div>
            </div>
          );
        }}
      />
      <Button size="xs" variant="ghost" className="mt-1.5" icon={<Plus className="h-3 w-3" />} onClick={() => add()}>
        Add bullet
      </Button>
      <BulletRewriter
        open={!!rewriting}
        onClose={() => setRewriteId(null)}
        html={rewriting?.html ?? ''}
        role={role}
        company={company}
        jobDescription={jobDescription}
        onApply={(html) => rewriting && updateBullet(sectionId, itemId, rewriting.id, html)}
      />
    </div>
  );
}
