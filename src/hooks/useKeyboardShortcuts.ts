import { useEffect } from 'react';
import { requestPdfExport } from '@/export/print';
import { getActiveResume, useStudioStore } from '@/store/studioStore';
import { ensureCanExport } from '@/store/authStore';
import { toast } from '@/components/ui/Toast';

/**
 * Global studio shortcuts:
 *   Ctrl/Cmd+Z          Undo (resume history, including inside text fields)
 *   Ctrl/Cmd+Shift+Z    Redo   (Ctrl+Y also accepted on Windows)
 *   Ctrl/Cmd+P          Export vector PDF (replaces the browser's print of the app chrome)
 *   Ctrl/Cmd+S          Save a named snapshot
 */
export function useKeyboardShortcuts(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.altKey) return;
      const key = e.key.toLowerCase();
      const temporal = useStudioStore.temporal.getState();

      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (temporal.pastStates.length) temporal.undo();
        return;
      }
      if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        if (temporal.futureStates.length) temporal.redo();
        return;
      }
      if (key === 'p') {
        e.preventDefault();
        const active = getActiveResume();
        if (active && ensureCanExport(active.templateId, 'pdf')) requestPdfExport();
        return;
      }
      if (key === 's') {
        e.preventDefault();
        const snap = useStudioStore.getState().saveSnapshot();
        if (snap) toast.success('Snapshot saved', 'Find it in the History tab.');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
