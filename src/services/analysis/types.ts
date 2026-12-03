export type AnalysisSource = 'heuristic' | 'llm';

/* ------------------------------- ATS ------------------------------- */

export type AtsCategory = 'contact' | 'structure' | 'impact' | 'language' | 'formatting' | 'keywords';
export type Severity = 'critical' | 'warning' | 'tip';

export interface AtsIssue {
  id: string;
  category: AtsCategory;
  severity: Severity;
  title: string;
  detail: string;
  sectionId?: string;
  itemId?: string;
  bulletId?: string;
}

export interface CategoryScore {
  category: AtsCategory;
  label: string;
  score: number;
  weight: number;
}

export interface AtsStats {
  words: number;
  bullets: number;
  quantifiedBullets: number;
  weakBullets: number;
  passiveBullets: number;
  avgBulletWords: number;
}

export interface AtsReport {
  score: number;
  grade: 'Excellent' | 'Strong' | 'Fair' | 'Needs work';
  categories: CategoryScore[];
  issues: AtsIssue[];
  stats: AtsStats;
  source: AnalysisSource;
  /** Qualitative recruiter-style observations (LLM only). */
  insights: string[];
  generatedAt: string;
}

export interface AtsOptions {
  pageCount: number;
  templateAtsFriendly: 'excellent' | 'good';
  templateName: string;
  /** Pre-computed JD match, folded into the keyword category when present. */
  jdMatchPercent?: number;
}

/* ------------------------------- JD match ------------------------------- */

export type KeywordKind = 'hard' | 'soft';

export interface KeywordSuggestion {
  sectionId: string;
  itemId?: string;
  where: string;
  example?: string;
}

export interface KeywordMatch {
  keyword: string;
  kind: KeywordKind;
  /** Relative importance 1–3 (frequency in JD, presence in requirements). */
  importance: number;
  matched: boolean;
  /** Sentence from the JD in which the keyword appears. */
  context?: string;
  suggestion?: KeywordSuggestion;
}

export interface JdMatchReport {
  matchPercent: number;
  roleTitle: string;
  company: string;
  keywords: KeywordMatch[];
  source: AnalysisSource;
  summary: string;
  generatedAt: string;
}

/* ------------------------------- Rewriter ------------------------------- */

export type RewriteTone = 'leadership' | 'technical' | 'concise' | 'metrics';

export interface RewriteSuggestion {
  text: string;
  tone: RewriteTone;
  rationale: string;
  /** True when the suggestion contains [bracketed] placeholders the user must fill in. */
  hasPlaceholders: boolean;
}

export interface RewriteRequest {
  bullet: string;
  tone: RewriteTone;
  role?: string;
  company?: string;
  jobDescription?: string;
}

export interface RewriteResult {
  suggestions: RewriteSuggestion[];
  source: AnalysisSource;
  diagnosis: string[];
}

/* ------------------------------- Cover letter ------------------------------- */

export type CoverLetterTone = 'professional' | 'enthusiastic' | 'concise';

export interface CoverLetterRequest {
  companyName: string;
  roleTitle: string;
  hiringManager: string;
  tone: CoverLetterTone;
}

export interface CoverLetterResult {
  text: string;
  source: AnalysisSource;
}
