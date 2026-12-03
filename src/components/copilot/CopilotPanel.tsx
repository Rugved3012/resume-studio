import { useEffect, useState } from 'react';
import { Crown, Cpu, FileText, Gauge, Sparkles, Target } from 'lucide-react';
import { useAuthStore, useIsPro } from '@/store/authStore';
import { getAiStatus, type AiStatus } from '@/services/ai/aiService';
import { useUiStore } from '@/store/uiStore';
import type { Resume } from '@/types/resume';
import { cn } from '@/lib/cn';
import { Toggle } from '@/components/ui/primitives';
import { AtsScanner } from './AtsScanner';
import { CoverLetter } from './CoverLetter';
import { JobMatcher } from './JobMatcher';

type Tab = 'ats' | 'jd' | 'letter';

export function CopilotPanel({ resume }: { resume: Resume }) {
  const [tab, setTab] = useState<Tab>('ats');
  const aiMode = useUiStore((s) => s.aiMode);
  const setAiMode = useUiStore((s) => s.setAiMode);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const pro = useIsPro();
  const openUpgrade = useAuthStore((s) => s.openUpgrade);

  useEffect(() => {
    let alive = true;
    getAiStatus(true).then((s) => alive && setStatus(s));
    return () => {
      alive = false;
    };
  }, []);

  const tabs: Array<{ id: Tab; label: string; icon: JSX.Element }> = [
    { id: 'ats', label: 'ATS Scan', icon: <Gauge className="h-3.5 w-3.5" /> },
    { id: 'jd', label: 'Job Match', icon: <Target className="h-3.5 w-3.5" /> },
    { id: 'letter', label: 'Cover Letter', icon: <FileText className="h-3.5 w-3.5" /> },
  ];

  const lockedByPaywall = !!status?.llm && !pro;
  const llmLive = aiMode === 'auto' && status?.llm && !lockedByPaywall;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-2.5 py-2 dark:border-zinc-800">
        <div className="flex items-center gap-2 text-[11px]">
          {llmLive ? <Sparkles className="h-3.5 w-3.5 text-brand-500" /> : lockedByPaywall ? <Crown className="h-3.5 w-3.5 text-amber-500" /> : <Cpu className="h-3.5 w-3.5 text-zinc-400" />}
          <span className="text-zinc-600 dark:text-zinc-400">
            {status === null ? (
              'Checking AI service…'
            ) : lockedByPaywall ? (
              <>
                Offline engine ·{' '}
                <button type="button" className="font-medium text-brand-600 hover:underline" onClick={() => openUpgrade('Get the Claude-powered AI review with Pro.')}>
                  Upgrade for Claude AI
                </button>
              </>
            ) : llmLive ? (
              `Claude connected (${status.model})`
            ) : status.llm ? (
              'Offline mode (Claude available)'
            ) : status.reachable ? (
              'Offline engine — no server credentials'
            ) : (
              'Offline engine — API server not running'
            )}
          </span>
        </div>
        <label className="flex items-center gap-1.5 text-[11px] text-zinc-500">
          Use AI
          <Toggle size="xs" checked={aiMode === 'auto'} onChange={(v) => setAiMode(v ? 'auto' : 'heuristic')} label="Use AI when available" />
        </label>
      </div>

      <div className="grid grid-cols-3 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition',
              tab === t.id ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200',
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'ats' && <AtsScanner resume={resume} />}
      {tab === 'jd' && <JobMatcher resume={resume} />}
      {tab === 'letter' && <CoverLetter resume={resume} />}
    </div>
  );
}
