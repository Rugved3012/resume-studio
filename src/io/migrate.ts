import { DEFAULT_THEME, SECTION_DEFAULT_TITLES, emptyPersonal } from '@/data/factories';
import { uid, nowIso } from '@/lib/id';
import {
  CURRENT_SCHEMA_VERSION,
  type Bullet,
  type DateFormat,
  type FontFamilyId,
  type PaperSize,
  type Resume,
  type Section,
  type SectionType,
  type TemplateId,
  type ThemeSettings,
} from '@/types/resume';

const TEMPLATE_IDS: TemplateId[] = ['executive-classic', 'modern-tech', 'minimalist-swiss', 'creative-editorial', 'academic-cv'];
const FONT_IDS: FontFamilyId[] = ['inter', 'merriweather', 'roboto', 'jetbrains-mono', 'playfair-display'];
const DATE_FORMATS: DateFormat[] = ['MM/YYYY', 'Month YYYY', 'YYYY'];
const PAPERS: PaperSize[] = ['A4', 'Letter'];
const SECTION_TYPES: SectionType[] = ['summary', 'experience', 'projects', 'education', 'skills', 'certifications', 'awards', 'publications', 'custom'];

type Loose = Record<string, unknown>;

const isObj = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : fallback);
const num = (v: unknown, fallback: number, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const bool = (v: unknown, fallback = false): boolean => (typeof v === 'boolean' ? v : fallback);
const oneOf = <T extends string>(v: unknown, options: T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => str(x)).filter(Boolean) : []);

function bullets(v: unknown): Bullet[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((b): Bullet | null => {
      if (typeof b === 'string') return { id: uid('b'), html: b };
      if (isObj(b)) return { id: str(b.id) || uid('b'), html: str(b.html) };
      return null;
    })
    .filter((b): b is Bullet => b !== null);
}

function range(o: Loose) {
  return { startDate: str(o.startDate), endDate: str(o.endDate), current: bool(o.current) };
}

function normalizeTheme(v: unknown): ThemeSettings {
  const t = isObj(v) ? v : {};
  return {
    headingFont: oneOf(t.headingFont, FONT_IDS, DEFAULT_THEME.headingFont),
    bodyFont: oneOf(t.bodyFont, FONT_IDS, DEFAULT_THEME.bodyFont),
    fontSize: num(t.fontSize, DEFAULT_THEME.fontSize, 7, 14),
    lineHeight: num(t.lineHeight, DEFAULT_THEME.lineHeight, 1, 2),
    accentColor: /^#[0-9a-f]{6}$/i.test(str(t.accentColor)) ? str(t.accentColor) : DEFAULT_THEME.accentColor,
    marginX: num(t.marginX, DEFAULT_THEME.marginX, 6, 35),
    marginY: num(t.marginY, DEFAULT_THEME.marginY, 6, 35),
    sectionSpacing: num(t.sectionSpacing, DEFAULT_THEME.sectionSpacing, 2, 30),
    itemSpacing: num(t.itemSpacing, DEFAULT_THEME.itemSpacing, 0, 20),
    paperSize: oneOf(t.paperSize, PAPERS, DEFAULT_THEME.paperSize),
    dateFormat: oneOf(t.dateFormat, DATE_FORMATS, DEFAULT_THEME.dateFormat),
  };
}

function normalizeSection(v: unknown): Section | null {
  if (!isObj(v)) return null;
  const type = oneOf<SectionType>(v.type, SECTION_TYPES, 'custom');
  if (!SECTION_TYPES.includes(v.type as SectionType)) return null;
  const base = { id: str(v.id) || uid('sec'), title: str(v.title, SECTION_DEFAULT_TITLES[type]), visible: bool(v.visible, true) };
  const items = Array.isArray(v.items) ? v.items.filter(isObj) : [];
  const id = (o: Loose, p: string) => str(o.id) || uid(p);
  switch (type) {
    case 'summary':
      return { ...base, type, html: str(v.html) };
    case 'experience':
      return {
        ...base,
        type,
        items: items.map((o) => ({ id: id(o, 'exp'), role: str(o.role), company: str(o.company), location: str(o.location), ...range(o), bullets: bullets(o.bullets) })),
      };
    case 'projects':
      return {
        ...base,
        type,
        items: items.map((o) => ({
          id: id(o, 'prj'),
          name: str(o.name),
          role: str(o.role),
          link: str(o.link),
          technologies: strArr(o.technologies),
          ...range(o),
          bullets: bullets(o.bullets),
        })),
      };
    case 'education':
      return {
        ...base,
        type,
        items: items.map((o) => ({
          id: id(o, 'edu'),
          institution: str(o.institution),
          degree: str(o.degree),
          field: str(o.field),
          location: str(o.location),
          gpa: str(o.gpa),
          ...range(o),
          bullets: bullets(o.bullets),
        })),
      };
    case 'skills':
      return { ...base, type, items: items.map((o) => ({ id: id(o, 'skl'), name: str(o.name), skills: strArr(o.skills) })) };
    case 'certifications':
      return {
        ...base,
        type,
        items: items.map((o) => ({ id: id(o, 'crt'), name: str(o.name), issuer: str(o.issuer), date: str(o.date), credentialId: str(o.credentialId), link: str(o.link) })),
      };
    case 'awards':
      return { ...base, type, items: items.map((o) => ({ id: id(o, 'awd'), title: str(o.title), issuer: str(o.issuer), date: str(o.date), html: str(o.html) })) };
    case 'publications':
      return {
        ...base,
        type,
        items: items.map((o) => ({
          id: id(o, 'pub'),
          title: str(o.title),
          authors: str(o.authors),
          venue: str(o.venue),
          date: str(o.date),
          link: str(o.link),
          html: str(o.html),
        })),
      };
    case 'custom':
      return {
        ...base,
        type,
        items: items.map((o) => ({ id: id(o, 'cst'), title: str(o.title), subtitle: str(o.subtitle), location: str(o.location), ...range(o), html: str(o.html) })),
      };
  }
}

/** Validates and upgrades any resume-shaped object into the current schema. Never throws on missing fields. */
export function migrateResume(input: unknown): Resume {
  const o = isObj(input) ? input : {};
  const meta = isObj(o.meta) ? o.meta : {};
  const personal = isObj(o.personal) ? o.personal : {};
  const ts = nowIso();
  const sections = (Array.isArray(o.sections) ? o.sections : []).map(normalizeSection).filter((s): s is Section => s !== null);
  return {
    id: str(o.id) || uid('res'),
    meta: {
      title: str(meta.title, 'Imported Resume') || 'Imported Resume',
      targetRole: str(meta.targetRole),
      createdAt: str(meta.createdAt, ts) || ts,
      updatedAt: str(meta.updatedAt, ts) || ts,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    },
    templateId: oneOf(o.templateId, TEMPLATE_IDS, 'modern-tech'),
    theme: normalizeTheme(o.theme),
    personal: {
      ...emptyPersonal(),
      fullName: str(personal.fullName),
      headline: str(personal.headline),
      email: str(personal.email),
      phone: str(personal.phone),
      location: str(personal.location),
      website: str(personal.website),
      linkedin: str(personal.linkedin),
      github: str(personal.github),
      links: Array.isArray(personal.links)
        ? personal.links.filter(isObj).map((l) => ({ id: str(l.id) || uid('lnk'), label: str(l.label), url: str(l.url) }))
        : [],
    },
    sections,
    jobDescription: str(o.jobDescription),
  };
}
