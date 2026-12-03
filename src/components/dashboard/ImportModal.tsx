import { useRef, useState } from 'react';
import { FileJson, Upload } from 'lucide-react';
import { FORMAT_LABELS, importFromText, type ImportResult } from '@/io/importers';
import { readFileAsText } from '@/lib/download';
import { useStudioStore } from '@/store/studioStore';
import { Modal } from '@/components/ui/Modal';
import { Badge, Button, TextArea } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Toast';

/**
 * Imports Resume Studio exports/backups, JSON Resume (jsonresume.org) and LinkedIn-style
 * profile payloads (e.g. a LinkedIn data export converted to JSON, or a scraped profile object).
 */
export function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const importResumes = useStudioStore((s) => s.importResumes);
  const setActive = useStudioStore((s) => s.setActive);
  const [text, setText] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const parse = (raw: string) => {
    setText(raw);
    if (!raw.trim()) {
      setResult(null);
      setError(null);
      return;
    }
    try {
      setResult(importFromText(raw));
      setError(null);
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    }
  };

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('File is larger than 5 MB.');
      return;
    }
    try {
      parse(await readFileAsText(file));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const reset = () => {
    setText('');
    setResult(null);
    setError(null);
  };

  const commit = () => {
    if (!result || !result.resumes.length) return;
    const ids = importResumes(result.resumes);
    if (result.snapshots.length) {
      useStudioStore.setState((s) => ({ snapshots: [...result.snapshots, ...s.snapshots] }));
    }
    toast.success(`Imported ${ids.length} resume${ids.length === 1 ? '' : 's'}`, FORMAT_LABELS[result.format]);
    if (ids.length === 1) setActive(ids[0]);
    reset();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Import"
      description="Resume Studio JSON or backup, JSON Resume, or a LinkedIn-style profile payload."
      width="max-w-xl"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={commit} disabled={!result || !result.resumes.length}>
            Import{result && result.resumes.length > 1 ? ` ${result.resumes.length} resumes` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void loadFile(e.dataTransfer.files[0]);
          }}
          className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition ${
            dragging ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-zinc-200 dark:border-zinc-800'
          }`}
        >
          <Upload className="h-5 w-5 text-zinc-400" />
          <p className="text-xs text-zinc-500">Drop a .json file here, or</p>
          <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
            Choose file
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void loadFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
        <TextArea value={text} onValueChange={parse} rows={7} placeholder='…or paste JSON here, e.g. { "basics": { "name": "…" }, "work": [ … ] }' className="font-mono text-[11px]" />
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
        {result && (
          <div className="space-y-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
            <div className="flex items-center gap-2 text-xs">
              <FileJson className="h-4 w-4 text-brand-600" />
              <span className="font-medium text-zinc-800 dark:text-zinc-200">Detected:</span>
              <Badge tone="brand">{FORMAT_LABELS[result.format]}</Badge>
            </div>
            <ul className="space-y-0.5 text-xs text-zinc-600 dark:text-zinc-300">
              {result.resumes.map((r) => (
                <li key={r.id}>
                  • {r.meta.title} — {r.personal.fullName || 'no name'} · {r.sections.length} sections
                </li>
              ))}
            </ul>
            {result.warnings.length > 0 && (
              <ul className="space-y-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                {result.warnings.map((w, i) => (
                  <li key={i}>⚠ {w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
