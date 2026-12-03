import { memo, useCallback, type ReactNode } from 'react';
import { ResumeDocument } from '@/engine/ResumeDocument';
import { paperPx } from '@/lib/units';
import type { Resume } from '@/types/resume';

/** Live, scaled-down render of the first page using the same engine as the canvas and PDF. */
export const ResumeThumbnail = memo(function ResumeThumbnail({ resume, width = 220 }: { resume: Resume; width?: number }) {
  const page = paperPx(resume.theme.paperSize);
  const scale = width / page.width;
  const renderPage = useCallback(
    (node: ReactNode, index: number) =>
      index === 0 ? (
        <div key={index} style={{ width: page.width, height: page.height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          {node}
        </div>
      ) : null,
    [page.width, page.height, scale],
  );
  return (
    <div className="pointer-events-none overflow-hidden bg-white" style={{ width, height: page.height * scale }} aria-hidden>
      <ResumeDocument resume={resume} renderPage={renderPage} />
    </div>
  );
});
