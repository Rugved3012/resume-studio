import { create } from 'zustand';

/**
 * Vector PDF pipeline.
 *
 * `requestPdfExport()` mounts <PrintRoot/>, which renders the active resume with the very same
 * <ResumeDocument/> used by the canvas (identical pagination), injects an exact `@page` size with
 * zero margins, waits for fonts and measurement to settle and then invokes the browser's print
 * engine. "Save as PDF" produces a true vector PDF: selectable/searchable text, embedded web fonts,
 * clickable links, and page breaks exactly where the preview shows them.
 */
interface PrintState {
  jobId: number | null;
  start: () => void;
  finish: () => void;
}

export const usePrintStore = create<PrintState>((set) => ({
  jobId: null,
  start: () => set({ jobId: Date.now() }),
  finish: () => set({ jobId: null }),
}));

export function requestPdfExport(): void {
  if (usePrintStore.getState().jobId) return;
  usePrintStore.getState().start();
}
