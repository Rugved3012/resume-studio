import type { CSSProperties, ReactNode } from 'react';
import { ensureContrast } from '@/lib/color';
import { formatDate, formatDateRange } from '@/lib/dates';
import { sanitizeRichText, isRichTextEmpty } from '@/lib/html';
import { FONTS } from '@/lib/units';
import type { Bullet, PersonalInfo, Resume, Section, SkillsSection } from '@/types/resume';
import type { Block, RenderContext } from './types';

/* ----------------------------------------------------------------------------
 * Context
 * -------------------------------------------------------------------------- */

export function createRenderContext(resume: Resume): RenderContext {
  const t = resume.theme;
  return {
    resume,
    theme: t,
    accent: t.accentColor,
    accentText: ensureContrast(t.accentColor, '#ffffff', 4.5),
    headingFont: FONTS[t.headingFont].css,
    bodyFont: FONTS[t.bodyFont].css,
    fs: t.fontSize,
    lh: t.lineHeight,
    sectionGap: t.sectionSpacing,
    itemGap: t.itemSpacing,
  };
}

/* ----------------------------------------------------------------------------
 * Rich text
 * -------------------------------------------------------------------------- */

const sanitizeCache = new Map<string, string>();
function cachedSanitize(html: string): string {
  let v = sanitizeCache.get(html);
  if (v === undefined) {
    v = sanitizeRichText(html);
    if (sanitizeCache.size > 4000) sanitizeCache.clear();
    sanitizeCache.set(html, v);
  }
  return v;
}

export function RichText({ html, style, className }: { html: string; style?: CSSProperties; className?: string }) {
  return <div className={`rs-rich ${className ?? ''}`} style={style} dangerouslySetInnerHTML={{ __html: cachedSanitize(html) }} />;
}

export const hasText = (html: string | undefined): boolean => !!html && !isRichTextEmpty(html);

/* ----------------------------------------------------------------------------
 * Contact
 * -------------------------------------------------------------------------- */

export interface ContactItem {
  kind: 'email' | 'phone' | 'location' | 'website' | 'linkedin' | 'github' | 'link';
  label: string;
  href?: string;
}

const stripProtocol = (url: string) => url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
const withProtocol = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

export function contactItems(p: PersonalInfo): ContactItem[] {
  const items: ContactItem[] = [];
  if (p.email) items.push({ kind: 'email', label: p.email, href: `mailto:${p.email}` });
  if (p.phone) items.push({ kind: 'phone', label: p.phone, href: `tel:${p.phone.replace(/[^\d+]/g, '')}` });
  if (p.location) items.push({ kind: 'location', label: p.location });
  if (p.linkedin) items.push({ kind: 'linkedin', label: stripProtocol(p.linkedin), href: withProtocol(p.linkedin) });
  if (p.github) items.push({ kind: 'github', label: stripProtocol(p.github), href: withProtocol(p.github) });
  if (p.website) items.push({ kind: 'website', label: stripProtocol(p.website), href: withProtocol(p.website) });
  for (const l of p.links) if (l.url) items.push({ kind: 'link', label: l.label ? `${l.label}: ${stripProtocol(l.url)}` : stripProtocol(l.url), href: withProtocol(l.url) });
  return items;
}

export function ContactLink({ item, style }: { item: ContactItem; style?: CSSProperties }) {
  return item.href ? (
    <a href={item.href} style={{ color: 'inherit', textDecoration: 'none', ...style }}>
      {item.label}
    </a>
  ) : (
    <span style={style}>{item.label}</span>
  );
}

