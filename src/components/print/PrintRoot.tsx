import { useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ResumeDocument } from '@/engine/ResumeDocument';
import { usePrintStore } from '@/export/print';
import { safeFilename } from '@/lib/download';
import { PAPER } from '@/lib/units';
import { useActiveResume } from '@/store/studioStore';

export function PrintRoot() {
  const jobId = usePrintStore((s) => s.jobId);
  const finish = usePrintStore((s) => s.finish);
  const resume = useActiveResume();
  const target = typeof document !== 'undefined' ? document.getElementById('print-root') : null;

  // Exact physical page size, zero printer margins (the page component draws its own margins).
  useEffect(() => {
    if (!jobId || !resume) return;
    const style = document.createElement('style');
    style.setAttribute('data-print-page', 'true');
    style.textContent = `@page { size: ${PAPER[resume.theme.paperSize].cssSize}; margin: 0; }`;
    document.head.appendChild(style);
    const previousTitle = document.title;
    // Browsers use the document title as the default PDF filename.
    document.title = `${safeFilename(resume.personal.fullName || resume.meta.title)}_Resume`;
    const onAfter = () => finish();
    window.addEventListener('afterprint', onAfter);
    return () => {
      style.remove();
      document.title = previousTitle;
      window.removeEventListener('afterprint', onAfter);
    };
  }, [jobId, resume, finish]);

  const onReady = useCallback(() => {
    window.print();
    // Some browsers do not fire `afterprint` when the dialog is dismissed synchronously.
    window.setTimeout(() => usePrintStore.getState().finish(), 400);
  }, []);

  if (!jobId || !resume || !target) return null;
  return createPortal(
    <div key={jobId}>
      <ResumeDocument resume={resume} onReady={onReady} />
    </div>,
    target,
  );
}
