import { escapeRegExp, normalizeForMatch, splitSentences, uniq } from '../../lib/text';
import type { Resume } from '../../types/resume';
import { HARD_SKILLS, SKILL_ALIASES, SOFT_SKILLS, STOPWORDS } from './lexicon';
import { collectItems, resumeToPlainText, type ItemRef } from './resumeText';
import type { JdMatchReport, KeywordKind, KeywordMatch, KeywordSuggestion } from './types';

/** Terms that collide with ordinary English and must match case-sensitively in the original text. */
const CASE_SENSITIVE: Record<string, RegExp> = {
  go: /\bGo(lang)?\b(?!-)/,
  r: /(^|[\s,(])R(?=[\s,).;]|$)(?![&'])/m,
  rest: /\bREST(ful)?\b/,
  sap: /\bSAP\b/,
  elk: /\bELK\b/,
  dart: /\bDart\b/,
  swift: /\bSwift\b/,
  spring: /\bSpring\b/,
  lua: /\bLua\b/,
  helm: /\bHelm\b/,
  growth: /\bgrowth\b/i,
};

/** Soft-skill / generic terms that are too ambiguous to count from a bare mention. */
const LOW_SIGNAL = new Set(['growth', 'security', 'networking', 'packaging', 'teaching', 'audit', 'pricing', 'roadmap', 'presentation', 'analytical', 'organizational']);

function termRegex(term: string): RegExp {
  return new RegExp(`(?<![a-z0-9])${escapeRegExp(term)}(?![a-z0-9])`, 'g');
}

function canonical(term: string): string {
  return SKILL_ALIASES[term] ?? term;
}

/** All surface forms that should count as the canonical term. */
function surfaceForms(canon: string): string[] {
  const forms = [canon];
  for (const [alias, target] of Object.entries(SKILL_ALIASES)) if (target === canon) forms.push(alias);
  return uniq(forms);
}

function countIn(term: string, normalized: string, original: string): number {
  if (CASE_SENSITIVE[term]) {
    const re = new RegExp(CASE_SENSITIVE[term].source, CASE_SENSITIVE[term].flags.includes('g') ? CASE_SENSITIVE[term].flags : `${CASE_SENSITIVE[term].flags}g`);
    return (original.match(re) ?? []).length;
  }
  return (normalized.match(termRegex(term)) ?? []).length;
}

function presentIn(canon: string, normalized: string, original: string): boolean {
  return surfaceForms(canon).some((f) => countIn(f, normalized, original) > 0);
}

/** Capitalized multi-occurrence tokens not in the dictionary (product names, tools). */
function extractProperNouns(jd: string, known: Set<string>): string[] {
  const counts = new Map<string, number>();
  for (const sentence of splitSentences(jd)) {
    const tokens = sentence.split(/\s+/).slice(1); // skip sentence-initial capital
    for (const raw of tokens) {
      const t = raw.replace(/[^A-Za-z0-9+#.]/g, '').replace(/\.$/, '');
      if (t.length < 3 || !/^[A-Z][A-Za-z0-9+#.]*[a-z0-9+#]/.test(t)) continue;
      const lower = t.toLowerCase();
      if (STOPWORDS.has(lower) || known.has(lower)) continue;
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([t]) => t);
}

function guessRoleTitle(jd: string): string {
  const firstLine = jd.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  if (firstLine.length > 0 && firstLine.length <= 90 && !/[.!?]$/.test(firstLine)) return firstLine.replace(/^(job title|role|position)\s*[:\-–]\s*/i, '');
  const m = /(?:hiring|seeking|looking for)\s+(?:an?\s+)?([A-Z][\w/&\- ]{3,60}?)(?:\s+to|\s+who|[.,])/.exec(jd);
  return m ? m[1].trim() : '';
}

function guessCompany(jd: string): string {
  const patterns = [/\bAbout\s+([A-Z][\w&.\- ]{1,40}?)[\n:]/, /\bat\s+([A-Z][\w&.-]+(?:\s+[A-Z][\w&.-]+){0,2})(?=[,.\s])/, /^([A-Z][\w&.-]+(?:\s+[A-Z][\w&.-]+){0,2})\s+is\s+(?:a|an|the)\b/m];
  for (const re of patterns) {
    const m = re.exec(jd);
    if (m && !STOPWORDS.has(m[1].toLowerCase()) && !/^(We|Our|The|This|You)$/.test(m[1])) return m[1].trim();
  }
  return '';
}

function tokenSet(text: string): Set<string> {
  return new Set(
    normalizeForMatch(text)
      .split(' ')
      .filter((t) => t.length > 2 && !STOPWORDS.has(t)),
  );
}

function bestItemFor(context: string, items: ItemRef[], types: ItemRef['sectionType'][]): ItemRef | undefined {
  const ctx = tokenSet(context);
  let best: ItemRef | undefined;
  let bestScore = -1;
  items
    .filter((i) => types.includes(i.sectionType))
    .forEach((item, idx) => {
      const tokens = tokenSet(item.text);
      let overlap = 0;
      ctx.forEach((t) => tokens.has(t) && overlap++);
      const score = overlap - idx * 0.01; // prefer more recent entries on ties
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    });
  return best;
}

function suggest(keyword: string, kind: KeywordKind, context: string, resume: Resume, items: ItemRef[]): KeywordSuggestion | undefined {
  if (kind === 'hard') {
    const skillsSection = resume.sections.find((s) => s.type === 'skills' && s.visible);
    const target = bestItemFor(context, items, ['experience', 'projects']);
    if (target) {
      return {
        sectionId: target.sectionId,
        itemId: target.itemId,
        where: `${skillsSection ? 'Skills, and ' : ''}a bullet under “${target.label}”`,
        example: `…by building/using ${keyword} to [achieve result] (e.g. “Implemented ${keyword}-based … reducing [metric] by [X%]”).`,
      };
    }
    if (skillsSection) return { sectionId: skillsSection.id, where: `Skills (“${skillsSection.title}”)`, example: `Add “${keyword}” to the most relevant skill group.` };
    return undefined;
  }
  const summary = resume.sections.find((s) => s.type === 'summary' && s.visible);
  const target = bestItemFor(context, items, ['experience']);
  if (target)
    return {
      sectionId: target.sectionId,
      itemId: target.itemId,
      where: `a bullet under “${target.label}”${summary ? ' or your summary' : ''}`,
      example: `Show it with evidence, e.g. “Led ${keyword} initiatives across [N] teams, resulting in [outcome].”`,
    };
  if (summary) return { sectionId: summary.id, where: 'your summary', example: `Demonstrate ${keyword} with a concrete example rather than stating it.` };
  return undefined;
}

export function matchJobDescription(resume: Resume, jd: string): JdMatchReport {
  const jdTrim = jd.trim();
  const now = new Date().toISOString();
  if (!jdTrim) {
    return { matchPercent: 0, roleTitle: '', company: '', keywords: [], source: 'heuristic', summary: 'Paste a job description to analyze.', generatedAt: now };
  }
  const jdNorm = normalizeForMatch(jdTrim);
  const sentences = splitSentences(jdTrim);
  const requirementSentences = sentences.filter((s) => /\b(require|must|need|qualif|experience with|proficien|expert|strong|years)/i.test(s));

  const found = new Map<string, { kind: KeywordKind; count: number }>();
  const scan = (terms: string[], kind: KeywordKind) => {
    for (const term of terms) {
      const canon = canonical(term);
      if (found.has(canon)) continue;
      const n = surfaceForms(canon).reduce((sum, f) => sum + countIn(f, jdNorm, jdTrim), 0);
      if (n > 0 && !(LOW_SIGNAL.has(canon) && n < 2)) found.set(canon, { kind, count: n });
    }
  };
  scan([...HARD_SKILLS, ...Object.keys(SKILL_ALIASES)], 'hard');
  scan(SOFT_SKILLS, 'soft');

  const known = new Set([...HARD_SKILLS, ...SOFT_SKILLS, ...Object.keys(SKILL_ALIASES)]);
  for (const noun of extractProperNouns(jdTrim, known)) {
    const lower = noun.toLowerCase();
    if (!found.has(lower) && !guessCompany(jdTrim).toLowerCase().includes(lower)) found.set(lower, { kind: 'hard', count: 2 });
  }

  const extracted: ExtractedKeyword[] = [];
  for (const [kw, { kind, count }] of found) {
    const inReq = requirementSentences.some((s) => presentIn(kw, normalizeForMatch(s), s));
    extracted.push({ keyword: kw, kind, importance: Math.min(3, (count >= 3 ? 2 : 1) + (inReq ? 1 : 0)) });
  }
  return scoreKeywords(resume, jdTrim, extracted, { roleTitle: guessRoleTitle(jdTrim), company: guessCompany(jdTrim), source: 'heuristic' });
}

export interface ExtractedKeyword {
  keyword: string;
  kind: KeywordKind;
  importance: number;
  context?: string;
}

/**
 * Scores an extracted keyword list against the resume. Shared by the heuristic extractor and the
 * LLM extractor (server), so match % and placement suggestions are computed identically.
 */
export function scoreKeywords(
  resume: Resume,
  jd: string,
  extracted: ExtractedKeyword[],
  meta: { roleTitle: string; company: string; source: JdMatchReport['source'] },
): JdMatchReport {
  const jdTrim = jd.trim();
  const resumeOriginal = resumeToPlainText(resume);
  const resumeNorm = normalizeForMatch(resumeOriginal);
  const sentences = splitSentences(jdTrim);
  const items = collectItems(resume);
  const seen = new Set<string>();
  const keywords: KeywordMatch[] = [];
  for (const ex of extracted) {
    const kw = canonical(ex.keyword.trim().toLowerCase());
    if (!kw || seen.has(kw)) continue;
    seen.add(kw);
    const context = ex.context || sentences.find((s) => presentIn(kw, normalizeForMatch(s), s));
    const matched = presentIn(kw, resumeNorm, resumeOriginal);
    keywords.push({
      keyword: kw,
      kind: ex.kind,
      importance: Math.min(3, Math.max(1, Math.round(ex.importance))),
      matched,
      context,
      suggestion: matched ? undefined : suggest(kw, ex.kind, context ?? kw, resume, items),
    });
  }

  keywords.sort((a, b) => Number(a.matched) - Number(b.matched) || b.importance - a.importance || (a.kind === 'hard' ? -1 : 1));

  const weightOf = (k: KeywordMatch) => k.importance * (k.kind === 'hard' ? 1 : 0.5);
  const total = keywords.reduce((n, k) => n + weightOf(k), 0);
  const got = keywords.filter((k) => k.matched).reduce((n, k) => n + weightOf(k), 0);
  const matchPercent = total ? Math.round((got / total) * 100) : 0;
  const missingHard = keywords.filter((k) => !k.matched && k.kind === 'hard');

  const summary = !keywords.length
    ? 'No recognizable skills found in the job description.'
    : `Matched ${keywords.filter((k) => k.matched).length} of ${keywords.length} keywords. ${
        missingHard.length ? `Top gaps: ${missingHard.slice(0, 4).map((k) => k.keyword).join(', ')}.` : 'All hard skills are covered.'
      }`;

  return { matchPercent, roleTitle: meta.roleTitle, company: meta.company, keywords, source: meta.source, summary, generatedAt: new Date().toISOString() };
}
