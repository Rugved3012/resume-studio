import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { mmToPx, paperPx, ptToPx } from '@/lib/units';
import { getTemplate } from '@/templates';
import { createRenderContext } from '@/templates/shared';
import type { Block } from '@/templates/types';
import type { Resume } from '@/types/resume';
import type { LayoutMetrics } from '@/store/uiStore';
import { paginate } from './paginate';

export interface ResumeDocumentProps {
  resume: Resume;
  /** Enables hover outlines and click-to-jump. */
  interactive?: boolean;
  highlightSectionId?: string | null;
  onBlockClick?: (sectionId: string, itemId?: string) => void;
  onMetrics?: (metrics: LayoutMetrics) => void;
  /** Fires once measurement has settled after fonts are loaded (used by the print pipeline). */
  onReady?: () => void;
  /** Wraps each rendered page (used by the canvas for page chrome / break indicators). */
  renderPage?: (page: ReactNode, index: number, total: number) => ReactNode;
}

const HEADER_KEY = '__header';
const RUNNING_KEY = '__running';

function sameHeights(a: Record<string, number> | null, b: Record<string, number>): boolean {
  if (!a) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (Math.abs(a[k] - (b[k] ?? -1)) > 0.25) return false;
  return true;
}

/**
 * Renders a resume as a sequence of fixed-size pages.
 *
 * Pipeline: template.build() → blocks → off-screen measurement (unscaled, portal to <body>)
 * → paginate() → page render. The exact same component renders the on-screen canvas and the
 * print/PDF output, which guarantees visual parity between preview and download.
 */
