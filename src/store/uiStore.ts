import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark' | 'system';
export type LeftTab = 'content' | 'design' | 'copilot' | 'history';
export type AiMode = 'auto' | 'heuristic';

export interface LayoutMetrics {
  pageCount: number;
  /** Fraction (0–1) of the last page's content area that is filled. */
  lastPageFill: number;
  /** Content height that spilled onto the final page, in px. */
  lastPageUsedPx: number;
  /** One rendered body line, in px (font-size × line-height). */
  lineHeightPx: number;
}

interface UiState {
  themeMode: ThemeMode;
  zoom: number;
  leftTab: LeftTab;
  aiMode: AiMode;
  expandedSectionId: string | null;
  /** Section/item the canvas should highlight and the editor should scroll to. */
  focusTarget: { sectionId: string; itemId?: string; nonce: number } | null;
  mobilePreviewOpen: boolean;
  layout: LayoutMetrics;
  fitting: boolean;

  setThemeMode: (m: ThemeMode) => void;
  setZoom: (z: number) => void;
  setLeftTab: (t: LeftTab) => void;
  setAiMode: (m: AiMode) => void;
  setExpandedSection: (id: string | null) => void;
  focusSection: (sectionId: string, itemId?: string) => void;
  setMobilePreviewOpen: (open: boolean) => void;
  setLayout: (l: LayoutMetrics) => void;
  setFitting: (f: boolean) => void;
}

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 1.5;

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      themeMode: 'dark',
      zoom: 0.8,
      leftTab: 'content',
      aiMode: 'auto',
      expandedSectionId: 'personal',
      focusTarget: null,
      mobilePreviewOpen: false,
      layout: { pageCount: 1, lastPageFill: 0, lastPageUsedPx: 0, lineHeightPx: 13 },
      fitting: false,

      setThemeMode: (themeMode) => set({ themeMode }),
      setZoom: (z) => set({ zoom: Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)) * 100) / 100 }),
      setLeftTab: (leftTab) => set({ leftTab }),
      setAiMode: (aiMode) => set({ aiMode }),
      setExpandedSection: (expandedSectionId) => set({ expandedSectionId }),
      focusSection: (sectionId, itemId) =>
        set({ focusTarget: { sectionId, itemId, nonce: Date.now() }, expandedSectionId: sectionId, leftTab: 'content', mobilePreviewOpen: false }),
      setMobilePreviewOpen: (mobilePreviewOpen) => set({ mobilePreviewOpen }),
      setLayout: (layout) => set({ layout }),
      setFitting: (fitting) => set({ fitting }),
    }),
    {
      name: 'resume-studio:ui',
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // v2 made dark the default appearance; preferences saved under the old 'system' default move to dark.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<UiState>;
        if (version < 2 && (state.themeMode === undefined || state.themeMode === 'system')) state.themeMode = 'dark';
        return state as UiState;
      },
      partialize: (s) => ({ themeMode: s.themeMode, zoom: s.zoom, leftTab: s.leftTab, aiMode: s.aiMode }),
    },
  ),
);
