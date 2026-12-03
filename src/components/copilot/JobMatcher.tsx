import { useDeferredValue, useMemo, useState } from 'react';
import { ArrowUpRight, Check, Cpu, Plus, Sparkles, Target, X } from 'lucide-react';
import { aiService } from '@/services/ai/aiService';
import { scoreKeywords } from '@/services/analysis/jdMatcher';
import { uid } from '@/lib/id';
import type { JdMatchReport, KeywordMatch } from '@/services/analysis/types';
import { useStudioStore } from '@/store/studioStore';
import { useUiStore } from '@/store/uiStore';
import { newSkillGroup } from '@/data/factories';
import type { Resume, SkillsSection } from '@/types/resume';
import { cn } from '@/lib/cn';
import { Badge, Button, EmptyState, TextArea } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Toast';
import { ScoreRing } from './ScoreRing';

function Chip({ k }: { k: KeywordMatch }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium',
        k.matched
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
          : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
      )}
      title={k.context}
    >
      {k.matched ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      {k.keyword}
      {k.importance >= 3 && <span className="text-[9px] opacity-70">★</span>}
    </span>
  );
}

export function JobMatcher({ resume }: { resume: Resume }) {
  const setJobDescription = useStudioStore((s) => s.setJobDescription);
  const mutateActive = useStudioStore((s) => s.mutateActive);
  const aiMode = useUiStore((s) => s.aiMode);
  const focusSection = useUiStore((s) => s.focusSection);
  const [ai, setAi] = useState<{ report: JdMatchReport; jd: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const deferred = useDeferredValue(resume);

  const live = useMemo(() => (deferred.jobDescription.trim() ? aiService.matchJobLocal(deferred, deferred.jobDescription) : null), [deferred]);
  // The AI keyword list stays valid while the JD is unchanged; matched flags are re-scored live as you edit.
  const report = useMemo(() => {
    if (!ai || ai.jd !== deferred.jobDescription) return live;
    return scoreKeywords(
      deferred,
      deferred.jobDescription,
      ai.report.keywords.map((k) => ({ keyword: k.keyword, kind: k.kind, importance: k.importance, context: k.context })),
      { roleTitle: ai.report.roleTitle, company: ai.report.company, source: ai.report.source },
    );
  }, [ai, live, deferred]);

  const runAi = async () => {
    if (resume.jobDescription.trim().length < 20) {
      toast.warning('Job description too short', 'Paste the full posting for an accurate analysis.');
      return;
    }
    setLoading(true);
    try {
      const res = await aiService.matchJob(resume, resume.jobDescription, aiMode);
      setAi({ report: res.data, jd: resume.jobDescription });
      if (res.notice) toast.warning('Used offline engine', res.notice);
    } finally {
      setLoading(false);
    }
  };

  const addToSkills = (keyword: string) => {
    mutateActive((d) => {
      let skills = d.sections.find((s) => s.type === 'skills') as SkillsSection | undefined;
      if (!skills) {
        skills = { id: uid('sec'), type: 'skills', title: 'Skills', visible: true, items: [] };
        d.sections.push(skills);
      }
      if (!skills.items.length) skills.items.push(newSkillGroup());
      const group = skills.items[0];
      const label = keyword.replace(/\b\w/g, (c) => c.toUpperCase());
      if (!group.skills.some((s) => s.toLowerCase() === keyword.toLowerCase())) group.skills.push(label);
    });
    toast.success(`Added “${keyword}” to Skills`, 'Back it up with evidence in a bullet, too.');
  };

  const hard = report?.keywords.filter((k) => k.kind === 'hard') ?? [];
  const soft = report?.keywords.filter((k) => k.kind === 'soft') ?? [];
  const missing = report?.keywords.filter((k) => !k.matched) ?? [];

  return (
    <div className="space-y-4">
      <TextArea
        label="Target job description"
        value={resume.jobDescription}
        onValueChange={setJobDescription}
        placeholder="Paste the full job posting here…"
        rows={7}
        hint="Saved with this resume version. Duplicate the resume to tailor for another role."
      />
      <Button variant="primary" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} loading={loading} onClick={runAi} disabled={!resume.jobDescription.trim()}>
        Analyze with AI
      </Button>

      {!report ? (
        <EmptyState icon={<Target className="h-6 w-6" />} title="No job description yet">
          Paste a posting to extract hard and soft skills, see your match percentage and get placement suggestions.
        </EmptyState>
      ) : (
        <>
          <div className="flex items-center gap-4 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <ScoreRing score={report.matchPercent} label="Match" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{report.roleTitle || 'Target role'}</span>
                {report.source === 'llm' ? (
                  <Badge tone="brand">
                    <Sparkles className="h-3 w-3" /> Claude
                  </Badge>
                ) : (
                  <Badge>
                    <Cpu className="h-3 w-3" /> Offline
                  </Badge>
                )}
              </div>
              {report.company && <div className="text-xs text-zinc-500">{report.company}</div>}
              <p className="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400">{report.summary}</p>
            </div>
          </div>

          {hard.length > 0 && (
            <div>
              <div className="field-label">Hard skills ({hard.filter((k) => k.matched).length}/{hard.length})</div>
              <div className="flex flex-wrap gap-1">
                {hard.map((k) => (
                  <Chip key={k.keyword} k={k} />
                ))}
              </div>
            </div>
          )}
          {soft.length > 0 && (
            <div>
              <div className="field-label">Soft skills ({soft.filter((k) => k.matched).length}/{soft.length})</div>
              <div className="flex flex-wrap gap-1">
                {soft.map((k) => (
                  <Chip key={k.keyword} k={k} />
                ))}
              </div>
            </div>
          )}

          {missing.length > 0 && (
            <div>
              <div className="field-label">Where to weave in missing keywords</div>
              <ul className="space-y-1.5">
                {missing.slice(0, 12).map((k) => (
                  <li key={k.keyword} className="rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {k.keyword}
                        <span className="ml-1.5 text-[10px] font-normal uppercase text-zinc-400">{k.kind}</span>
                      </span>
                      <span className="flex gap-1">
                        {k.kind === 'hard' && (
                          <Button size="xs" variant="ghost" icon={<Plus className="h-3 w-3" />} onClick={() => addToSkills(k.keyword)}>
                            Skills
                          </Button>
                        )}
                        {k.suggestion && (
                          <Button size="xs" variant="ghost" icon={<ArrowUpRight className="h-3 w-3" />} onClick={() => focusSection(k.suggestion!.sectionId, k.suggestion!.itemId)}>
                            Go
                          </Button>
                        )}
                      </span>
                    </div>
                    {k.suggestion && (
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        Add to {k.suggestion.where}. {k.suggestion.example}
                      </p>
                    )}
                    {k.context && <p className="mt-0.5 line-clamp-2 text-[10.5px] italic text-zinc-400">JD: “{k.context}”</p>}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[10.5px] text-zinc-400">Only add skills you genuinely have — interviewers probe every keyword.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