/** Inline contact row with separators. Plain text (no icons) keeps ATS parsing reliable. */
export function ContactLine({ items, separator = '·', style, gap = 6 }: { items: ContactItem[]; separator?: string; style?: CSSProperties; gap?: number }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: gap, rowGap: 2, ...style }}>
      {items.map((it, i) => (
        <span key={`${it.kind}-${i}`} style={{ display: 'inline-flex', gap }}>
          {i > 0 && <span aria-hidden="true" style={{ opacity: 0.55 }}>{separator}</span>}
          <ContactLink item={it} />
        </span>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Entry model — every item type is projected into this neutral shape so each
 * template only decides presentation, never data mapping.
 * -------------------------------------------------------------------------- */

export interface Entry {
  id: string;
  title: string;
  subtitle: string;
  location: string;
  date: string;
  /** Secondary line (technologies, GPA, credential ID, venue). */
  extra: string;
  link: string;
  bullets: Bullet[];
  /** Free-form paragraph body (awards, publications, custom). */
  body: string;
}

const stripLink = (url: string) => url.replace(/^https?:\/\//i, '').replace(/\/$/, '');

export function sectionEntries(section: Section, ctx: RenderContext): Entry[] {
  const df = ctx.theme.dateFormat;
  switch (section.type) {
    case 'summary':
    case 'skills':
      return [];
    case 'experience':
      return section.items.map((i) => ({
        id: i.id,
        title: i.role,
        subtitle: i.company,
        location: i.location,
        date: formatDateRange(i, df),
        extra: '',
        link: '',
        bullets: i.bullets.filter((b) => hasText(b.html)),
        body: '',
      }));
    case 'projects':
      return section.items.map((i) => ({
        id: i.id,
        title: i.name,
        subtitle: i.role,
        location: '',
        date: formatDateRange(i, df),
        extra: i.technologies.join(', '),
        link: i.link ? stripLink(i.link) : '',
        bullets: i.bullets.filter((b) => hasText(b.html)),
        body: '',
      }));
    case 'education':
      return section.items.map((i) => ({
        id: i.id,
        title: i.institution,
        subtitle: [i.degree, i.field].filter(Boolean).join(i.degree && i.field ? ', ' : ''),
        location: i.location,
        date: formatDateRange(i, df),
        extra: i.gpa ? `GPA: ${i.gpa}` : '',
        link: '',
        bullets: i.bullets.filter((b) => hasText(b.html)),
        body: '',
      }));
    case 'certifications':
      return section.items.map((i) => ({
        id: i.id,
        title: i.name,
        subtitle: i.issuer,
        location: '',
        date: formatDate(i.date, df),
        extra: i.credentialId ? `Credential ID ${i.credentialId}` : '',
        link: i.link ? stripLink(i.link) : '',
        bullets: [],
        body: '',
      }));
    case 'awards':
      return section.items.map((i) => ({
        id: i.id,
        title: i.title,
        subtitle: i.issuer,
        location: '',
        date: formatDate(i.date, df),
        extra: '',
        link: '',
        bullets: [],
        body: hasText(i.html) ? i.html : '',
      }));
    case 'publications':
      return section.items.map((i) => ({
        id: i.id,
        title: i.title,
        subtitle: i.authors,
        location: '',
        date: formatDate(i.date, df),
        extra: i.venue,
        link: i.link ? stripLink(i.link) : '',
        bullets: [],
        body: hasText(i.html) ? i.html : '',
      }));
    case 'custom':
      return section.items.map((i) => ({
        id: i.id,
        title: i.title,
        subtitle: i.subtitle,
        location: i.location,
        date: formatDateRange(i, df),
        extra: '',
        link: '',
        bullets: [],
        body: hasText(i.html) ? i.html : '',
      }));
  }
}

export function isSectionEmpty(section: Section): boolean {
  if (section.type === 'summary') return !hasText(section.html);
  if (section.type === 'skills') return section.items.every((g) => g.skills.length === 0);
  return section.items.length === 0;
}

export function visibleSections(resume: Resume): Section[] {
  return resume.sections.filter((s) => s.visible && !isSectionEmpty(s));
}

/* ----------------------------------------------------------------------------
 * Generic block builder
 * -------------------------------------------------------------------------- */

export interface BlockRenderers {
  heading: (section: Section) => ReactNode;
  summary: (html: string, section: Section) => ReactNode;
  entry: (entry: Entry, section: Section, index: number) => ReactNode;
  bullet: (bullet: Bullet, entry: Entry, index: number) => ReactNode;
  body: (html: string, entry: Entry) => ReactNode;
  skills: (section: SkillsSection) => ReactNode[];
  /** When true the heading is merged into the first content block (used by grid layouts). */
  inlineHeading?: boolean;
  /** Wraps every block of a section (used by grid layouts to add the label column). */
  wrap?: (node: ReactNode, section: Section, isFirst: boolean) => ReactNode;
}

export function buildSectionBlocks(section: Section, ctx: RenderContext, r: BlockRenderers): Block[] {
  const out: Block[] = [];
  const contents: Array<Omit<Block, 'node'> & { node: ReactNode }> = [];

  if (section.type === 'summary') {
    contents.push({ key: `${section.id}:summary`, sectionId: section.id, node: r.summary(section.html, section) });
  } else if (section.type === 'skills') {
    r.skills(section).forEach((node, i) => contents.push({ key: `${section.id}:skills:${i}`, sectionId: section.id, node }));
  } else {
    sectionEntries(section, ctx).forEach((entry, idx) => {
      const tail = entry.bullets.length > 0 || !!entry.body;
      contents.push({ key: `${section.id}:${entry.id}`, sectionId: section.id, itemId: entry.id, keepWithNext: tail, node: r.entry(entry, section, idx) });
      if (entry.body) contents.push({ key: `${section.id}:${entry.id}:body`, sectionId: section.id, itemId: entry.id, node: r.body(entry.body, entry) });
      entry.bullets.forEach((b, bi) =>
        contents.push({
          key: `${section.id}:${entry.id}:${b.id}`,
          sectionId: section.id,
          itemId: entry.id,
          keepWithNext: false,
          node: r.bullet(b, entry, bi),
        }),
      );
    });
  }

  if (!r.inlineHeading) {
    out.push({ key: `${section.id}:heading`, sectionId: section.id, keepWithNext: true, node: r.heading(section) });
  }
  contents.forEach((c, i) => {
    out.push({ ...c, node: r.wrap ? r.wrap(c.node, section, i === 0) : c.node });
  });
  return out;
}

/* ----------------------------------------------------------------------------
 * Small presentational helpers
 * -------------------------------------------------------------------------- */

export function BulletRow({ html, marker = '•', indent = 12, style, markerStyle }: { html: string; marker?: string; indent?: number; style?: CSSProperties; markerStyle?: CSSProperties }) {
  return (
    <div style={{ display: 'flex', paddingLeft: indent * 0.25, ...style }}>
      <span aria-hidden="true" style={{ width: indent, flexShrink: 0, ...markerStyle }}>
        {marker}
      </span>
      <RichText html={html} style={{ flex: 1, minWidth: 0 }} />
    </div>
  );
}

export function SplitRow({ left, right, style }: { left: ReactNode; right?: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, ...style }}>
      <div style={{ minWidth: 0 }}>{left}</div>
      {right ? <div style={{ flexShrink: 0, textAlign: 'right' }}>{right}</div> : null}
    </div>
  );
}

export const pt = (n: number) => `${n}pt`;
