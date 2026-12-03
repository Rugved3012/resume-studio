import { createBlankResume, newSection } from '@/data/factories';
import { normalizeDate } from '@/lib/dates';
import { uid } from '@/lib/id';
import { escapeHtml, textToHtml } from '@/lib/text';
import type { Bullet, Resume, ResumeExport, Section, Snapshot, WorkspaceBackup } from '@/types/resume';
import { migrateResume } from './migrate';

/**
 * Supported import formats:
 *  1. Resume Studio single-resume export   { kind: "resume-studio-resume", resume }
 *  2. Resume Studio workspace backup        { kind: "resume-studio-backup", resumes, snapshots }
 *  3. A bare Resume Studio `Resume` object  { personal, sections, ... }
 *  4. JSON Resume (jsonresume.org)          { basics, work, education, skills, ... }
 *  5. LinkedIn-style structured payload     { profile|firstName, positions, educations, skills, ... }
 */
export type ImportFormat = 'studio-resume' | 'studio-backup' | 'studio-raw' | 'json-resume' | 'linkedin';

export interface ImportResult {
  format: ImportFormat;
  resumes: Resume[];
  snapshots: Snapshot[];
  warnings: string[];
}

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const arr = (v: unknown): Loose[] => (Array.isArray(v) ? v.filter(isObj) : []);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (isObj(x) ? s(x.name) : s(x))).filter(Boolean) : []);
const toBullets = (lines: string[]): Bullet[] => lines.filter(Boolean).map((l) => ({ id: uid('b'), html: escapeHtml(l) }));

/** Splits a free-text description into bullet lines (newline / bullet-glyph separated). */
function descriptionToLines(text: string): string[] {
  return text
    .split(/\r?\n|•|·|•/)
    .map((l) => l.replace(/^[-*–]\s*/, '').trim())
    .filter((l) => l.length > 1);
}

function dateFromLinkedIn(v: unknown): string {
  if (isObj(v)) {
    const year = s(v.year);
    const month = s(v.month);
    if (year && month) return `${year}-${month.padStart(2, '0')}`;
    return year;
  }
  return normalizeDate(s(v));
}

/* -------------------------------- JSON Resume -------------------------------- */

function fromJsonResume(data: Loose): Resume {
  const r = createBlankResume('Imported (JSON Resume)');
  const basics = isObj(data.basics) ? data.basics : {};
  const loc = isObj(basics.location) ? basics.location : {};
  const profiles = arr(basics.profiles);
  const findProfile = (net: string) => s(profiles.find((p) => s(p.network).toLowerCase() === net)?.url);
  r.personal = {
    ...r.personal,
    fullName: s(basics.name),
    headline: s(basics.label),
    email: s(basics.email),
    phone: s(basics.phone),
    website: s(basics.url),
    location: [s(loc.city), s(loc.region), s(loc.countryCode)].filter(Boolean).join(', '),
    linkedin: findProfile('linkedin'),
    github: findProfile('github'),
    links: profiles
      .filter((p) => !['linkedin', 'github'].includes(s(p.network).toLowerCase()))
      .map((p) => ({ id: uid('lnk'), label: s(p.network), url: s(p.url) })),
  };
  const sections: Section[] = [];
  if (s(basics.summary)) sections.push({ ...(newSection('summary') as Extract<Section, { type: 'summary' }>), html: textToHtml(s(basics.summary)) });

  const work = arr(data.work);
  if (work.length) {
    sections.push({
      ...(newSection('experience') as Extract<Section, { type: 'experience' }>),
      items: work.map((w) => ({
        id: uid('exp'),
        role: s(w.position),
        company: s(w.name) || s(w.company),
        location: s(w.location),
        startDate: normalizeDate(s(w.startDate)),
        endDate: normalizeDate(s(w.endDate)),
        current: !s(w.endDate),
        bullets: toBullets([...(s(w.summary) ? descriptionToLines(s(w.summary)) : []), ...strList(w.highlights)]),
      })),
    });
  }
  const projects = arr(data.projects);
  if (projects.length) {
    sections.push({
      ...(newSection('projects') as Extract<Section, { type: 'projects' }>),
      items: projects.map((p) => ({
        id: uid('prj'),
        name: s(p.name),
        role: strList(p.roles).join(', '),
        link: s(p.url),
        technologies: strList(p.keywords),
        startDate: normalizeDate(s(p.startDate)),
        endDate: normalizeDate(s(p.endDate)),
        current: false,
        bullets: toBullets([...(s(p.description) ? [s(p.description)] : []), ...strList(p.highlights)]),
      })),
    });
  }
  const education = arr(data.education);
  if (education.length) {
    sections.push({
      ...(newSection('education') as Extract<Section, { type: 'education' }>),
      items: education.map((e) => ({
        id: uid('edu'),
        institution: s(e.institution),
        degree: s(e.studyType),
        field: s(e.area),
        location: '',
        gpa: s(e.score),
        startDate: normalizeDate(s(e.startDate)),
        endDate: normalizeDate(s(e.endDate)),
        current: false,
        bullets: toBullets(strList(e.courses).length ? [`Coursework: ${strList(e.courses).join(', ')}`] : []),
      })),
    });
  }
  const skills = arr(data.skills);
  if (skills.length) {
    sections.push({
      ...(newSection('skills') as Extract<Section, { type: 'skills' }>),
      items: skills.map((k) => ({ id: uid('skl'), name: s(k.name), skills: strList(k.keywords) })),
    });
  }
  const certs = arr(data.certificates);
  if (certs.length) {
    sections.push({
      ...(newSection('certifications') as Extract<Section, { type: 'certifications' }>),
      items: certs.map((c) => ({ id: uid('crt'), name: s(c.name), issuer: s(c.issuer), date: normalizeDate(s(c.date)), credentialId: '', link: s(c.url) })),
    });
  }
  const awards = arr(data.awards);
  if (awards.length) {
    sections.push({
      ...(newSection('awards') as Extract<Section, { type: 'awards' }>),
      items: awards.map((a) => ({ id: uid('awd'), title: s(a.title), issuer: s(a.awarder), date: normalizeDate(s(a.date)), html: textToHtml(s(a.summary)) })),
    });
  }
  const pubs = arr(data.publications);
  if (pubs.length) {
    sections.push({
      ...(newSection('publications') as Extract<Section, { type: 'publications' }>),
      items: pubs.map((p) => ({
        id: uid('pub'),
        title: s(p.name),
        authors: '',
        venue: s(p.publisher),
        date: normalizeDate(s(p.releaseDate)),
        link: s(p.url),
        html: textToHtml(s(p.summary)),
      })),
    });
  }
  const volunteer = arr(data.volunteer);
  if (volunteer.length) {
    sections.push({
      ...(newSection('custom', 'Volunteering') as Extract<Section, { type: 'custom' }>),
      items: volunteer.map((v) => ({
        id: uid('cst'),
        title: s(v.position),
        subtitle: s(v.organization),
        location: '',
        startDate: normalizeDate(s(v.startDate)),
        endDate: normalizeDate(s(v.endDate)),
        current: false,
        html: textToHtml([s(v.summary), ...strList(v.highlights)].filter(Boolean).join('\n')),
      })),
    });
  }
  r.sections = sections.length ? sections : r.sections;
  r.meta.title = r.personal.fullName ? `${r.personal.fullName} — Imported` : r.meta.title;
  r.meta.targetRole = r.personal.headline;
  return r;
}

