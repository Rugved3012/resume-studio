import { compareDatesDesc } from '../../lib/dates';
import { clamp, htmlToText, wordCount } from '../../lib/text';
import type { Resume } from '../../types/resume';
import { ALL_ACTION_VERBS, BUZZWORDS, FIRST_PERSON, PASSIVE_AUX, WEAK_OPENERS, WEAK_VERBS } from './lexicon';
import { collectBullets, resumeToPlainText, type BulletRef } from './resumeText';
import type { AtsCategory, AtsIssue, AtsOptions, AtsReport, CategoryScore } from './types';

const CATEGORY_META: Record<AtsCategory, { label: string; weight: number }> = {
  contact: { label: 'Contact & Header', weight: 12 },
  structure: { label: 'Structure & Sections', weight: 18 },
  impact: { label: 'Quantified Impact', weight: 25 },
  language: { label: 'Language & Verbs', weight: 23 },
  formatting: { label: 'Formatting & Parsing', weight: 10 },
  keywords: { label: 'Keyword Coverage', weight: 12 },
};

const STANDARD_TITLES = /^(summary|professional summary|profile|about|experience|work experience|professional experience|employment|employment history|projects|education|skills|technical skills|core skills|certifications?|licenses|awards|honors|awards & honors|recognition|publications|research|volunteer(ing)?|leadership|languages|interests|additional|activities|teaching|grants|presentations|patents)$/i;

const METRIC_RE = /(\d[\d,.]*\s?(%|percent|x|×|k|m|b|mm|bn|million|billion|hours?|days?|weeks?|months?|years?|users?|customers?|clients?|people|engineers|reports?|requests|ms|seconds?|minutes?)?)|\$\s?\d|£\s?\d|€\s?\d|\b(doubled|tripled|halved)\b/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

export function isQuantified(text: string): boolean {
  return METRIC_RE.test(text);
}

export function firstWord(text: string): string {
  return (text.trim().split(/\s+/)[0] ?? '').replace(/[^A-Za-z-]/g, '');
}

export function weakOpener(text: string): string | null {
  const lower = text.trim().toLowerCase();
  return WEAK_OPENERS.find((w) => lower.startsWith(`${w} `) || lower === w) ?? null;
}

export function startsWithActionVerb(text: string): boolean {
  const w = firstWord(text).toLowerCase();
  if (!w) return false;
  if (WEAK_VERBS.has(w)) return false;
  return ALL_ACTION_VERBS.has(w) || /^[a-z]+ed$/.test(w);
}

export function isPassive(text: string): boolean {
  return PASSIVE_AUX.test(text);
}

/** Diagnoses one bullet; shared by the scanner and the rewrite panel. */
export function diagnoseBullet(text: string): string[] {
  const notes: string[] = [];
  const weak = weakOpener(text);
  if (weak) notes.push(`Opens with “${weak}”, which describes a duty rather than an outcome.`);
  else if (!startsWithActionVerb(text)) notes.push('Does not start with a strong past-tense action verb.');
  if (isPassive(text)) notes.push('Uses passive voice — make yourself the actor.');
  if (!isQuantified(text)) notes.push('No measurable result (%, $, time saved, scale).');
  if (FIRST_PERSON.test(text)) notes.push('Contains first-person pronouns; resumes are written in implied first person.');
  const wc = wordCount(text);
  if (wc > 35) notes.push(`Long (${wc} words) — aim for 15–30 words.`);
  if (wc < 7) notes.push(`Very short (${wc} words) — add context and impact.`);
  return notes;
}

let issueSeq = 0;
const issue = (i: Omit<AtsIssue, 'id'>): AtsIssue => ({ ...i, id: `ats_${++issueSeq}` });