export function ResumeDocument({ resume, interactive, highlightSectionId, onBlockClick, onMetrics, onReady, renderPage }: ResumeDocumentProps) {
  const template = getTemplate(resume.templateId);
  const ctx = useMemo(() => createRenderContext(resume), [resume]);
  const layout = useMemo(() => template.build(ctx), [template, ctx]);
  const pageStyle = useMemo(() => template.pageStyle(ctx), [template, ctx]);

  const paper = paperPx(resume.theme.paperSize);
  const padX = mmToPx(resume.theme.marginX);
  const padY = mmToPx(resume.theme.marginY);
  const contentW = paper.width - padX * 2;
  const contentH = paper.height - padY * 2;
  const sidebar = template.sidebar && layout.side ? template.sidebar : undefined;
  const gutter = sidebar ? ptToPx(sidebar.gutterPt) : 0;
  const sideW = sidebar ? contentW * sidebar.ratio : 0;
  const mainW = sidebar ? contentW - sideW - gutter : contentW;
  const headerW = sidebar && sidebar.headerPlacement === 'main' ? mainW : contentW;

  /* ------------------------------ measurement ------------------------------ */

  const measureRef = useRef<HTMLDivElement>(null);
  const [heights, setHeights] = useState<Record<string, number> | null>(null);
  const [fontsReady, setFontsReady] = useState<boolean>(() => typeof document === 'undefined' || document.fonts?.status === 'loaded');
  const [fontEpoch, setFontEpoch] = useState(0);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return;
    let alive = true;
    const bump = () => alive && setFontEpoch((n) => n + 1);
    document.fonts.ready.then(() => {
      if (!alive) return;
      setFontsReady(true);
      bump();
    });
    document.fonts.addEventListener('loadingdone', bump);
    return () => {
      alive = false;
      document.fonts.removeEventListener('loadingdone', bump);
    };
  }, []);

  useLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) return;
    const next: Record<string, number> = {};
    root.querySelectorAll<HTMLElement>('[data-mkey]').forEach((el) => {
      next[el.dataset.mkey as string] = el.getBoundingClientRect().height;
    });
    setHeights((prev) => (sameHeights(prev, next) ? prev : next));
  });

  /* ------------------------------ pagination ------------------------------ */

  const result = useMemo(() => {
    const h = heights ?? {};
    const headerH = h[HEADER_KEY] ?? 0;
    const runningH = layout.runningHeader ? h[RUNNING_KEY] ?? 0 : 0;
    const mainCap = (i: number) => contentH - (i === 0 ? headerH : runningH);
    const sideCap = (i: number) =>
      contentH - (i === 0 ? (sidebar?.headerPlacement === 'full' ? headerH : 0) : runningH);
    const toMeasured = (blocks: Block[]) => blocks.map((b) => ({ key: b.key, height: h[b.key] ?? 0, keepWithNext: b.keepWithNext }));
    const main = paginate(toMeasured(layout.main), mainCap);
    const side = sidebar && layout.side ? paginate(toMeasured(layout.side), sideCap) : null;
    const pageCount = Math.max(main.pages.length, side ? side.pages.length : 0, 1);
    const last = pageCount - 1;
    const lastUsed = Math.max(main.used[last] ?? 0, side?.used[last] ?? 0);
    const lastCap = Math.max(1, mainCap(last));
    return { main, side, pageCount, lastUsed, lastFill: Math.min(1, lastUsed / lastCap) };
  }, [heights, layout, contentH, sidebar]);

  const blockByKey = useMemo(() => {
    const m = new Map<string, Block>();
    layout.main.forEach((b) => m.set(b.key, b));
    layout.side?.forEach((b) => m.set(b.key, b));
    return m;
  }, [layout]);

  /* ------------------------------ reporting ------------------------------ */

  const lineHeightPx = ptToPx(resume.theme.fontSize) * resume.theme.lineHeight;
  const metricsSig = `${result.pageCount}|${result.lastUsed.toFixed(1)}|${lineHeightPx.toFixed(2)}`;
  const lastSig = useRef('');
  useEffect(() => {
    if (!heights || !onMetrics || lastSig.current === metricsSig) return;
    lastSig.current = metricsSig;
    onMetrics({ pageCount: result.pageCount, lastPageFill: result.lastFill, lastPageUsedPx: result.lastUsed, lineHeightPx });
  }, [heights, metricsSig, onMetrics, result, lineHeightPx]);

  const readyFired = useRef(false);
  useEffect(() => {
    if (!onReady || readyFired.current || !heights || !fontsReady) return;
    readyFired.current = true;
    // Two frames: let the paginated pages paint before the consumer (e.g. window.print) runs.
    requestAnimationFrame(() => requestAnimationFrame(() => onReady()));
  }, [heights, fontsReady, onReady, fontEpoch]);

  /* ------------------------------ rendering ------------------------------ */

  const renderBlock = (b: Block) => (
    <div
      key={b.key}
      data-section={b.sectionId}
      data-item={b.itemId}
      className={cn('rs-block', interactive && 'rs-interactive', highlightSectionId === b.sectionId && 'rs-highlight')}
      onClick={
        interactive && onBlockClick
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              onBlockClick(b.sectionId, b.itemId);
            }
          : undefined
      }
    >
      {b.node}
    </div>
  );

  const headerNode = (
    <div
      data-section="personal"
      className={cn('rs-block', interactive && 'rs-interactive', highlightSectionId === 'personal' && 'rs-highlight')}
      onClick={interactive && onBlockClick ? () => onBlockClick('personal') : undefined}
    >
      {layout.header}
    </div>
  );

  const sideBg = sidebar?.background?.(ctx);
  const pages: ReactNode[] = [];
  for (let i = 0; i < result.pageCount; i++) {
    const mainKeys = result.main.pages[i] ?? [];
    const sideKeys = result.side?.pages[i] ?? [];
    const pageBody = sidebar ? (
      <div style={{ display: 'flex', flexDirection: sidebar.position === 'left' ? 'row' : 'row-reverse', columnGap: gutter, alignItems: 'flex-start' }}>
        <div style={{ width: sideW, flexShrink: 0 }}>{sideKeys.map((k) => renderBlock(blockByKey.get(k)!))}</div>
        <div style={{ width: mainW, flexShrink: 0 }}>
          {i === 0 && sidebar.headerPlacement === 'main' && headerNode}
          {mainKeys.map((k) => renderBlock(blockByKey.get(k)!))}
        </div>
      </div>
    ) : (
      mainKeys.map((k) => renderBlock(blockByKey.get(k)!))
    );

    const page = (
      <div
        className="rs-page"
        style={{
          ...pageStyle,
          width: paper.width,
          height: paper.height,
          padding: `${padY}px ${padX}px`,
          boxSizing: 'border-box',
          position: 'relative',
          overflow: 'hidden',
          background: '#ffffff',
        }}
      >
        {sideBg && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              [sidebar!.position]: 0,
              width: padX + sideW + gutter / 2,
              background: sideBg,
            }}
          />
        )}
        <div style={{ position: 'relative' }}>
          {i === 0 && (!sidebar || sidebar.headerPlacement === 'full') && headerNode}
          {i > 0 && layout.runningHeader?.(i + 1, result.pageCount)}
          {pageBody}
        </div>
      </div>
    );
    pages.push(<div key={i}>{renderPage ? renderPage(page, i, result.pageCount) : page}</div>);
  }

  const measureStyle: CSSProperties = {
    ...pageStyle,
    position: 'absolute',
    left: -100000,
    top: 0,
    visibility: 'hidden',
    pointerEvents: 'none',
    contain: 'layout style',
  };

  const measurer = (
    <div ref={measureRef} className="rs-measure" aria-hidden="true" style={measureStyle}>
      <div style={{ width: headerW }}>
        <div data-mkey={HEADER_KEY} className="rs-block">
          {layout.header}
        </div>
      </div>
      {layout.runningHeader && (
        <div style={{ width: contentW }}>
          <div data-mkey={RUNNING_KEY} className="rs-block">
            {layout.runningHeader(2, 2)}
          </div>
        </div>
      )}
      <div style={{ width: mainW }}>
        {layout.main.map((b) => (
          <div key={b.key} data-mkey={b.key} className="rs-block">
            {b.node}
          </div>
        ))}
      </div>
      {sidebar && layout.side && (
        <div style={{ width: sideW }}>
          {layout.side.map((b) => (
            <div key={b.key} data-mkey={b.key} className="rs-block">
              {b.node}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      {typeof document !== 'undefined' ? createPortal(measurer, document.body) : null}
      {heights ? pages : null}
    </>
  );
}