/* -------------------------------- LinkedIn-style -------------------------------- */

function fromLinkedIn(data: Loose): Resume {
  const r = createBlankResume('Imported (LinkedIn)');
  const profile = isObj(data.profile) ? data.profile : data;
  const first = s(profile.firstName);
  const last = s(profile.lastName);
  const contact = isObj(data.contact) ? data.contact : isObj(profile.contact) ? profile.contact : {};
  r.personal = {
    ...r.personal,
    fullName: s(profile.fullName) || [first, last].filter(Boolean).join(' '),
    headline: s(profile.headline),
    location: s(profile.geoLocation) || s(profile.location) || s(profile.locationName),
    email: s(contact.email) || s(profile.email) || s(profile.emailAddress),
    phone: s(contact.phone) || s(profile.phone) || s(profile.phoneNumber),
    linkedin: s(profile.publicProfileUrl) || s(profile.profileUrl),
    website: s(profile.website),
  };
  const sections: Section[] = [];
  if (s(profile.summary)) sections.push({ ...(newSection('summary') as Extract<Section, { type: 'summary' }>), html: textToHtml(s(profile.summary)) });

  const positions = arr(data.positions ?? data.experience ?? data.experiences);
  if (positions.length) {
    sections.push({
      ...(newSection('experience') as Extract<Section, { type: 'experience' }>),
      items: positions.map((p) => {
        const tp = isObj(p.timePeriod) ? p.timePeriod : {};
        const end = dateFromLinkedIn(tp.endDate ?? p.endDate ?? p.finishedOn);
        return {
          id: uid('exp'),
          role: s(p.title),
          company: s(p.companyName) || s(p.company),
          location: s(p.locationName) || s(p.location),
          startDate: dateFromLinkedIn(tp.startDate ?? p.startDate ?? p.startedOn),
          endDate: end,
          current: !end,
          bullets: toBullets(descriptionToLines(s(p.description))),
        };
      }),
    });
  }
  const educations = arr(data.educations ?? data.education);
  if (educations.length) {
    sections.push({
      ...(newSection('education') as Extract<Section, { type: 'education' }>),
      items: educations.map((e) => {
        const tp = isObj(e.timePeriod) ? e.timePeriod : {};
        return {
          id: uid('edu'),
          institution: s(e.schoolName) || s(e.school),
          degree: s(e.degreeName) || s(e.degree),
          field: s(e.fieldOfStudy),
          location: '',
          gpa: s(e.grade),
          startDate: dateFromLinkedIn(tp.startDate ?? e.startDate),
          endDate: dateFromLinkedIn(tp.endDate ?? e.endDate),
          current: false,
          bullets: toBullets(descriptionToLines(s(e.activities) || s(e.description))),
        };
      }),
    });
  }
  const skills = strList(data.skills);
  if (skills.length) {
    sections.push({ ...(newSection('skills') as Extract<Section, { type: 'skills' }>), items: [{ id: uid('skl'), name: 'Core Skills', skills }] });
  }
  const certs = arr(data.certifications);
  if (certs.length) {
    sections.push({
      ...(newSection('certifications') as Extract<Section, { type: 'certifications' }>),
      items: certs.map((c) => ({
        id: uid('crt'),
        name: s(c.name),
        issuer: s(c.authority) || s(c.issuer),
        date: dateFromLinkedIn(isObj(c.timePeriod) ? c.timePeriod.startDate : c.date),
        credentialId: s(c.licenseNumber),
        link: s(c.url),
      })),
    });
  }
  const honors = arr(data.honors);
  if (honors.length) {
    sections.push({
      ...(newSection('awards') as Extract<Section, { type: 'awards' }>),
      items: honors.map((h) => ({ id: uid('awd'), title: s(h.title), issuer: s(h.issuer), date: dateFromLinkedIn(h.issueDate ?? h.date), html: textToHtml(s(h.description)) })),
    });
  }
  const projects = arr(data.projects);
  if (projects.length) {
    sections.push({
      ...(newSection('projects') as Extract<Section, { type: 'projects' }>),
      items: projects.map((p) => ({
        id: uid('prj'),
        name: s(p.title) || s(p.name),
        role: '',
        link: s(p.url),
        technologies: [],
        startDate: dateFromLinkedIn(isObj(p.timePeriod) ? p.timePeriod.startDate : p.startDate),
        endDate: dateFromLinkedIn(isObj(p.timePeriod) ? p.timePeriod.endDate : p.endDate),
        current: false,
        bullets: toBullets(descriptionToLines(s(p.description))),
      })),
    });
  }
  r.sections = sections.length ? sections : r.sections;
  r.meta.title = r.personal.fullName ? `${r.personal.fullName} — LinkedIn` : r.meta.title;
  r.meta.targetRole = r.personal.headline;
  return r;
}

