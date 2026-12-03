import type { CSSProperties, ReactNode } from 'react';
import type { Resume, SectionType, TemplateId, ThemeSettings } from '@/types/resume';

/** Everything a template needs to render, pre-computed once per render pass. */
export interface RenderContext {
  resume: Resume;
  theme: ThemeSettings;
  /** Accent adjusted to guarantee ≥ 4.5:1 contrast on white for text usage. */
  accentText: string;
  /** Raw accent (decorative rules / backgrounds). */
  accent: string;
  headingFont: string;
  bodyFont: string;
  /** Body size in pt. */
  fs: number;
  lh: number;
  sectionGap: number; // pt
  itemGap: number; // pt
}

/**
 * The atomic unit of pagination. Blocks never split across pages; a block flagged `keepWithNext`
 * is moved to the next page together with its successor (headings stay with their first entry,
 * entry headers stay with their first bullet).
 */
export interface Block {
  key: string;
  sectionId: string;
  itemId?: string;
  keepWithNext?: boolean;
  node: ReactNode;
}

export interface TemplateLayout {
  /** Rendered once at the top of page 1, spanning the full content width. */
  header: ReactNode;
  /** Optional slim header for pages 2+ (e.g. "Name — CV — p. 2"). Receives the 1-based page number. */
  runningHeader?: (page: number, total: number) => ReactNode;
  main: Block[];
  side?: Block[];
}

export interface SidebarSpec {
  position: 'left' | 'right';
  /** Fraction of the content width used by the sidebar column. */
  ratio: number;
  gutterPt: number;
  /** 'main' places the page-1 header above the main column only; 'full' spans both columns. */
  headerPlacement: 'full' | 'main';
  /** Full-bleed tinted background for the sidebar strip. */
  background?: (ctx: RenderContext) => string;
  /** Section types routed to the sidebar. */
  sectionTypes: SectionType[];
}

export interface TemplateDefinition {
  id: TemplateId;
  name: string;
  tagline: string;
  description: string;
  /** Short explanation shown in the ATS scanner about how parsers see this layout. */
  atsNote: string;
  atsFriendly: 'excellent' | 'good';
  themeDefaults: Partial<ThemeSettings>;
  sidebar?: SidebarSpec;
  pageStyle: (ctx: RenderContext) => CSSProperties;
  build: (ctx: RenderContext) => TemplateLayout;
}
