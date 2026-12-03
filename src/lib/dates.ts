import type { DateFormat } from '../types/resume';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface ParsedDate {
  year: number;
  month: number | null; // 1-12
}

/** Parses "YYYY-MM", "YYYY", "MM/YYYY", "Mon YYYY", "Month YYYY". Returns null when unparseable. */
export function parsePartialDate(value: string): ParsedDate | null {
  const v = value.trim();
  if (!v) return null;
  let m = /^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/.exec(v);
  if (m) return { year: Number(m[1]), month: clampMonth(Number(m[2])) };
  m = /^(\d{1,2})\/(\d{4})$/.exec(v);
  if (m) return { year: Number(m[2]), month: clampMonth(Number(m[1])) };
  m = /^(\d{4})$/.exec(v);
  if (m) return { year: Number(m[1]), month: null };
  m = /^([A-Za-z]{3,9})\.?\s+(\d{4})$/.exec(v);
  if (m) {
    const idx = MONTHS.findIndex((name) => name.toLowerCase().startsWith(m![1].toLowerCase().slice(0, 3)));
    if (idx >= 0) return { year: Number(m[2]), month: idx + 1 };
  }
  return null;
}

function clampMonth(n: number): number | null {
  return n >= 1 && n <= 12 ? n : null;
}

/** Normalizes any accepted input into the stored "YYYY-MM" / "YYYY" form. */
export function normalizeDate(value: string): string {
  const p = parsePartialDate(value);
  if (!p) return value.trim();
  return p.month ? `${p.year}-${String(p.month).padStart(2, '0')}` : String(p.year);
}

export function formatDate(value: string, format: DateFormat): string {
  const p = parsePartialDate(value);
  if (!p) return value.trim();
  switch (format) {
    case 'YYYY':
      return String(p.year);
    case 'MM/YYYY':
      return p.month ? `${String(p.month).padStart(2, '0')}/${p.year}` : String(p.year);
    case 'Month YYYY':
      return p.month ? `${MONTHS_SHORT[p.month - 1]} ${p.year}` : String(p.year);
  }
}

export function formatDateRange(
  range: { startDate: string; endDate: string; current: boolean },
  format: DateFormat,
): string {
  const start = formatDate(range.startDate, format);
  const end = range.current ? 'Present' : formatDate(range.endDate, format);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start || end;
}

/** Months between two partial dates (inclusive of start month); used for tenure heuristics. */
export function monthsBetween(start: string, end: string, current: boolean, now = new Date()): number | null {
  const s = parsePartialDate(start);
  if (!s) return null;
  const e = current ? { year: now.getFullYear(), month: now.getMonth() + 1 } : parsePartialDate(end);
  if (!e) return null;
  return (e.year - s.year) * 12 + ((e.month ?? 12) - (s.month ?? 1)) + 1;
}

export function compareDatesDesc(a: string, b: string): number {
  const pa = parsePartialDate(a);
  const pb = parsePartialDate(b);
  const va = pa ? pa.year * 12 + (pa.month ?? 0) : -1;
  const vb = pb ? pb.year * 12 + (pb.month ?? 0) : -1;
  return vb - va;
}
