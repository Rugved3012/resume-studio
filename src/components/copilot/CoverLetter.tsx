import { useMemo, useState } from 'react';
import { Copy, Cpu, Download, FileText, Sparkles } from 'lucide-react';
import { aiService } from '@/services/ai/aiService';
import type { CoverLetterTone } from '@/services/analysis/types';
import { useUiStore } from '@/store/uiStore';
import { downloadBlob, safeFilename } from '@/lib/download';
import type { Resume } from '@/types/resume';
import { Badge, Button, EmptyState, Select, TextArea, TextInput } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Toast';

export function CoverLetter({ resume }: { resume: Resume }) {
  const aiMode = useUiStore((s) => s.aiMode);
  const guess = useMemo(() => (resume.jobDescription.trim() ? aiService.matchJobLocal(resume, resume.jobDescription) : null), [resume]);
  const [company, setCompany] = useState(guess?.company ?? '');
  const [role, setRole] = useState(guess?.roleTitle || resume.meta.targetRole);
  const [manager, setManager] = useState('');
  const [tone, setTone] = useState<CoverLetterTone>('professional');
  const [text, setText] = useState('');
  const [source, setSource] = useState<'llm' | 'heuristic' | null>(null);
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await aiService.coverLetter(resume, { companyName: company, roleTitle: role, hiringManager: manager, tone }, aiMode);
      setText(res.data.text);
      setSource(res.data.source);
      if (res.notice) toast.warning('Used offline engine', res.notice);
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Clipboard unavailable', 'Select the text and copy it manually.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Company" value={company} onValueChange={setCompany} placeholder="Northwind" />
        <TextInput label="Role" value={role} onValueChange={setRole} placeholder="Senior Engineer" />
        <TextInput label="Hiring manager" value={manager} onValueChange={setManager} placeholder="Optional" />
        <Select<CoverLetterTone>
          label="Tone"
          value={tone}
          onValueChange={setTone}
          options={[
            { value: 'professional', label: 'Professional' },
            { value: 'enthusiastic', label: 'Enthusiastic' },
            { value: 'concise', label: 'Concise' },
          ]}
        />
      </div>
      {!resume.jobDescription.trim() && <p className="text-[11px] text-amber-600 dark:text-amber-400">Tip: paste the job description in Job Match for a tailored letter.</p>}
      <Button variant="primary" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} loading={loading} onClick={generate}>
        {text ? 'Regenerate' : 'Generate cover letter'}
      </Button>

      {text ? (
        <>
          <div className="flex items-center justify-between">
            {source === 'llm' ? (
              <Badge tone="brand">
                <Sparkles className="h-3 w-3" /> Claude
              </Badge>
            ) : (
              <Badge>
                <Cpu className="h-3 w-3" /> Offline template
              </Badge>
            )}
            <div className="flex gap-1">
              <Button size="xs" variant="ghost" icon={<Copy className="h-3 w-3" />} onClick={copy}>
                Copy
              </Button>
              <Button
                size="xs"
                variant="ghost"
                icon={<Download className="h-3 w-3" />}
                onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${safeFilename(resume.personal.fullName || 'Cover')}_Cover_Letter.txt`)}
              >
                .txt
              </Button>
            </div>
          </div>
          <TextArea value={text} onValueChange={setText} rows={18} className="font-serif text-[13px]" aria-label="Cover letter" />
          <p className="text-[10.5px] text-zinc-400">Review every claim before sending — the letter only uses facts from your resume, but tone and emphasis are yours to own.</p>
        </>
      ) : (
        <EmptyState icon={<FileText className="h-6 w-6" />} title="No letter yet">
          Generates a tailored letter from your resume’s strongest quantified achievements and the target job.
        </EmptyState>
      )}
    </div>
  );
}
