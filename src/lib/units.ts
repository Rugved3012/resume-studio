import type { FontFamilyId, PaperSize } from '@/types/resume';

/** CSS reference pixel density. */
export const PX_PER_IN = 96;
export const PX_PER_MM = PX_PER_IN / 25.4;
export const PX_PER_PT = PX_PER_IN / 72;

export const mmToPx = (mm: number) => mm * PX_PER_MM;
export const ptToPx = (pt: number) => pt * PX_PER_PT;

export interface PaperSpec {
  id: PaperSize;
  label: string;
  widthMm: number;
  heightMm: number;
  cssSize: string;
}

export const PAPER: Record<PaperSize, PaperSpec> = {
  A4: { id: 'A4', label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297, cssSize: 'A4' },
  Letter: { id: 'Letter', label: 'US Letter (8.5 × 11 in)', widthMm: 215.9, heightMm: 279.4, cssSize: 'letter' },
};

export function paperPx(size: PaperSize): { width: number; height: number } {
  const spec = PAPER[size];
  return { width: mmToPx(spec.widthMm), height: mmToPx(spec.heightMm) };
}

export interface FontSpec {
  id: FontFamilyId;
  label: string;
  css: string;
  /** Font name used inside DOCX exports (falls back gracefully in Word). */
  docx: string;
  category: 'sans' | 'serif' | 'mono' | 'display';
}

export const FONTS: Record<FontFamilyId, FontSpec> = {
  inter: { id: 'inter', label: 'Inter', css: "'Inter', 'Helvetica Neue', Arial, sans-serif", docx: 'Calibri', category: 'sans' },
  roboto: { id: 'roboto', label: 'Roboto', css: "'Roboto', 'Helvetica Neue', Arial, sans-serif", docx: 'Arial', category: 'sans' },
  merriweather: { id: 'merriweather', label: 'Merriweather', css: "'Merriweather', Georgia, 'Times New Roman', serif", docx: 'Georgia', category: 'serif' },
  'playfair-display': { id: 'playfair-display', label: 'Playfair Display', css: "'Playfair Display', Georgia, serif", docx: 'Georgia', category: 'display' },
  'jetbrains-mono': { id: 'jetbrains-mono', label: 'JetBrains Mono', css: "'JetBrains Mono', 'Consolas', monospace", docx: 'Consolas', category: 'mono' },
};