export function analyzeAts(resume: Resume, opts: AtsOptions): AtsReport {
  issueSeq = 0;
  const issues: AtsIssue[] = [];
  const penalties: Record<AtsCategory, number> = { contact: 0, structure: 0, impact: 0, language: 0, formatting: 0, keywords: 0 };
  const hit = (cat: AtsCategory, points: number, i?: Omit<AtsIssue, 'id' | 'category'>) => {
    penalties[cat] += points;
    if (i) issues.push(issue({ ...i, category: cat }));
  };

  /* ---------------- Contact ---------------- */
  const p = resume.personal;
  if (!p.fullName.trim()) hit('contact', 40, { severity: 'critical', title: 'Missing name', detail: 'Add your full name — ATS uses it as the candidate record title.', sectionId: 'personal' });
  if (!p.email.trim()) hit('contact', 35, { severity: 'critical', title: 'Missing email', detail: 'Recruiters cannot contact you without an email address.', sectionId: 'personal' });
  else if (!EMAIL_RE.test(p.email.trim())) hit('contact', 20, { severity: 'warning', title: 'Email looks malformed', detail: `“${p.email}” does not look like a valid address.`, sectionId: 'personal' });
  if (!p.phone.trim()) hit('contact', 15, { severity: 'warning', title: 'Missing phone number', detail: 'Most recruiters screen by phone first.', sectionId: 'personal' });
  if (!p.location.trim()) hit('contact', 12, { severity: 'warning', title: 'Missing location', detail: 'ATS filters often match on city/region. “City, State” is enough.', sectionId: 'personal' });
  if (!p.linkedin.trim()) hit('contact', 8, { severity: 'tip', title: 'Add a LinkedIn URL', detail: 'Over 85% of recruiters check LinkedIn during screening.', sectionId: 'personal' });

  /* ---------------- Structure ---------------- */
  const visible = resume.sections.filter((s) => s.visible);
  const byType = (t: string) => visible.filter((s) => s.type === t);
  const exp = byType('experience');
  const hasExperience = exp.some((s) => s.type === 'experience' && s.items.length > 0);
  const isAcademic = opts.templateName.toLowerCase().includes('academic');
  if (!hasExperience && !isAcademic)
    hit('structure', 35, { severity: 'critical', title: 'No work experience section', detail: 'Add an Experience section — it is the primary field ATS parsers extract.' });
  if (!byType('education').length) hit('structure', 15, { severity: 'warning', title: 'No education section', detail: 'Many ATS knock-out filters require an education entry.' });
  if (!byType('skills').length) hit('structure', 15, { severity: 'warning', title: 'No skills section', detail: 'A dedicated skills section is the most reliable place for keyword matching.' });
  const summary = byType('summary')[0];
  if (!summary) hit('structure', 5, { severity: 'tip', title: 'Consider a short summary', detail: 'A 2–3 sentence summary helps recruiters and gives keyword context.' });
  else if (summary.type === 'summary') {
    const wc = wordCount(htmlToText(summary.html));
    if (wc === 0) hit('structure', 5, { severity: 'tip', title: 'Summary is empty', detail: 'Fill it in or hide the section.', sectionId: summary.id });
    else if (wc > 90) hit('structure', 6, { severity: 'warning', title: 'Summary is long', detail: `${wc} words — aim for 30–70 so it is read in a 6-second scan.`, sectionId: summary.id });
  }
  for (const s of visible) {
    if (!STANDARD_TITLES.test(s.title.trim()))
      hit('structure', 4, { severity: 'tip', title: `Non-standard heading “${s.title}”`, detail: 'ATS parsers map content by heading names. Prefer conventional titles (e.g. “Experience”, “Skills”).', sectionId: s.id });
  }
  for (const s of exp) {
    if (s.type !== 'experience') continue;
    const starts = s.items.map((i) => i.startDate);
    const sorted = [...starts].sort(compareDatesDesc);
    if (starts.join('|') !== sorted.join('|'))
      hit('structure', 6, { severity: 'warning', title: 'Experience is not reverse-chronological', detail: 'List your most recent role first — parsers and recruiters both expect it.', sectionId: s.id });
    for (const i of s.items) {
      if (!i.role.trim() || !i.company.trim())
        hit('structure', 6, { severity: 'warning', title: 'Incomplete experience entry', detail: 'Each role needs both a job title and an employer.', sectionId: s.id, itemId: i.id });
      if (!i.startDate || (!i.endDate && !i.current))
        hit('structure', 5, { severity: 'warning', title: `Missing dates for ${i.role || 'a role'}`, detail: 'Missing dates are a common ATS rejection trigger.', sectionId: s.id, itemId: i.id });
      const n = i.bullets.filter((b) => htmlToText(b.html)).length;
      if (n === 0) hit('structure', 6, { severity: 'warning', title: `No bullets for ${i.role || 'a role'}`, detail: 'Add 3–5 achievement bullets.', sectionId: s.id, itemId: i.id });
      else if (n > 7) hit('structure', 2, { severity: 'tip', title: `${n} bullets for ${i.role}`, detail: 'Trim to the 4–6 most impressive outcomes.', sectionId: s.id, itemId: i.id });
    }
  }
  if (!isAcademic && opts.pageCount > 2)
    hit('structure', 10, { severity: 'warning', title: `${opts.pageCount} pages`, detail: 'Industry resumes should be 1–2 pages. Use the Academic CV template for longer documents.' });

  /* ---------------- Impact & language (bullet-level) ---------------- */
  const bullets = collectBullets(resume);
  let quantified = 0;
  let weak = 0;
  let passive = 0;
  let totalWords = 0;
  const verbCounts = new Map<string, BulletRef[]>();
  const unquantified: BulletRef[] = [];

  for (const b of bullets) {
    const wc = wordCount(b.text);
    totalWords += wc;
    if (isQuantified(b.text)) quantified++;
    else unquantified.push(b);

    const opener = weakOpener(b.text);
    const fw = firstWord(b.text).toLowerCase();
    if (opener || !startsWithActionVerb(b.text)) {
      weak++;
      issues.push(
        issue({
          category: 'language',
          severity: opener ? 'warning' : 'tip',
          title: opener ? `Weak opener: “${opener}”` : `Weak start: “${firstWord(b.text)}”`,
          detail: `${b.owner}: “${truncate(b.text, 90)}” — lead with a strong action verb.`,
          sectionId: b.sectionId,
          itemId: b.itemId,
          bulletId: b.bulletId,
        }),
      );
    }
    if (isPassive(b.text)) {
      passive++;
      issues.push(
        issue({ category: 'language', severity: 'warning', title: 'Passive voice', detail: `${b.owner}: “${truncate(b.text, 90)}”`, sectionId: b.sectionId, itemId: b.itemId, bulletId: b.bulletId }),
      );
    }
    if (FIRST_PERSON.test(b.text)) {
      hit('language', 3, { severity: 'warning', title: 'First-person pronoun', detail: `${b.owner}: remove “I/my/we” — “${truncate(b.text, 80)}”`, sectionId: b.sectionId, itemId: b.itemId, bulletId: b.bulletId });
    }
    if (wc > 38) hit('language', 2, { severity: 'tip', title: 'Long bullet', detail: `${b.owner}: ${wc} words. Split or tighten to under 30.`, sectionId: b.sectionId, itemId: b.itemId, bulletId: b.bulletId });
    if (fw) verbCounts.set(fw, [...(verbCounts.get(fw) ?? []), b]);
  }

  for (const [verb, refs] of verbCounts) {
    if (refs.length >= 3 && ALL_ACTION_VERBS.has(verb))
      hit('language', 4, { severity: 'tip', title: `“${capitalizeWord(verb)}” used ${refs.length}×`, detail: 'Vary your verbs to keep bullets distinct.', sectionId: refs[0].sectionId, itemId: refs[0].itemId, bulletId: refs[0].bulletId });
  }

  const text = resumeToPlainText(resume).toLowerCase();
  for (const bw of BUZZWORDS) {
    if (text.includes(bw)) hit('language', 3, { severity: 'tip', title: `Cliché: “${bw}”`, detail: 'Replace generic self-descriptions with evidence.' });
  }

  const nBullets = bullets.length;
  const quantRatio = nBullets ? quantified / nBullets : 0;
  const weakRatio = nBullets ? weak / nBullets : 0;
  const passiveRatio = nBullets ? passive / nBullets : 0;

  let impactScore = nBullets === 0 ? 20 : clamp(Math.round(30 + (quantRatio / 0.6) * 70), 0, 100);
  if (nBullets > 0 && quantRatio < 0.6) {
    issues.push(
      issue({
        category: 'impact',
        severity: quantRatio < 0.3 ? 'critical' : 'warning',
        title: `Only ${Math.round(quantRatio * 100)}% of bullets are quantified`,
        detail: 'Aim for 60%+ — add numbers: revenue, %, time saved, users, team size.',
      }),
    );
    unquantified.slice(0, 6).forEach((b) =>
      issues.push(
        issue({ category: 'impact', severity: 'tip', title: 'Add a metric', detail: `${b.owner}: “${truncate(b.text, 90)}”`, sectionId: b.sectionId, itemId: b.itemId, bulletId: b.bulletId }),
      ),
    );
  }
  if (nBullets === 0) issues.push(issue({ category: 'impact', severity: 'critical', title: 'No achievement bullets', detail: 'Add bullets under your experience and projects.' }));
  impactScore = clamp(impactScore - penalties.impact, 0, 100);

  const languageScore = clamp(Math.round(100 - weakRatio * 55 - passiveRatio * 35 - penalties.language), 0, 100);

  /* ---------------- Formatting ---------------- */
  if (opts.templateAtsFriendly === 'good')
    hit('formatting', 15, { severity: 'tip', title: `${opts.templateName} uses a multi-column grid`, detail: 'Most modern ATS handle it, but for strict portals export with Modern Tech or Executive Classic.' });
  if (resume.theme.fontSize < 9) hit('formatting', 15, { severity: 'warning', title: 'Font size below 9pt', detail: 'Small type hurts readability and OCR-based parsers.' });
  if (resume.theme.marginX < 10 || resume.theme.marginY < 9) hit('formatting', 8, { severity: 'tip', title: 'Very narrow margins', detail: 'Margins under ~10 mm can be clipped by some printers and parsers.' });
  if (EMOJI_RE.test(text)) hit('formatting', 20, { severity: 'warning', title: 'Emoji or pictographs detected', detail: 'ATS often render these as garbage characters — remove them.' });
  const headerAllCaps = /[A-Z]{25,}/.test(resumeToPlainText(resume).replace(/\n[A-Z &]+\n/g, '\n'));
  if (headerAllCaps) hit('formatting', 5, { severity: 'tip', title: 'Long all-caps text', detail: 'Reserve capitals for headings; all-caps body text is harder to scan.' });

  /* ---------------- Keywords ---------------- */
  const skillCount = visible.reduce((n, s) => n + (s.type === 'skills' ? s.items.reduce((m, g) => m + g.skills.length, 0) : 0), 0);
  let keywordScore: number;
  if (typeof opts.jdMatchPercent === 'number') {
    keywordScore = Math.round(opts.jdMatchPercent);
    if (opts.jdMatchPercent < 60)
      issues.push(issue({ category: 'keywords', severity: 'warning', title: `Job match is ${Math.round(opts.jdMatchPercent)}%`, detail: 'Open the Job Match tab to see missing keywords and where to add them.' }));
  } else {
    keywordScore = clamp(40 + skillCount * 6, 40, 85);
    issues.push(issue({ category: 'keywords', severity: 'tip', title: 'Paste a job description', detail: 'Keyword coverage is estimated. Add a target JD in Job Match for a precise score.' }));
    if (skillCount < 6) hit('keywords', 0, { severity: 'warning', title: `Only ${skillCount} skills listed`, detail: 'List 8–15 relevant hard skills grouped by category.' });
  }

  /* ---------------- Aggregate ---------------- */
  const scores: Record<AtsCategory, number> = {
    contact: clamp(100 - penalties.contact, 0, 100),
    structure: clamp(100 - penalties.structure, 0, 100),
    impact: impactScore,
    language: languageScore,
    formatting: clamp(100 - penalties.formatting, 0, 100),
    keywords: clamp(keywordScore - penalties.keywords, 0, 100),
  };
  const categories: CategoryScore[] = (Object.keys(CATEGORY_META) as AtsCategory[]).map((c) => ({
    category: c,
    label: CATEGORY_META[c].label,
    weight: CATEGORY_META[c].weight,
    score: scores[c],
  }));
  const totalWeight = categories.reduce((n, c) => n + c.weight, 0);
  const score = Math.round(categories.reduce((n, c) => n + c.score * c.weight, 0) / totalWeight);
  const grade: AtsReport['grade'] = score >= 85 ? 'Excellent' : score >= 70 ? 'Strong' : score >= 55 ? 'Fair' : 'Needs work';

  const severityRank = { critical: 0, warning: 1, tip: 2 } as const;
  issues.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  return {
    score,
    grade,
    categories,
    issues,
    stats: {
      words: wordCount(resumeToPlainText(resume)),
      bullets: nBullets,
      quantifiedBullets: quantified,
      weakBullets: weak,
      passiveBullets: passive,
      avgBulletWords: nBullets ? Math.round(totalWords / nBullets) : 0,
    },
    source: 'heuristic',
    insights: [],
    generatedAt: new Date().toISOString(),
  };
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function capitalizeWord(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
