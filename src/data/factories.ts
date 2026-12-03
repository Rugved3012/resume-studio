import { uid, nowIso } from '@/lib/id';
import {
  CURRENT_SCHEMA_VERSION,
  type AwardItem,
  type Bullet,
  type CertificationItem,
  type CustomItem,
  type EducationItem,
  type ExperienceItem,
  type PersonalInfo,
  type ProjectItem,
  type PublicationItem,
  type Resume,
  type Section,
  type SectionType,
  type SkillGroup,
  type TemplateId,
  type ThemeSettings,
} from '@/types/resume';

export const SECTION_LABELS: Record<SectionType, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  projects: 'Projects',
  education: 'Education',
  skills: 'Skills',
  certifications: 'Certifications',
  awards: 'Awards & Honors',
  publications: 'Publications',
  custom: 'Custom Section',
};

export const SECTION_DEFAULT_TITLES: Record<SectionType, string> = {
  summary: 'Summary',
  experience: 'Experience',
  projects: 'Projects',
  education: 'Education',
  skills: 'Skills',
  certifications: 'Certifications',
  awards: 'Awards',
  publications: 'Publications',
  custom: 'Additional',
};

export const DEFAULT_THEME: ThemeSettings = {
  headingFont: 'inter',
  bodyFont: 'inter',
  fontSize: 10,
  lineHeight: 1.35,
  accentColor: '#1d4ed8',
  marginX: 16,
  marginY: 14,
  sectionSpacing: 11,
  itemSpacing: 7,
  paperSize: 'Letter',
  dateFormat: 'Month YYYY',
};

export const emptyPersonal = (): PersonalInfo => ({
  fullName: '',
  headline: '',
  email: '',
  phone: '',
  location: '',
  website: '',
  linkedin: '',
  github: '',
  links: [],
});

export const newBullet = (html = ''): Bullet => ({ id: uid('b'), html });

export const newExperience = (): ExperienceItem => ({
  id: uid('exp'),
  role: '',
  company: '',
  location: '',
  startDate: '',
  endDate: '',
  current: false,
  bullets: [newBullet()],
});

export const newProject = (): ProjectItem => ({
  id: uid('prj'),
  name: '',
  role: '',
  link: '',
  technologies: [],
  startDate: '',
  endDate: '',
  current: false,
  bullets: [newBullet()],
});

export const newEducation = (): EducationItem => ({
  id: uid('edu'),
  institution: '',
  degree: '',
  field: '',
  location: '',
  gpa: '',
  startDate: '',
  endDate: '',
  current: false,
  bullets: [],
});

export const newSkillGroup = (): SkillGroup => ({ id: uid('skl'), name: '', skills: [] });

export const newCertification = (): CertificationItem => ({
  id: uid('crt'),
  name: '',
  issuer: '',
  date: '',
  credentialId: '',
  link: '',
});

export const newAward = (): AwardItem => ({ id: uid('awd'), title: '', issuer: '', date: '', html: '' });

export const newPublication = (): PublicationItem => ({
  id: uid('pub'),
  title: '',
  authors: '',
  venue: '',
  date: '',
  link: '',
  html: '',
});

export const newCustomItem = (): CustomItem => ({
  id: uid('cst'),
  title: '',
  subtitle: '',
  location: '',
  startDate: '',
  endDate: '',
  current: false,
  html: '',
});

export function newItemFor(type: Exclude<SectionType, 'summary'>) {
  switch (type) {
    case 'experience':
      return newExperience();
    case 'projects':
      return newProject();
    case 'education':
      return newEducation();
    case 'skills':
      return newSkillGroup();
    case 'certifications':
      return newCertification();
    case 'awards':
      return newAward();
    case 'publications':
      return newPublication();
    case 'custom':
      return newCustomItem();
  }
}

export function newSection(type: SectionType, title?: string): Section {
  const base = { id: uid('sec'), title: title ?? SECTION_DEFAULT_TITLES[type], visible: true };
  switch (type) {
    case 'summary':
      return { ...base, type, html: '' };
    case 'experience':
      return { ...base, type, items: [newExperience()] };
    case 'projects':
      return { ...base, type, items: [newProject()] };
    case 'education':
      return { ...base, type, items: [newEducation()] };
    case 'skills':
      return { ...base, type, items: [newSkillGroup()] };
    case 'certifications':
      return { ...base, type, items: [newCertification()] };
    case 'awards':
      return { ...base, type, items: [newAward()] };
    case 'publications':
      return { ...base, type, items: [newPublication()] };
    case 'custom':
      return { ...base, type, items: [newCustomItem()] };
  }
}

export function createBlankResume(title = 'Untitled Resume', templateId: TemplateId = 'modern-tech'): Resume {
  const ts = nowIso();
  return {
    id: uid('res'),
    meta: { title, targetRole: '', createdAt: ts, updatedAt: ts, schemaVersion: CURRENT_SCHEMA_VERSION },
    templateId,
    theme: { ...DEFAULT_THEME },
    personal: emptyPersonal(),
    sections: [newSection('summary'), newSection('experience'), newSection('education'), newSection('skills')],
    jobDescription: '',
  };
}

/** Deep clone with fresh IDs for every nested entity (used for duplicate / persona instantiation). */
export function cloneResumeWithNewIds(source: Resume, title?: string): Resume {
  const copy = structuredClone(source);
  const ts = nowIso();
  copy.id = uid('res');
  copy.meta = { ...copy.meta, title: title ?? copy.meta.title, createdAt: ts, updatedAt: ts };
  copy.personal.links = copy.personal.links.map((l) => ({ ...l, id: uid('lnk') }));
  copy.sections = copy.sections.map((s) => {
    const sec = { ...s, id: uid('sec') } as Section;
    if (sec.type !== 'summary') {
      const items = (sec.items as Array<{ id: string; bullets?: Bullet[] }>).map((it) => ({
        ...it,
        id: uid('itm'),
        ...(it.bullets ? { bullets: it.bullets.map((b) => ({ ...b, id: uid('b') })) } : {}),
      }));
      (sec as { items: unknown[] }).items = items;
    }
    return sec;
  });
  return copy;
}
