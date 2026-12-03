import { useState } from 'react';
import { Camera, History, Redo2, RotateCcw, Trash2, Undo2 } from 'lucide-react';
import { useHistory, useStudioStore } from '@/store/studioStore';
import type { Resume } from '@/types/resume';
import { Button, EmptyState, IconButton, Kbd } from '@/components/ui/primitives';
import { ConfirmDialog } from '@/components/ui/Modal';
import { toast } from '@/components/ui/Toast';

function relative(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function HistoryPanel({ resume }: { resume: Resume }) {
  const snapshots = useStudioStore((s) => s.snapshots).filter((s) => s.resumeId === resume.id);
  const saveSnapshot = useStudioStore((s) => s.saveSnapshot);
  const restoreSnapshot = useStudioStore((s) => s.restoreSnapshot);
  const deleteSnapshot = useStudioStore((s) => s.deleteSnapshot);
  const { canUndo, canRedo, undo, redo } = useHistory();
  const [label, setLabel] = useState('');
  const [restoreId, setRestoreId] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Edit history</h3>
        <div className="flex gap-2">
          <Button size="sm" icon={<Undo2 className="h-3.5 w-3.5" />} onClick={undo} disabled={!canUndo}>
            Undo <Kbd>Ctrl Z</Kbd>
          </Button>
          <Button size="sm" icon={<Redo2 className="h-3.5 w-3.5" />} onClick={redo} disabled={!canRedo}>
            Redo <Kbd>Ctrl ⇧ Z</Kbd>
          </Button>
        </div>
        <p className="text-[11px] text-zinc-500">Typing bursts are grouped into single steps. History covers this browser session.</p>
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Snapshots</h3>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const snap = saveSnapshot(label);
            if (snap) toast.success('Snapshot saved', snap.label);
            setLabel('');
          }}
        >
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (e.g. Sent to Stripe)" className="input-base flex-1" aria-label="Snapshot label" />
          <Button type="submit" size="md" variant="primary" icon={<Camera className="h-3.5 w-3.5" />}>
            Save
          </Button>
        </form>
        <p className="text-[11px] text-zinc-500">
          Press <Kbd>Ctrl S</Kbd> anywhere to save a snapshot. Snapshots persist in this browser and are included in workspace backups.
        </p>

        {snapshots.length === 0 ? (
          <EmptyState icon={<History className="h-6 w-6" />} title="No snapshots yet">
            Save a snapshot before big edits or each time you send this resume out.
          </EmptyState>
        ) : (
          <ul className="space-y-1.5">
            {snapshots.map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded-lg border border-zinc-200 px-2.5 py-2 dark:border-zinc-800">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">{s.label}</div>
                  <div className="text-[11px] text-zinc-500">
                    {relative(s.createdAt)} · {s.data.sections.length} sections · {s.data.templateId}
                  </div>
                </div>
                <IconButton label="Restore snapshot" onClick={() => setRestoreId(s.id)}>
                  <RotateCcw className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton label="Delete snapshot" onClick={() => deleteSnapshot(s.id)} className="hover:text-red-600">
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={!!restoreId}
        title="Restore snapshot?"
        message="The current resume content will be replaced by this snapshot. You can undo the restore with Ctrl+Z."
        confirmLabel="Restore"
        onConfirm={() => {
          if (restoreId) {
            restoreSnapshot(restoreId);
            toast.success('Snapshot restored');
          }
        }}
        onClose={() => setRestoreId(null)}
      />
    </div>
  );
}
