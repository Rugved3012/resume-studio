import { useEffect } from 'react';
import { getActiveResume, useStudioStore } from '@/store/studioStore';
import { useUiStore } from '@/store/uiStore';
import type { ThemeSettings } from '@/types/resume';
import { toast } from '@/components/ui/Toast';

/** Lower bounds that keep the document professional and ATS/OCR-legible. */
const FLOOR = { sectionSpacing: 5, itemSpacing: 3, lineHeight: 1.16, marginY: 9, marginX: 11, fontSize: 9 } as const;

/**
 * Produces the next, slightly tighter theme. Steps rotate through spacing → leading → margins →
 * font size so whitespace is spent before legibility. Returns null when every knob is at its floor.
 */
export function compressTheme(t: ThemeSettings, step: number): Partial<ThemeSettings> | null {
  const knobs: Array<() => Partial<ThemeSettings> | null> = [
    () => (t.sectionSpacing > FLOOR.sectionSpacing ? { sectionSpacing: Math.max(FLOOR.sectionSpacing, +(t.sectionSpacing - 1).toFixed(2)) } : null),
    () => (t.itemSpacing > FLOOR.itemSpacing ? { itemSpacing: Math.max(FLOOR.itemSpacing, +(t.itemSpacing - 0.75).toFixed(2)) } : null),
    () => (t.lineHeight > FLOOR.lineHeight ? { lineHeight: Math.max(FLOOR.lineHeight, +(t.lineHeight - 0.03).toFixed(2)) } : null),
    () => (t.marginY > FLOOR.marginY ? { marginY: Math.max(FLOOR.marginY, +(t.marginY - 1).toFixed(1)) } : null),
    () => (t.marginX > FLOOR.marginX ? { marginX: Math.max(FLOOR.marginX, +(t.marginX - 1).toFixed(1)) } : null),
    () => (t.fontSize > FLOOR.fontSize && step > 6 ? { fontSize: Math.max(FLOOR.fontSize, +(t.fontSize - 0.25).toFixed(2)) } : null),
  ];
  for (let i = 0; i < knobs.length; i++) {
    const patch = knobs[(step + i) % knobs.length]();
    if (patch) return patch;
  }
  return null;
}

/** Drives the "1-Click Fit to 1 Page" loop: tighten → re-measure → repeat until one page. */
export function useFitToPage(): void {
  const fitting = useUiStore((s) => s.fitting);
  const setFitting = useUiStore((s) => s.setFitting);
  const updateTheme = useStudioStore((s) => s.updateTheme);

  useEffect(() => {
    if (!fitting) return;
    let cancelled = false;
    let step = 0;
    let timer = 0;
    const tick = () => {
      if (cancelled) return;
      const resume = getActiveResume();
      const { layout } = useUiStore.getState();
      if (!resume) {
        setFitting(false);
        return;
      }
      if (layout.pageCount <= 1) {
        setFitting(false);
        toast.success('Fits on one page', step ? `Tightened spacing in ${step} small steps. Undo with Ctrl+Z.` : 'Already a single page.');
        return;
      }
      const patch = step < 48 ? compressTheme(resume.theme, step) : null;
      if (!patch) {
        setFitting(false);
        toast.warning('Could not fit on one page', 'Spacing is at its minimum. Trim older roles or the least impactful bullets.');
        return;
      }
      updateTheme(patch);
      step += 1;
      timer = window.setTimeout(tick, 140);
    };
    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fitting, setFitting, updateTheme]);
}
