import { useDeferredValue, useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, ArrowUpRight, Cpu, Lightbulb, Sparkles } from 'lucide-react';
import { aiService } from '@/services/ai/aiService';
import type { AtsIssue, AtsReport, Severity } from '@/services/analysis/types';
import { useUiStore } from '@/store/uiStore';
import { getTemplate } from '@/templates';
import type { Resume } from '@/types/resume';
import { cn } from '@/lib/cn';
import { Badge, Button } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Toast';
import { Bar, ScoreRing } from './ScoreRing';

const SEVERITY: Record<Severity, { icon: JSX.Element; label: string; cls: string }> = {
  critical: { icon: <AlertOctagon className="h-3.5 w-3.5" />, label: 'Critical', cls: 'text-red-500' },
  warning: { icon: <AlertTriangle className="h-3.5 w-3.5" />, label: 'Warning', cls: 'text-amber-500' },
  tip: { icon: <Lightbulb className="h-3.5 w-3.5" />, label: 'Tip', cls: 'text-sky-500' },
};

export function AtsScanner({ resume }: { resume: Resume }) {
  const pageCount = useUiStore((s) => s.layout.pageCount);
  const aiMode = useUiStore((s) => s.aiMode);
  const focusSection = useUiStore((s) => s.focusSection);
  const deferred = useDeferredValue(resume);
  const [deep, setDeep] = useState<{ report: AtsReport; forUpdatedAt: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Severity | 'all'>('all');

  const template = getTemplate(resume.templateId);
  const options = useMemo(() => {
    const jd = deferred.jobDescription.trim() ? aiService.matchJobLocal(deferred, deferred.jobDescription).matchPercent : undefined;
    return { pageCount, templateAtsFriendly: template.atsFriendly, templateName: template.name, jdMatchPercent: jd };
  }, [deferred, pageCount, template]);

  const live = useMemo(() => aiService.scanAtsLocal(deferred, options), [deferred, options]);
  const report = deep && deep.forUpdatedAt === resume.meta.updatedAt ? deep.report : live;
  const issues = report.issues.filter((i) => filter === 'all' || i.severity === filter);
  const counts = { critical: report.issues.filter((i) => i.severity === 'critical').length, warning: report.issues.filter((i) => i.severity === 'warning').length, tip: report.issues.filter((i) => i.severity === 'tip').length };

  const runDeep = async () => {
    setLoading(true);
    try {
      const res = await aiService.analyzeAts(resume, options, aiMode);
      setDeep({ report: res.data, forUpdatedAt: resume.meta.updatedAt });
      if (res.notice) toast.warning('Deep scan fell back to offline engine', res.notice);
      else if (res.data.source === 'heuristic') toast.info('Offline scan complete', 'Start the API server with Claude credentials for recruiter-style insights.');
    } finally {
      setLoading(false);
    }
  };

  const jump = (i: AtsIssue) => {
    if (i.sectionId) focusSection(i.sectionId, i.itemId);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
        <ScoreRing score={report.score} label="ATS" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{report.grade}</span>
            {report.source === 'llm' ? (
              <Badge tone="brand">
                <Sparkles className="h-3 w-3" /> Claude review
              </Badge>
            ) : (
              <Badge>
                <Cpu className="h-3 w-3" /> Live heuristic
              </Badge>
            )}
          </div>
          <div className="mt-1 grid grid-cols-3 gap-2 text-[11px] text-zinc-500">
            <div>
              <div className="font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                {report.stats.quantifiedBullets}/{report.stats.bullets}
              </div>
              quantified
            </div>
            <div>
              <div className="font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">{report.stats.weakBullets}</div>
              weak openers
            </div>
            <div>
              <div className="font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">{report.stats.avgBulletWords}</div>
              avg words
            </div>
          </div>
          <Button size="xs" variant="primary" className="mt-2" icon={<Sparkles className="h-3 w-3" />} loading={loading} onClick={runDeep}>
            Deep scan with AI
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {report.categories.map((c) => (
          <div key={c.category}>
            <div className="mb-0.5 flex justify-between text-[11px]">
              <span className="text-zinc-600 dark:text-zinc-400">{c.label}</span>
              <span className="font-mono tabular-nums text-zinc-500">{c.score}</span>
            </div>
            <Bar value={c.score} />
          </div>
        ))}
      </div>

      {report.insights.length > 0 && (
        <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3 dark:border-brand-500/30 dark:bg-brand-500/5">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
            <Sparkles className="h-3.5 w-3.5" /> Recruiter insights
          </div>
          <ul className="list-disc space-y-1 pl-4 text-xs text-zinc-700 dark:text-zinc-300">
            {report.insights.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center gap-1">
          {(['all', 'critical', 'warning', 'tip'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                'rounded-md px-2 py-0.5 text-[11px] font-medium capitalize transition',
                filter === f ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800',
              )}
            >
              {f === 'all' ? `All ${report.issues.length}` : `${f} ${counts[f]}`}
            </button>
          ))}
        </div>
        <ul className="space-y-1.5">
          {issues.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => jump(i)}
                disabled={!i.sectionId}
                className="group flex w-full items-start gap-2 rounded-lg border border-zinc-200 p-2 text-left transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-default disabled:hover:bg-transparent dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
              >
                <span className={cn('mt-0.5', SEVERITY[i.severity].cls)}>{SEVERITY[i.severity].icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-zinc-900 dark:text-zinc-100">{i.title}</span>
                  <span className="block text-[11px] leading-snug text-zinc-500">{i.detail}</span>
                </span>
                {i.sectionId && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-300 transition group-hover:text-zinc-600" />}
              </button>
            </li>
          ))}
          {issues.length === 0 && <li className="py-4 text-center text-xs text-zinc-500">Nothing here — nice work.</li>}
        </ul>
      </div>
    </div>
  );
}
