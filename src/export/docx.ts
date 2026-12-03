import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  LevelFormat,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
  type ParagraphChild,
} from 'docx';
import { formatDate, formatDateRange } from '@/lib/dates';
import { downloadBlob, safeFilename } from '@/lib/download';
import { ensureContrast } from '@/lib/color';
import { sanitizeRichText } from '@/lib/html';
import { FONTS, PAPER } from '@/lib/units';
import { contactItems, isSectionEmpty } from '@/templates/shared';
import type { Resume, Section } from '@/types/resume';

/**
 * DOCX export. Word documents are edited and re-parsed by ATS, so the export always uses a
 * clean single-column structure (real headings, real list numbering, right-aligned tab stops)
 * while honouring the resume's fonts, accent colour, date format, paper size and margins.
 */

const TWIP_PER_MM = 56.6929;
const BULLET_REF = 'rs-bullets';

interface Style {
  font: string;
  headingFont: string;
  size: number; // half-points
  color: string;
  accent: string;
}

interface RunFormat {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
}

function run(text: string, s: Style, fmt: RunFormat = {}, extra: { size?: number; color?: string; font?: string } = {}): TextRun {
  return new TextRun({
    text,
    font: extra.font ?? s.font,
    size: extra.size ?? s.size,
    color: extra.color ?? s.color,
    bold: fmt.bold,
    italics: fmt.italics,
    underline: fmt.underline ? {} : undefined,
  });
}

/** Converts sanitized rich-text HTML into paragraphs, preserving bold/italic/underline/links/lists. */
function htmlToParagraphs(html: string, s: Style, opts: { bullet?: boolean; spacingAfter?: number } = {}): Paragraph[] {
  const doc = new DOMParser().parseFromString(`<body>${sanitizeRichText(html)}</body>`, 'text/html');
  const paragraphs: Paragraph[] = [];
  let current: ParagraphChild[] = [];
  let currentIsListItem = false;

  const flush = () => {
    if (!current.length) return;
    const isBullet = opts.bullet || currentIsListItem;
    paragraphs.push(
      new Paragraph({
        children: current,
        numbering: isBullet ? { reference: BULLET_REF, level: 0 } : undefined,
        spacing: { after: opts.spacingAfter ?? 40, line: 264 },
      }),
    );
    current = [];
    currentIsListItem = false;
  };

  const walk = (node: Node, fmt: RunFormat) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').replace(/\s+/g, ' ');
      if (text.trim() || (text === ' ' && current.length)) current.push(run(text, s, fmt));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    switch (tag) {
      case 'strong':
      case 'b':
        el.childNodes.forEach((c) => walk(c, { ...fmt, bold: true }));
        return;
      case 'em':
      case 'i':
        el.childNodes.forEach((c) => walk(c, { ...fmt, italics: true }));
        return;
      case 'u':
        el.childNodes.forEach((c) => walk(c, { ...fmt, underline: true }));
        return;
      case 'a': {
        const href = el.getAttribute('href');
        const text = el.textContent ?? '';
        if (href) current.push(new ExternalHyperlink({ link: href, children: [run(text, s, { ...fmt, underline: true }, { color: s.accent })] }));
        else current.push(run(text, s, fmt));
        return;
      }
      case 'br':
        flush();
        return;
      case 'p':
        flush();
        el.childNodes.forEach((c) => walk(c, fmt));
        flush();
        return;
      case 'ul':
      case 'ol':
        flush();
        el.childNodes.forEach((c) => walk(c, fmt));
        return;
      case 'li':
        flush();
        currentIsListItem = true;
        el.childNodes.forEach((c) => walk(c, fmt));
        flush();
        return;
      default:
        el.childNodes.forEach((c) => walk(c, fmt));
    }
  };

  doc.body.childNodes.forEach((n) => walk(n, {}));
  flush();
  return paragraphs;
}

function sectionHeading(title: string, s: Style): Paragraph {
  return new Paragraph({
    children: [run(title.toUpperCase(), s, { bold: true }, { color: s.accent, font: s.headingFont, size: Math.round(s.size * 1.12) })],
    spacing: { before: 200, after: 80 },
    border: { bottom: { color: s.accent, space: 1, style: BorderStyle.SINGLE, size: 6 } },
    keepNext: true,
  });
}

function splitLine(left: ParagraphChild[], right: string, s: Style, tabPos: number, opts: { keepNext?: boolean; before?: number } = {}): Paragraph {
  return new Paragraph({
    children: right ? [...left, new TextRun({ text: `\t${right}`, font: s.font, size: s.size, color: s.color })] : left,
    tabStops: [{ type: TabStopType.RIGHT, position: tabPos }],
    keepNext: opts.keepNext ?? true,
    spacing: { before: opts.before ?? 0, after: 0 },
  });
}

