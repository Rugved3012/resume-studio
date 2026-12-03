import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Archive, Copy, FileText, Import, MoreHorizontal, Pencil, Plus, Search, Target, Trash2 } from 'lucide-react';
import { useStudioStore } from '@/store/studioStore';
import { useUiStore } from '@/store/uiStore';
import { exportWorkspaceBackup } from '@/export/json';
import { getTemplate } from '@/templates';
import type { Resume } from '@/types/resume';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { Menu } from '@/components/ui/Menu';
import { Button, EmptyState, Field, IconButton, TextArea, TextInput } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Toast';
import { ThemeModeMenu } from '@/components/studio/ThemeModeMenu';
import { AccountButton } from '@/components/account/AccountButton';
import { NewResumeModal } from './NewResumeModal';
import { ImportModal } from './ImportModal';
import { ResumeThumbnail } from './ResumeThumbnail';

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return '';
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString();
}

function RenameDialog({ resume, onClose }: { resume: Resume | null; onClose: () => void }) {
  const renameResume = useStudioStore((s) => s.renameResume);
  const [value, setValue] = useState('');
  const [forId, setForId] = useState<string | null>(null);
  if (resume && forId !== resume.id) {
    setForId(resume.id);
    setValue(resume.meta.title);
  }
  const save = () => {
    if (resume && value.trim()) renameResume(resume.id, value.trim());
    onClose();
  };
  return (
    <Modal
      open={!!resume}
      onClose={onClose}
      title="Rename resume"
      width="max-w-sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={save} disabled={!value.trim()}>
            Save
          </Button>
        </>
      }
    >
      <TextInput autoFocus value={value} onValueChange={setValue} onKeyDown={(e) => e.key === 'Enter' && save()} />
    </Modal>
  );
}

/** "Tailor" = duplicate a base resume, attach a job description and open the JD matcher. */
function TailorDialog({ resume, onClose }: { resume: Resume | null; onClose: () => void }) {
  const duplicateResume = useStudioStore((s) => s.duplicateResume);
  const setActive = useStudioStore((s) => s.setActive);
  const setLeftTab = useUiStore((s) => s.setLeftTab);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [jd, setJd] = useState('');

  const run = () => {
    if (!resume) return;
    const label = [role.trim(), company.trim()].filter(Boolean).join(' @ ');
    const id = duplicateResume(resume.id, label ? `${resume.meta.title} — ${label}` : `${resume.meta.title} (tailored)`);
    if (!id) return;
    useStudioStore.setState((s) => {
      const doc = s.documents[id];
      if (!doc) return s;
      return {
        documents: {
          ...s.documents,
          [id]: { ...doc, jobDescription: jd, meta: { ...doc.meta, targetRole: role.trim() || doc.meta.targetRole, updatedAt: new Date().toISOString() } },
        },
      };
    });
    setActive(id);
    setLeftTab('copilot');
    setCompany('');
    setRole('');
    setJd('');
    onClose();
    toast.success('Tailored copy created', 'The job matcher in Co-Pilot shows missing keywords and where to add them.');
  };

  return (
    <Modal
      open={!!resume}
      onClose={onClose}
      title="Tailor for a job"
      description={resume ? `Creates a copy of “${resume.meta.title}” linked to this job description. The original stays untouched.` : undefined}
      width="max-w-lg"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" icon={<Target className="h-3.5 w-3.5" />} onClick={run} disabled={jd.trim().length < 40}>
            Create tailored copy
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Role">
            <TextInput value={role} onValueChange={setRole} placeholder="Senior Software Engineer" />
          </Field>
          <Field label="Company">
            <TextInput value={company} onValueChange={setCompany} placeholder="Acme Corp" />
          </Field>
        </div>
        <Field label="Job description" hint="Paste the full posting (at least a few sentences).">
          <TextArea value={jd} onValueChange={setJd} rows={9} placeholder="Paste the job description…" />
        </Field>
      </div>
    </Modal>
  );
}

function ResumeCard({ resume, onOpen, onRename, onTailor, onDelete }: { resume: Resume; onOpen: () => void; onRename: () => void; onTailor: () => void; onDelete: () => void }) {
  const duplicateResume = useStudioStore((s) => s.duplicateResume);
  const template = getTemplate(resume.templateId);
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition hover:border-zinc-300 hover:shadow-pop dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
    >
      <button type="button" onClick={onOpen} className="relative flex h-56 justify-center overflow-hidden bg-zinc-100 pt-4 dark:bg-zinc-950" aria-label={`Open ${resume.meta.title}`}>
        <div className="rounded-sm shadow-page transition group-hover:-translate-y-0.5">
          <ResumeThumbnail resume={resume} width={190} />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-zinc-100 dark:from-zinc-950" />
      </button>
      <div className="flex items-start gap-2 border-t border-zinc-100 p-3 dark:border-zinc-800">
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className="block max-w-full truncate text-left text-sm font-semibold text-zinc-900 hover:underline dark:text-zinc-100">
            {resume.meta.title}
          </button>
          <p className="mt-0.5 truncate text-[11px] text-zinc-500">
            {template.name} · edited {relativeTime(resume.meta.updatedAt)}
          </p>
          {resume.jobDescription.trim() && (
            <p className="mt-1 inline-flex items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
              <Target className="h-3 w-3" /> Tailored{resume.meta.targetRole ? ` · ${resume.meta.targetRole}` : ''}
            </p>
          )}
        </div>
        <Menu
          width={190}
          trigger={({ toggle }) => (
            <IconButton label="Resume actions" onClick={toggle} size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </IconButton>
          )}
          items={[
            { key: 'open', label: 'Open', icon: <FileText className="h-3.5 w-3.5" />, onSelect: onOpen },
            { key: 'rename', label: 'Rename', icon: <Pencil className="h-3.5 w-3.5" />, onSelect: onRename },
            {
              key: 'dup',
              label: 'Duplicate',
              icon: <Copy className="h-3.5 w-3.5" />,
              onSelect: () => {
                if (duplicateResume(resume.id)) toast.success('Duplicated');
              },
            },
            { key: 'tailor', label: 'Tailor for a job…', icon: <Target className="h-3.5 w-3.5" />, onSelect: onTailor },
            'separator',
            { key: 'delete', label: 'Delete', icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: onDelete },
          ]}
        />
      </div>
    </motion.div>
  );
}

