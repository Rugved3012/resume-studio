import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, Cpu, RefreshCw, Sparkles, Wand2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { aiService } from '@/services/ai/aiService';
import type { RewriteResult, RewriteTone } from '@/services/analysis/types';
import { useUiStore } from '@/store/uiStore';
import { escapeHtml, htmlToInline } from '@/lib/text';
import { cn } from '@/lib/cn';
import { Modal } from '@/components/ui/Modal';
import { Badge, Button, Spinner } from '@/components/ui/primitives';

const TONES: Array<{ id: RewriteTone; label: string; hint: string }> = [
  { id: 'leadership', label: 'Leadership', hint: 'Ownership & scope' },
  { id: 'technical', label: 'Technical', hint: 'Systems & stack' },
  { id: 'concise', label: 'Concise', hint: 'Under 20 words' },
  { id: 'metrics', label: 'Metrics-Heavy', hint: 'Lead with numbers' },
];

/** Highlights [placeholders] so users see exactly what they must fill in. */
function Highlighted({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\])/g);
  return (
    <>
      {parts.map((p, i) =>
        /^\[[^\]]+\]$/.test(p) ? (
          <mark key={i} className="rounded bg-amber-100 px-0.5 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function BulletRewriter({
  open,
  onClose,
  html,
  role,
  company,
  jobDescription,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  html: string;
  role?: string;
  company?: string;
  jobDescription?: string;
  onApply: (html: string) => void;
}) {
  const aiMode = useUiStore((s) => s.aiMode);
  const [tone, setTone] = useState<RewriteTone>('metrics');
  const [result, setResult] = useState<RewriteResult | null>(null);
  const [notice, setNotice] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const original = htmlToInline(html);

  const run = useCallback(
    async (t: RewriteTone) => {
      if (!original) return;
      setLoading(true);
      try {
        const res = await aiService.rewriteBullet({ bullet: original, tone: t, role, company, jobDescription: jobDescription || undefined }, aiMode);
        setResult(res.data);
        setNotice(res.notice);
      } finally {
        setLoading(false);
      }
    },
    [original, role, company, jobDescription, aiMode],
  );

  useEffect(() => {
    if (open) {
      setResult(null);
      void run(tone);
    }
    // Only re-run when the dialog opens; tone changes trigger explicitly below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title="1-Click Bullet Rewriter"
      description="Turn duties into impact using the XYZ formula — Accomplished [X] as measured by [Y], by doing [Z]."
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Original</div>
          <div className="text-sm text-zinc-700 dark:text-zinc-300">{original || <em className="text-zinc-400">This bullet is empty.</em>}</div>
          {result && result.diagnosis.length > 0 && (
            <ul className="mt-2 space-y-1">
              {result.diagnosis.map((d, i) => (
                <li key={i} className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                  <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                  {d}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label="Tone">
          {TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={tone === t.id}
              onClick={() => {
                setTone(t.id);
                void run(t.id);
              }}
              className={cn(
                'rounded-lg border px-2.5 py-2 text-left transition',
                tone === t.id
                  ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500 dark:bg-brand-500/10'
                  : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700',
              )}
            >
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t.label}</div>
              <div className="text-[11px] text-zinc-500">{t.hint}</div>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            {result &&
              (result.source === 'llm' ? (
                <Badge tone="brand">
                  <Sparkles className="h-3 w-3" /> Claude
                </Badge>
              ) : (
                <Badge>
                  <Cpu className="h-3 w-3" /> Offline engine
                </Badge>
              ))}
            {notice && <span className="text-amber-600 dark:text-amber-400">{notice}</span>}
          </div>
          <Button size="xs" variant="ghost" icon={<RefreshCw className="h-3 w-3" />} onClick={() => run(tone)} disabled={loading || !original}>
            Regenerate
          </Button>
        </div>

        <div className="space-y-2">
          {loading && (
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-zinc-200 p-4 text-xs text-zinc-500 dark:border-zinc-800">
              <Spinner /> Crafting stronger versions…
            </div>
          )}
          {!loading &&
            result?.suggestions.map((s, i) => (
              <motion.div
                key={`${s.text}-${i}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="group rounded-lg border border-zinc-200 p-3 transition hover:border-brand-300 dark:border-zinc-800 dark:hover:border-brand-500/50"
              >
                <div className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-100">
                  <Highlighted text={s.text} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div className="text-[11px] text-zinc-500">
                    {s.rationale}
                    {s.hasPlaceholders && <span className="ml-1 text-amber-600 dark:text-amber-400">Fill in the highlighted placeholders.</span>}
                  </div>
                  <Button
                    size="xs"
                    variant="primary"
                    icon={<Check className="h-3 w-3" />}
                    onClick={() => {
                      onApply(escapeHtml(s.text));
                      onClose();
                    }}
                  >
                    Use this
                  </Button>
                </div>
              </motion.div>
            ))}
          {!loading && result && result.suggestions.length === 0 && (
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Wand2 className="h-3.5 w-3.5" /> Write a bullet first, then rewrite it.
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