function sectionParagraphs(section: Section, resume: Resume, s: Style, tabPos: number): Paragraph[] {
  const df = resume.theme.dateFormat;
  const out: Paragraph[] = [sectionHeading(section.title, s)];
  const entryGap = 100;

  const entry = (title: string, subtitle: string, date: string, location: string, extra: string, idx: number) => {
    out.push(splitLine([run(title || subtitle, s, { bold: true })], date, s, tabPos, { before: idx === 0 ? 0 : entryGap }));
    if ((title && subtitle) || location) out.push(splitLine([run(title ? subtitle : '', s, { italics: true })], location, s, tabPos));
    if (extra) out.push(new Paragraph({ children: [run(extra, s, {}, { color: '444444' })], keepNext: true }));
  };

  switch (section.type) {
    case 'summary':
      out.push(...htmlToParagraphs(section.html, s));
      break;
    case 'experience':
      section.items.forEach((i, idx) => {
        entry(i.role, i.company, formatDateRange(i, df), i.location, '', idx);
        i.bullets.forEach((b) => out.push(...htmlToParagraphs(b.html, s, { bullet: true, spacingAfter: 20 })));
      });
      break;
    case 'projects':
      section.items.forEach((i, idx) => {
        entry(i.name, i.role, formatDateRange(i, df), '', [i.technologies.join(', '), i.link].filter(Boolean).join(' · '), idx);
        i.bullets.forEach((b) => out.push(...htmlToParagraphs(b.html, s, { bullet: true, spacingAfter: 20 })));
      });
      break;
    case 'education':
      section.items.forEach((i, idx) => {
        entry(i.institution, [i.degree, i.field].filter(Boolean).join(', '), formatDateRange(i, df), i.location, i.gpa ? `GPA: ${i.gpa}` : '', idx);
        i.bullets.forEach((b) => out.push(...htmlToParagraphs(b.html, s, { bullet: true, spacingAfter: 20 })));
      });
      break;
    case 'skills':
      section.items
        .filter((g) => g.skills.length)
        .forEach((g) =>
          out.push(new Paragraph({ children: [...(g.name ? [run(`${g.name}: `, s, { bold: true })] : []), run(g.skills.join(', '), s)], spacing: { after: 30 } })),
        );
      break;
    case 'certifications':
      section.items.forEach((i, idx) =>
        entry(i.name, i.issuer, formatDate(i.date, df), '', [i.credentialId && `Credential ID ${i.credentialId}`, i.link].filter(Boolean).join(' · '), idx),
      );
      break;
    case 'awards':
      section.items.forEach((i, idx) => {
        entry(i.title, i.issuer, formatDate(i.date, df), '', '', idx);
        out.push(...htmlToParagraphs(i.html, s));
      });
      break;
    case 'publications':
      section.items.forEach((i, idx) => {
        out.push(
          new Paragraph({
            children: [
              run(i.authors ? `${i.authors}. ` : '', s),
              run(i.date ? `(${formatDate(i.date, df)}). ` : '', s),
              run(`“${i.title}.” `, s, { bold: true }),
              run(i.venue ? `${i.venue}. ` : '', s, { italics: true }),
              run(i.link, s, {}, { color: '444444' }),
            ],
            spacing: { before: idx === 0 ? 0 : entryGap },
          }),
        );
        out.push(...htmlToParagraphs(i.html, s));
      });
      break;
    case 'custom':
      section.items.forEach((i, idx) => {
        entry(i.title, i.subtitle, formatDateRange(i, df), i.location, '', idx);
        out.push(...htmlToParagraphs(i.html, s));
      });
      break;
  }
  return out;
}

export async function buildDocx(resume: Resume): Promise<Blob> {
  const t = resume.theme;
  const paper = PAPER[t.paperSize];
  const pageW = Math.round(paper.widthMm * TWIP_PER_MM);
  const pageH = Math.round(paper.heightMm * TWIP_PER_MM);
  const marginX = Math.round(t.marginX * TWIP_PER_MM);
  const marginY = Math.round(t.marginY * TWIP_PER_MM);
  const tabPos = pageW - marginX * 2;
  const style: Style = {
    font: FONTS[t.bodyFont].docx,
    headingFont: FONTS[t.headingFont].docx,
    size: Math.round(t.fontSize * 2),
    color: '1A1A1A',
    accent: ensureContrast(t.accentColor).replace('#', '').toUpperCase(),
  };

  const p = resume.personal;
  const contacts = contactItems(p);
  const header: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [run(p.fullName || 'Your Name', style, { bold: true }, { size: Math.round(style.size * 2.3), font: style.headingFont, color: '111111' })],
      spacing: { after: 40 },
    }),
  ];
  if (p.headline) header.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [run(p.headline, style, {}, { color: style.accent })], spacing: { after: 40 } }));
  if (contacts.length) {
    const children: ParagraphChild[] = [];
    contacts.forEach((c, i) => {
      if (i > 0) children.push(run('  |  ', style, {}, { color: '888888' }));
      children.push(c.href ? new ExternalHyperlink({ link: c.href, children: [run(c.label, style)] }) : run(c.label, style));
    });
    header.push(new Paragraph({ alignment: AlignmentType.CENTER, children, spacing: { after: 120 } }));
  }

  const body = resume.sections.filter((s) => s.visible && !isSectionEmpty(s)).flatMap((s) => sectionParagraphs(s, resume, style, tabPos));

  const doc = new Document({
    creator: p.fullName || 'Resume Studio',
    title: `${p.fullName || 'Resume'} — Resume`,
    description: resume.meta.targetRole,
    styles: { default: { document: { run: { font: style.font, size: style.size } } } },
    numbering: {
      config: [
        {
          reference: BULLET_REF,
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: '•',
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 300, hanging: 220 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: { page: { size: { width: pageW, height: pageH }, margin: { top: marginY, bottom: marginY, left: marginX, right: marginX } } },
        children: [...header, ...body],
      },
    ],
  });
  return Packer.toBlob(doc);
}

export async function exportDocx(resume: Resume): Promise<void> {
  const blob = await buildDocx(resume);
  downloadBlob(blob, `${safeFilename(resume.personal.fullName || resume.meta.title)}_Resume.docx`);
}
