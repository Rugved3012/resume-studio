import { analyzeAts } from '@/services/analysis/ats';
import { rewriteBulletHeuristic } from '@/services/analysis/bulletRewriter';
import { generateCoverLetterHeuristic } from '@/services/analysis/coverLetter';
import { matchJobDescription } from '@/services/analysis/jdMatcher';
import type {
  AtsOptions,
  AtsReport,
  CoverLetterRequest,
  CoverLetterResult,
  JdMatchReport,
  RewriteRequest,
  RewriteResult,
} from '@/services/analysis/types';
import type { Resume } from '@/types/resume';
import { ApiError, isPro } from '@/store/authStore';

/**
 * AI service facade. Every capability has two providers:
 *  - remote: the `/api/ai/*` routes backed by Claude (server/), used when the server reports
 *    credentials and the user hasn't forced offline mode;
 *  - heuristic: the deterministic in-browser engines in services/analysis.
 * Remote failures transparently fall back to heuristics and surface a `notice`.
 */

export type AiMode = 'auto' | 'heuristic';

export interface AiStatus {
  reachable: boolean;
  llm: boolean;
  model: string | null;
}

export interface AiResponse<T> {
  data: T;
  notice?: string;
}

const HEALTH_TTL_MS = 30_000;
let healthCache: { at: number; value: AiStatus } | null = null;
let inflight: Promise<AiStatus> | null = null;

async function fetchWithTimeout(input: string, init: RequestInit = {}, ms = 45_000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(input, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function getAiStatus(force = false): Promise<AiStatus> {
  if (!force && healthCache && Date.now() - healthCache.at < HEALTH_TTL_MS) return healthCache.value;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetchWithTimeout('/api/health', {}, 2500);
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { llm?: boolean; model?: string };
      const value: AiStatus = { reachable: true, llm: !!body.llm, model: body.model ?? null };
      healthCache = { at: Date.now(), value };
      return value;
    } catch {
      const value: AiStatus = { reachable: false, llm: false, model: null };
      healthCache = { at: Date.now(), value };
      return value;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetchWithTimeout(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    try {
      const err = (await res.json()) as { error?: string; code?: string };
      if (err.error) message = err.error;
      code = err.code;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, res.status, code);
  }
  return (await res.json()) as T;
}

const PRO_NOTICE = 'Claude-powered AI is a Pro feature, so these are offline-engine results. Upgrade for the AI review.';

async function withFallback<T>(mode: AiMode, remote: () => Promise<T>, local: () => T): Promise<AiResponse<T>> {
  if (mode === 'heuristic') return { data: local() };
  const status = await getAiStatus();
  if (!status.llm) return { data: local() };
  // The server enforces this too; checking first avoids a pointless round trip.
  if (!isPro()) return { data: local(), notice: PRO_NOTICE };
  try {
    return { data: await remote() };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 402)) return { data: local(), notice: PRO_NOTICE };
    return { data: local(), notice: `AI service unavailable (${(e as Error).message}); used the offline engine instead.` };
  }
}

export const aiService = {
  rewriteBullet(req: RewriteRequest, mode: AiMode): Promise<AiResponse<RewriteResult>> {
    return withFallback(mode, () => postJson<RewriteResult>('/api/ai/rewrite', { request: req }), () => rewriteBulletHeuristic(req));
  },

  /** Heuristic scan is synchronous and instant; use this for live scoring while typing. */
  scanAtsLocal(resume: Resume, opts: AtsOptions): AtsReport {
    return analyzeAts(resume, opts);
  },

  /** Deep scan: heuristic score + LLM recruiter review (when available). */
  analyzeAts(resume: Resume, opts: AtsOptions, mode: AiMode): Promise<AiResponse<AtsReport>> {
    return withFallback(mode, () => postJson<AtsReport>('/api/ai/ats', { resume, options: opts }), () => analyzeAts(resume, opts));
  },

  matchJobLocal(resume: Resume, jd: string): JdMatchReport {
    return matchJobDescription(resume, jd);
  },

  matchJob(resume: Resume, jd: string, mode: AiMode): Promise<AiResponse<JdMatchReport>> {
    return withFallback(mode, () => postJson<JdMatchReport>('/api/ai/jd-match', { resume, jobDescription: jd }), () => matchJobDescription(resume, jd));
  },

  coverLetter(resume: Resume, req: CoverLetterRequest, mode: AiMode): Promise<AiResponse<CoverLetterResult>> {
    return withFallback(mode, () => postJson<CoverLetterResult>('/api/ai/cover-letter', { resume, request: req }), () => generateCoverLetterHeuristic(resume, req));
  },
};
