import { htmlToText } from '../../lib/text';
import type { Resume } from '../../types/resume';
import { isQuantified } from './ats';
import { matchJobDescription } from './jdMatcher';
import { collectBullets } from './resumeText';
import type { CoverLetterRequest, CoverLetterResult } from './types';

function yearsOfExperience(resume: Resume): number | null {
  const years: number[] = [];
  for (const s of resume.sections)
    if (s.type === 'experience') for (const i of s.items) if (/^\d{4}/.test(i.startDate)) years.push(Number(i.startDate.slice(0, 4)));
  if (!years.length) return null;
  return Math.max(1, new Date().getFullYear() - Math.min(...years));
}

function mostRecentRole(resume: Resume): { role: string; company: string } | null {
  for (const s of resume.sections) if (s.type === 'experience' && s.items[0]) return { role: s.items[0].role, company: s.items[0].company };
  return null;
}

function asSentence(bullet: string): string {
  const t = bullet.replace(/[.;]\s*$/, '');
  return t.charAt(0).toLowerCase() + t.slice(1);
}

/** Template-driven cover letter built only from facts present in the resume and JD. */
export function generateCoverLetterHeuristic(resume: Resume, req: CoverLetterRequest): CoverLetterResult {
  const p = resume.personal;
  const company = req.companyName.trim() || 'your company';
  const role = req.roleTitle.trim() || resume.meta.targetRole || 'this role';
  const greeting = req.hiringManager.trim() ? `Dear ${req.hiringManager.trim()},` : 'Dear Hiring Manager,';
  const yrs = yearsOfExperience(resume);
  const recent = mostRecentRole(resume);
  const jd = resume.jobDescription;
  const match = jd.trim() ? matchJobDescription(resume, jd) : null;
  const matchedSkills = match ? match.keywords.filter((k) => k.matched && k.kind === 'hard').slice(0, 4).map((k) => k.keyword) : [];
  const matchedSoft = match ? match.keywords.filter((k) => k.matched && k.kind === 'soft').slice(0, 2).map((k) => k.keyword) : [];
  const skillsFallback = resume.sections
    .flatMap((s) => (s.type === 'skills' ? s.items.flatMap((g) => g.skills) : []))
    .slice(0, 4);
  const skills = matchedSkills.length ? matchedSkills : skillsFallback;
  const highlights = collectBullets(resume)
    .filter((b) => isQuantified(b.text))
    .slice(0, req.tone === 'concise' ? 1 : 2);
  const summaryText = resume.sections.find((s) => s.type === 'summary');
  const summaryLine = summaryText && summaryText.type === 'summary' ? htmlToText(summaryText.html).split(/(?<=\.)\s/)[0] : '';

  const opener =
    req.tone === 'enthusiastic'
      ? `I was excited to see the ${role} opening at ${company}. ${yrs ? `With ${yrs}+ years of experience` : 'With hands-on experience'}${recent?.role ? ` — most recently as ${recent.role}${recent.company ? ` at ${recent.company}` : ''}` : ''}, I would love to bring that energy and track record to your team.`
      : `I am writing to apply for the ${role} position at ${company}. ${yrs ? `I bring ${yrs}+ years of experience` : 'I bring relevant experience'}${recent?.role ? `, most recently as ${recent.role}${recent.company ? ` at ${recent.company}` : ''}` : ''}${skills.length ? `, with depth in ${joinList(skills)}` : ''}.`;

  const proof = highlights.length
    ? `${highlights.length > 1 ? 'A few results I am proud of:' : 'One result I am proud of:'} ${highlights
        .map((h, i) => `${i === 0 ? 'at' : 'and at'} ${h.owner.split(' @ ').pop()}, I ${asSentence(h.text)}`)
        .join('; ')}.`
    : summaryLine
      ? summaryLine
      : '';

  const fit = match
    ? `Your description emphasizes ${joinList(match.keywords.filter((k) => k.importance >= 2).slice(0, 3).map((k) => k.keyword)) || 'impact and ownership'}${
        matchedSoft.length ? ` and ${joinList(matchedSoft)}` : ''
      } — areas where I have consistently delivered. I am particularly drawn to the chance to apply this experience at ${company}.`
    : `I am drawn to ${company} because of the opportunity to apply this experience to problems that matter to your customers.`;

  const close =
    req.tone === 'concise'
      ? `I would welcome a conversation about how I can contribute. Thank you for your consideration.`
      : `I would welcome the opportunity to discuss how my background can support ${company}'s goals. Thank you for your time and consideration — I look forward to hearing from you.`;

  const signature = [`Sincerely,`, p.fullName || '[Your Name]', [p.email, p.phone].filter(Boolean).join(' · ')].filter(Boolean).join('\n');
  const paragraphs = req.tone === 'concise' ? [opener, proof, close] : [opener, proof, fit, close];
  return { text: [greeting, '', ...paragraphs.filter(Boolean).flatMap((x) => [x, '']), signature].join('\n'), source: 'heuristic' };
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
