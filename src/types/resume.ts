/**
 * Canonical resume schema. Every renderer, exporter, importer and analyzer
 * operates on these types; nothing else in the app defines resume shape.
 *
 * Conventions:
 *  - Dates are stored as ISO-like partial strings: "YYYY-MM" or "YYYY" ("" = unset).
 *  - Rich text fields (`html`) hold sanitized HTML limited to:
 *    <p> <br> <strong>/<b> <em>/<i> <u> <a href> <ul> <ol> <li>.
 *  - IDs are opaque strings, stable across edits (used for React keys, DnD and jump-to-section).
 */

export type SectionType =
  | 'summary'
  | 'experience'
  | 'projects'
  | 'education'
  | 'skills'
  | 'certifications'
  | 'awards'
  | 'publications'
  | 'custom';

export type TemplateId = 'executive-classic' | 'modern-tech' | 'minimalist-swiss' | 'creative-editorial' | 'academic-cv';

export type FontFamilyId = 'inter' | 'merriweather' | 'roboto' | 'jetbrains-mono' | 'playfair-display';

export type DateFormat = 'MM/YYYY' | 'Month YYYY' | 'YYYY';

export type PaperSize = 'A4' | 'Letter';

export interface Bullet {
  id: string;
  html: string;
}

export interface ProfileLink {
  id: string;
  label: string;
  url: string;
}

export interface PersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
  links: ProfileLink[];
}

export interface DateRange {
  startDate: string;
  endDate: string;
  current: boolean;
}

export interface ExperienceItem extends DateRange {
  id: string;
  role: string;
  company: string;
  location: string;
  bullets: Bullet[];
}

export interface ProjectItem extends DateRange {
  id: string;
  name: string;
  role: string;
  link: string;
  technologies: string[];
  bullets: Bullet[];
}

export interface EducationItem extends DateRange {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string;
  gpa: string;
  bullets: Bullet[];
}

export interface SkillGroup {
  id: string;
  name: string;
  skills: string[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
  credentialId: string;
  link: string;
}

export interface AwardItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  html: string;
}

export interface PublicationItem {
  id: string;
  title: string;
  authors: string;
  venue: string;
  date: string;
  link: string;
  html: string;
}

export interface CustomItem extends DateRange {
  id: string;
  title: string;
  subtitle: string;
  location: string;
  html: string;
}

interface SectionBase<T extends SectionType> {
  id: string;
  type: T;
  title: string;
  visible: boolean;
}

export interface SummarySection extends SectionBase<'summary'> {
  html: string;
}
export interface ExperienceSection extends SectionBase<'experience'> {
  items: ExperienceItem[];
}
export interface ProjectsSection extends SectionBase<'projects'> {
  items: ProjectItem[];
}
export interface EducationSection extends SectionBase<'education'> {
  items: EducationItem[];
}
export interface SkillsSection extends SectionBase<'skills'> {
  items: SkillGroup[];
}
export interface CertificationsSection extends SectionBase<'certifications'> {
  items: CertificationItem[];
}
export interface AwardsSection extends SectionBase<'awards'> {
  items: AwardItem[];
}
export interface PublicationsSection extends SectionBase<'publications'> {
  items: PublicationItem[];
}
export interface CustomSection extends SectionBase<'custom'> {
  items: CustomItem[];
}

export type Section =
  | SummarySection
  | ExperienceSection
  | ProjectsSection
  | EducationSection
  | SkillsSection
  | CertificationsSection
  | AwardsSection
  | PublicationsSection
  | CustomSection;

export type ItemSection = Exclude<Section, SummarySection>;
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;
export type ItemOf<S extends ItemSection> = S['items'][number];
export type ResumeItem = ItemOf<ItemSection>;

export interface ThemeSettings {
  headingFont: FontFamilyId;
  bodyFont: FontFamilyId;
  /** Base body font size in points. */
  fontSize: number;
  /** Unitless line-height multiplier. */
  lineHeight: number;
  /** Hex color, e.g. "#1f3a8a". */
  accentColor: string;
  /** Page margins in millimetres. */
  marginX: number;
  marginY: number;
  /** Vertical gap before each section, in points. */
  sectionSpacing: number;
  /** Vertical gap between entries inside a section, in points. */
  itemSpacing: number;
  paperSize: PaperSize;
  dateFormat: DateFormat;
}

export interface ResumeMeta {
  title: string;
  targetRole: string;
  createdAt: string;
  updatedAt: string;
  /** Schema version for forward migrations. */
  schemaVersion: number;
}

export interface Resume {
  id: string;
  meta: ResumeMeta;
  templateId: TemplateId;
  theme: ThemeSettings;
  personal: PersonalInfo;
  sections: Section[];
  /** Target job description saved alongside this version of the resume. */
  jobDescription: string;
}

export interface Snapshot {
  id: string;
  resumeId: string;
  label: string;
  createdAt: string;
  data: Resume;
}

export interface WorkspaceBackup {
  kind: 'resume-studio-backup';
  version: 1;
  exportedAt: string;
  resumes: Resume[];
  snapshots: Snapshot[];
}

export interface ResumeExport {
  kind: 'resume-studio-resume';
  version: 1;
  exportedAt: string;
  resume: Resume;
}

export const CURRENT_SCHEMA_VERSION = 1;