export function Dashboard() {
  const documents = useStudioStore((s) => s.documents);
  const order = useStudioStore((s) => s.order);
  const snapshots = useStudioStore((s) => s.snapshots);
  const setActive = useStudioStore((s) => s.setActive);
  const deleteResume = useStudioStore((s) => s.deleteResume);
  const [query, setQuery] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [renaming, setRenaming] = useState<Resume | null>(null);
  const [tailoring, setTailoring] = useState<Resume | null>(null);
  const [deleting, setDeleting] = useState<Resume | null>(null);

  const resumes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return order
      .map((id) => documents[id])
      .filter((r): r is Resume => !!r)
      .filter((r) => !q || r.meta.title.toLowerCase().includes(q) || r.personal.fullName.toLowerCase().includes(q) || r.meta.targetRole.toLowerCase().includes(q));
  }, [documents, order, query]);

  const total = order.length;

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/85">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-600 text-white">
              <FileText className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Resume Studio</span>
          </div>
          <div className="flex-1" />
          <ThemeModeMenu />
          <Menu
            width={220}
            trigger={({ toggle }) => (
              <Button size="sm" variant="secondary" icon={<Import className="h-3.5 w-3.5" />} onClick={toggle}>
                <span className="hidden sm:inline">Data</span>
              </Button>
            )}
            items={[
              { key: 'import', label: 'Import JSON / LinkedIn…', icon: <Import className="h-3.5 w-3.5" />, onSelect: () => setImportOpen(true) },
              {
                key: 'backup',
                label: 'Export workspace backup',
                icon: <Archive className="h-3.5 w-3.5" />,
                disabled: total === 0,
                onSelect: () => exportWorkspaceBackup(order.map((id) => documents[id]).filter((r): r is Resume => !!r), snapshots),
              },
            ]}
          />
          <Button size="sm" variant="primary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setNewOpen(true)}>
            New resume
          </Button>
          <AccountButton />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">Your resumes</h1>
            <p className="mt-1 text-sm text-zinc-500">Keep a master resume, then duplicate and tailor it for each application.</p>
          </div>
          {total > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <TextInput value={query} onValueChange={setQuery} placeholder="Search resumes" className="pl-8" aria-label="Search resumes" />
            </div>
          )}
        </div>

        {total === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white py-14 dark:border-zinc-700 dark:bg-zinc-900">
            <EmptyState icon={<FileText className="h-6 w-6" />} title="No resumes yet">
              <p>Start from scratch, from a polished sample persona, or import an existing JSON / LinkedIn export.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="primary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setNewOpen(true)}>
                  New resume
                </Button>
                <Button variant="secondary" size="sm" icon={<Import className="h-3.5 w-3.5" />} onClick={() => setImportOpen(true)}>
                  Import
                </Button>
              </div>
            </EmptyState>
          </div>
        ) : resumes.length === 0 ? (
          <p className="py-16 text-center text-sm text-zinc-500">No resumes match “{query}”.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="flex min-h-[18rem] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-300 text-sm font-medium text-zinc-500 transition hover:border-brand-500 hover:text-brand-600 dark:border-zinc-700"
            >
              <Plus className="h-6 w-6" />
              New resume
            </button>
            {resumes.map((r) => (
              <ResumeCard
                key={r.id}
                resume={r}
                onOpen={() => setActive(r.id)}
                onRename={() => setRenaming(r)}
                onTailor={() => setTailoring(r)}
                onDelete={() => setDeleting(r)}
              />
            ))}
          </div>
        )}
      </main>

      <NewResumeModal open={newOpen} onClose={() => setNewOpen(false)} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
      <RenameDialog resume={renaming} onClose={() => setRenaming(null)} />
      <TailorDialog resume={tailoring} onClose={() => setTailoring(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete resume?"
        message={
          <>
            “{deleting?.meta.title}” and its snapshots will be removed from this browser. Export a JSON backup first if you might need it.
          </>
        }
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (deleting) deleteResume(deleting.id);
          setDeleting(null);
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
