import { useState } from 'react';
import { BarChart3, Code2, FilePlus2, Palette, Presentation } from 'lucide-react';
import { createBlankResume } from '@/data/factories';
import { PERSONAS, type Persona } from '@/data/personas';
import { TEMPLATE_LIST } from '@/templates';
import { cn } from '@/lib/cn';
import type { TemplateId } from '@/types/resume';
import { useStudioStore } from '@/store/studioStore';
import { Modal } from '@/components/ui/Modal';
import { Button, Field, TextInput } from '@/components/ui/primitives';

const PERSONA_ICONS: Record<Persona['id'], JSX.Element> = {
  'software-engineer': <Code2 className="h-4 w-4" />,
  'product-manager': <Presentation className="h-4 w-4" />,
  'financial-analyst': <BarChart3 className="h-4 w-4" />,
  'graphic-designer': <Palette className="h-4 w-4" />,
};

type Choice = { kind: 'blank' } | { kind: 'persona'; id: Persona['id'] };

export function NewResumeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createResume = useStudioStore((s) => s.createResume);
  const setActive = useStudioStore((s) => s.setActive);
  const [choice, setChoice] = useState<Choice>({ kind: 'blank' });
  const [title, setTitle] = useState('');
  const [templateId, setTemplateId] = useState<TemplateId>('modern-tech');

  const create = () => {
    let resume;
    if (choice.kind === 'blank') {
      resume = createBlankResume(title.trim() || 'Untitled Resume', templateId);
    } else {
      const persona = PERSONAS.find((p) => p.id === choice.id) ?? PERSONAS[0];
      resume = persona.build();
      if (title.trim()) resume = { ...resume, meta: { ...resume.meta, title: title.trim() } };
    }
    const id = createResume(resume);
    setActive(id);
    onClose();
    setTitle('');
    setChoice({ kind: 'blank' });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New resume"
      description="Start from a blank page or a fully written sample you can edit."
      width="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={create}>
            Create resume
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setChoice({ kind: 'blank' })}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-3 text-left transition sm:col-span-2',
              choice.kind === 'blank' ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500 dark:bg-brand-500/10' : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700',
            )}
          >
            <span className="mt-0.5 rounded-md bg-zinc-100 p-1.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <FilePlus2 className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">Start from scratch</span>
              <span className="block text-xs text-zinc-500">Empty sections for summary, experience, projects, education and skills.</span>
            </span>
          </button>
          {PERSONAS.map((p) => {
            const active = choice.kind === 'persona' && choice.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setChoice({ kind: 'persona', id: p.id })}
                className={cn(
                  'flex items-start gap-3 rounded-lg border p-3 text-left transition',
                  active ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500 dark:bg-brand-500/10' : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700',
                )}
              >
                <span className="mt-0.5 rounded-md bg-zinc-100 p-1.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{PERSONA_ICONS[p.id]}</span>
                <span>
                  <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">{p.label}</span>
                  <span className="block text-xs text-zinc-500">{p.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title (optional)">
            <TextInput value={title} onValueChange={setTitle} placeholder={choice.kind === 'blank' ? 'Untitled Resume' : 'Keep sample title'} />
          </Field>
          {choice.kind === 'blank' && (
            <Field label="Template">
              <select value={templateId} onChange={(e) => setTemplateId(e.target.value as TemplateId)} className="input-base">
                {TEMPLATE_LIST.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
      </div>
    </Modal>
  );
}
