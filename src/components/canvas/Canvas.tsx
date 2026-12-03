import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Maximize2, Minus, Plus, Scissors, X } from 'lucide-react';
import { ResumeDocument } from '@/engine/ResumeDocument';
import { useUiStore, ZOOM_MAX, ZOOM_MIN, type LayoutMetrics } from '@/store/uiStore';
import { paperPx } from '@/lib/units';
import { cn } from '@/lib/cn';
import type { Resume } from '@/types/resume';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Button, IconButton } from '@/components/ui/primitives';

const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5];

function OverflowBanner({ resume }: { resume: Resume }) {
  const layout = useUiStore((s) => s.layout);
  const fitting = useUiStore((s) => s.fitting);
  const setFitting = useUiStore((s) => s.setFitting);
  const isAcademic = resume.templateId === 'academic-cv';
  const spillLines = Math.max(1, Math.ceil(layout.lastPageUsedPx / Math.max(1, layout.lineHeightPx)));
  const awkward = layout.pageCount >= 2 && spillLines <= 4;
  const show = !isAcademic && layout.pageCount === 2;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className={`pointer-events-auto mx-auto flex max-w-xl items-center gap-3 rounded-lg border px-3 py-2 text-xs shadow-sm ${
            awkward
              ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200'
              : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
          }`}
          role="status"
        >
          <AlertTriangle className={`h-4 w-4 shrink-0 ${awkward ? 'text-amber-500' : 'text-zinc-400'}`} />
          <span className="flex-1">
            {awkward
              ? `Only ${spillLines} line${spillLines > 1 ? 's' : ''} spill onto page 2 — recruiters notice awkward page breaks.`
              : 'Your resume runs to 2 pages. One page is preferred for under ~10 years of experience.'}
          </span>
          <Button size="xs" variant={awkward ? 'primary' : 'secondary'} icon={<Scissors className="h-3 w-3" />} loading={fitting} onClick={() => setFitting(true)}>
            Fit to 1 page
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Canvas({ resume, onClose }: { resume: Resume; onClose?: () => void }) {
  const storedZoom = useUiStore((s) => s.zoom);
  // In the mobile drawer (onClose set) the page is additionally capped to the viewport width,
  // since even the 50% minimum zoom is wider than a phone.
  const [maxFit, setMaxFit] = useState<number | null>(null);
  const zoom = onClose && maxFit !== null ? Math.min(storedZoom, maxFit) : storedZoom;
  const setZoom = useUiStore((s) => s.setZoom);
  const setLayout = useUiStore((s) => s.setLayout);
  const focusSection = useUiStore((s) => s.focusSection);
  const focusTarget = useUiStore((s) => s.focusTarget);
  // Highlight the section being edited only while the content editor is visible.
  const expanded = useUiStore((s) => (s.leftTab === 'content' ? s.expandedSectionId : null));
  const pageCount = useUiStore((s) => s.layout.pageCount);
  const scrollRef = useRef<HTMLDivElement>(null);
  const paper = paperPx(resume.theme.paperSize);

  const onMetrics = useCallback((m: LayoutMetrics) => setLayout(m), [setLayout]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!onClose || !el) return;
    const update = () => setMaxFit(Math.max(0.2, (el.clientWidth - 32) / paper.width));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onClose, paper.width]);

  // Ctrl/Cmd + wheel zoom inside the canvas.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const z = useUiStore.getState().zoom;
      setZoom(z + (e.deltaY < 0 ? 0.05 : -0.05));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setZoom]);

  // Scroll the canvas to the block that matches the editor focus.
  useEffect(() => {
    if (!focusTarget || !scrollRef.current) return;
    const sel = focusTarget.itemId ? `[data-item="${focusTarget.itemId}"]` : `[data-section="${focusTarget.sectionId}"]`;
    const el = scrollRef.current.querySelector<HTMLElement>(sel);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusTarget]);

  const fitWidth = () => {
    const w = scrollRef.current?.clientWidth ?? paper.width;
    setZoom((w - 64) / paper.width);
  };

  const renderPage = (page: ReactNode, index: number, total: number) => (
    <div className="flex flex-col items-center">
      <div className="rounded-[2px] bg-white shadow-page" style={{ width: paper.width * zoom, height: paper.height * zoom }}>
        <div style={{ width: paper.width, height: paper.height, transform: `scale(${zoom})`, transformOrigin: 'top left' }}>{page}</div>
      </div>
      <div className="my-3 flex w-full items-center gap-3 text-[10px] font-medium uppercase tracking-widest text-zinc-400" style={{ maxWidth: paper.width * zoom }}>
        <span className="h-px flex-1 border-t border-dashed border-zinc-300 dark:border-zinc-700" />
        {index < total - 1 ? `Page ${index + 1} of ${total} · page break` : `Page ${index + 1} of ${total}`}
        <span className="h-px flex-1 border-t border-dashed border-zinc-300 dark:border-zinc-700" />
      </div>
    </div>
  );

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-zinc-100 dark:bg-zinc-950">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-zinc-200 bg-white/80 px-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
        <IconButton label="Zoom out" onClick={() => setZoom(zoom - 0.1)} disabled={zoom <= ZOOM_MIN}>
          <Minus className="h-3.5 w-3.5" />
        </IconButton>
        <select
          value={ZOOM_PRESETS.includes(zoom) ? String(zoom) : 'custom'}
          onChange={(e) => e.target.value !== 'custom' && setZoom(Number(e.target.value))}
          className="h-7 rounded-md border border-zinc-200 bg-transparent px-1.5 font-mono text-xs tabular-nums dark:border-zinc-700"
          aria-label="Zoom level"
        >
          {!ZOOM_PRESETS.includes(zoom) && <option value="custom">{Math.round(zoom * 100)}%</option>}
          {ZOOM_PRESETS.map((z) => (
            <option key={z} value={z}>
              {Math.round(z * 100)}%
            </option>
          ))}
        </select>
        <IconButton label="Zoom in" onClick={() => setZoom(zoom + 0.1)} disabled={zoom >= ZOOM_MAX}>
          <Plus className="h-3.5 w-3.5" />
        </IconButton>
        <input
          type="range"
          min={ZOOM_MIN}
          max={ZOOM_MAX}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="mx-1 hidden w-24 accent-brand-600 md:block"
          aria-label="Zoom slider"
        />
        <IconButton label="Fit width" onClick={fitWidth}>
          <Maximize2 className="h-3.5 w-3.5" />
        </IconButton>
        <div className="ml-auto flex items-center gap-2 text-[11px] text-zinc-500">
          <span>
            {resume.theme.paperSize} · {pageCount} page{pageCount > 1 ? 's' : ''}
          </span>
          {onClose && (
            <IconButton label="Close preview" onClick={onClose}>
              <X className="h-4 w-4" />
            </IconButton>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-14 z-10 px-4">
        <OverflowBanner resume={resume} />
      </div>

      <div ref={scrollRef} className={cn('scroll-thin min-h-0 flex-1 overflow-auto pb-10 pt-16', onClose ? 'px-4' : 'px-8')}>
        <div className="mx-auto flex w-max flex-col items-center">
          <ErrorBoundary label="preview">
            <ResumeDocument
              resume={resume}
              interactive
              highlightSectionId={focusTarget?.sectionId ?? expanded}
              onBlockClick={(sectionId, itemId) => focusSection(sectionId, itemId)}
              onMetrics={onMetrics}
              renderPage={renderPage}
            />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}