/* -------------------------------- Detection -------------------------------- */

export function detectFormat(data: unknown): ImportFormat | null {
  if (!isObj(data)) return null;
  if (data.kind === 'resume-studio-backup' && Array.isArray(data.resumes)) return 'studio-backup';
  if (data.kind === 'resume-studio-resume' && isObj(data.resume)) return 'studio-resume';
  if (isObj(data.personal) && Array.isArray(data.sections)) return 'studio-raw';
  if (isObj(data.basics) || Array.isArray(data.work)) return 'json-resume';
  if (Array.isArray(data.positions) || isObj(data.profile) || (s(data.firstName) && (Array.isArray(data.educations) || Array.isArray(data.skills))))
    return 'linkedin';
  return null;
}

export function importFromText(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`The file is not valid JSON: ${(e as Error).message}`);
  }
  const format = detectFormat(data);
  if (!format) {
    throw new Error('Unrecognized format. Expected a Resume Studio export, a JSON Resume document, or a LinkedIn-style profile payload.');
  }
  const warnings: string[] = [];
  const obj = data as Loose;
  switch (format) {
    case 'studio-backup': {
      const backup = obj as unknown as WorkspaceBackup;
      const resumes = backup.resumes.map(migrateResume);
      const snapshots = (Array.isArray(backup.snapshots) ? backup.snapshots : [])
        .filter((sn) => isObj(sn) && isObj(sn.data))
        .map((sn) => ({ ...sn, data: migrateResume(sn.data) }));
      return { format, resumes, snapshots, warnings };
    }
    case 'studio-resume':
      return { format, resumes: [migrateResume((obj as unknown as ResumeExport).resume)], snapshots: [], warnings };
    case 'studio-raw':
      return { format, resumes: [migrateResume(obj)], snapshots: [], warnings };
    case 'json-resume': {
      const r = fromJsonResume(obj);
      if (!r.personal.fullName) warnings.push('No name found in "basics.name".');
      return { format, resumes: [r], snapshots: [], warnings };
    }
    case 'linkedin': {
      const r = fromLinkedIn(obj);
      if (!r.personal.email) warnings.push('LinkedIn payloads rarely include an email — add one under Personal Info.');
      return { format, resumes: [r], snapshots: [], warnings };
    }
  }
}

export const FORMAT_LABELS: Record<ImportFormat, string> = {
  'studio-resume': 'Resume Studio resume',
  'studio-backup': 'Resume Studio workspace backup',
  'studio-raw': 'Resume Studio resume (raw)',
  'json-resume': 'JSON Resume',
  linkedin: 'LinkedIn-style profile',
};
