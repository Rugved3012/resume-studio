import { useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { normalizeDate } from '@/lib/dates';
import { cn } from '@/lib/cn';
import { Checkbox, Field } from '@/components/ui/primitives';

/** Month picker storing "YYYY-MM"; also accepts typed "YYYY", "MM/YYYY", "Mon YYYY". */
export function MonthInput({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const isMonth = /^\d{4}-\d{2}$/.test(value) || value === '';
  return (
    <Field label={label}>
      {isMonth && draft === null ? (
        <input
          type="month"
          className="input-base disabled:opacity-50"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value) setDraft('');
          }}
        />
      ) : (
        <input
          type="text"
          className="input-base disabled:opacity-50"
          placeholder="YYYY or MM/YYYY"
          disabled={disabled}
          value={draft ?? value}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== null) onChange(normalizeDate(draft));
            setDraft(null);
          }}
        />
      )}
    </Field>
  );
}

export function DateRangeFields({
  startDate,
  endDate,
  current,
  onChange,
  currentLabel = 'I currently work here',
}: {
  startDate: string;
  endDate: string;
  current: boolean;
  onChange: (patch: { startDate?: string; endDate?: string; current?: boolean }) => void;
  currentLabel?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2">
        <MonthInput label="Start" value={startDate} onChange={(v) => onChange({ startDate: v })} />
        <MonthInput label="End" value={current ? '' : endDate} disabled={current} onChange={(v) => onChange({ endDate: v })} />
      </div>
      <Checkbox checked={current} onChange={(v) => onChange({ current: v, ...(v ? { endDate: '' } : {}) })} label={currentLabel} />
    </div>
  );
}

/** Chip-style list input: Enter or comma to add, Backspace to remove last, paste comma lists. */
export function TagInput({ label, values, onChange, placeholder }: { label?: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState('');
  const commit = (raw: string) => {
    const parts = raw
      .split(/[,;\n]/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const existing = new Set(values.map((v) => v.toLowerCase()));
    onChange([...values, ...parts.filter((p) => !existing.has(p.toLowerCase()))]);
    setDraft('');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit(draft);
    } else if (e.key === 'Backspace' && !draft && values.length) {
      onChange(values.slice(0, -1));
    }
  };
  const box = (
    <div className="input-base flex min-h-[34px] flex-wrap items-center gap-1 py-1">
      {values.map((v, i) => (
        <span key={`${v}-${i}`} className="inline-flex items-center gap-0.5 rounded bg-zinc-100 py-0.5 pl-1.5 pr-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          {v}
          <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((_, j) => j !== i))} className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700">
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => commit(draft)}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          if (/[,;\n]/.test(text)) {
            e.preventDefault();
            commit(text);
          }
        }}
        placeholder={values.length ? '' : placeholder}
        className={cn('min-w-[80px] flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-400')}
      />
    </div>
  );
  return label ? <Field label={label}>{box}</Field> : box;
}
