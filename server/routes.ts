import { z } from 'zod';
import { analyzeAts } from '../src/services/analysis/ats';
import { scoreKeywords } from '../src/services/analysis/jdMatcher';
import { resumeToPlainText } from '../src/services/analysis/resumeText';
import type { AtsOptions, AtsReport, CoverLetterRequest, CoverLetterResult, JdMatchReport, RewriteRequest, RewriteResult } from '../src/services/analysis/types';
import type { Resume } from '../src/types/resume';
import { callStructured } from './llm';
import { SYSTEM_ATS, SYSTEM_COVER_LETTER, SYSTEM_JD, SYSTEM_REWRITE } from './prompts';

/* ------------------------------------------------------------------ */
/* Request validation                                                  */
/* ------------------------------------------------------------------ */

const ResumeShape = z
  .object({
    personal: z.object({ fullName: z.string() }).passthrough(),
    sections: z.array(z.object({ id: z.string(), type: z.string() }).passthrough()),
    meta: z.object({ targetRole: z.string() }).passthrough(),
    theme: z.object({}).passthrough(),
    jobDescription: z.string(),
  })
  .passthrough();

const RewriteBody = z.object({
  request: z.object({
    bullet: z.string().min(1).max(1200),
    tone: z.enum(['leadership', 'technical', 'concise', 'metrics']),
    role: z.string().max(200).optional(),
    company: z.string().max(200).optional(),
    jobDescription: z.string().max(20000).optional(),
  }),
});

const AtsBody = z.object({
  resume: ResumeShape,
  options: z.object({
    pageCount: z.number().int().min(1).max(50),
    templateAtsFriendly: z.enum(['excellent', 'good']),
    templateName: z.string(),
    jdMatchPercent: z.number().min(0).max(100).optional(),
  }),
});

const JdBody = z.object({ resume: ResumeShape, jobDescription: z.string().min(20).max(20000) });

const CoverBody = z.object({
  resume: ResumeShape,
  request: z.object({
    companyName: z.string().max(200),
    roleTitle: z.string().max(200),
    hiringManager: z.string().max(200),
    tone: z.enum(['professional', 'enthusiastic', 'concise']),
  }),
});

export class BadRequest extends Error {}

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body);
  if (!r.success) throw new BadRequest(r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  return r.data;
}

/* ------------------------------------------------------------------ */
/* Output schemas (JSON Schema for the API + zod for re-validation)    */
/* ------------------------------------------------------------------ */

const rewriteSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['diagnosis', 'suggestions'],
  properties: {
    diagnosis: { type: 'array', items: { type: 'string' } },
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'rationale', 'hasPlaceholders'],
        properties: { text: { type: 'string' }, rationale: { type: 'string' }, hasPlaceholders: { type: 'boolean' } },
      },
    },
  },
};
const RewriteOut = z.object({
  diagnosis: z.array(z.string()),
  suggestions: z.array(z.object({ text: z.string().min(1), rationale: z.string(), hasPlaceholders: z.boolean() })).min(1),
});

const atsSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['insights', 'issues'],
  properties: {
    insights: { type: 'array', items: { type: 'string' } },
    issues: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['severity', 'category', 'title', 'detail'],
        properties: {
          severity: { type: 'string', enum: ['critical', 'warning', 'tip'] },
          category: { type: 'string', enum: ['language', 'impact', 'structure'] },
          title: { type: 'string' },
          detail: { type: 'string' },
        },
      },
    },
  },
};
const AtsOut = z.object({
  insights: z.array(z.string()),
  issues: z.array(z.object({ severity: z.enum(['critical', 'warning', 'tip']), category: z.enum(['language', 'impact', 'structure']), title: z.string(), detail: z.string() })),
});

const keywordItem = {
  type: 'object',
  additionalProperties: false,
  required: ['keyword', 'importance', 'context'],
  properties: { keyword: { type: 'string' }, importance: { type: 'integer', enum: [1, 2, 3] }, context: { type: 'string' } },
};
const jdSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['roleTitle', 'company', 'hardSkills', 'softSkills'],
  properties: {
    roleTitle: { type: 'string' },
    company: { type: 'string' },
    hardSkills: { type: 'array', items: keywordItem },
    softSkills: { type: 'array', items: keywordItem },
  },
};
const KeywordOut = z.object({ keyword: z.string(), importance: z.number(), context: z.string() });
const JdOut = z.object({ roleTitle: z.string(), company: z.string(), hardSkills: z.array(KeywordOut), softSkills: z.array(KeywordOut) });

const coverSchema = { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } };
const CoverOut = z.object({ text: z.string().min(40) });

/* ------------------------------------------------------------------ */
/* Handlers                                                            */
/* ------------------------------------------------------------------ */

export async function handleRewrite(body: unknown): Promise<RewriteResult> {
  const { request } = parseBody(RewriteBody, body) as { request: RewriteRequest };
  const user = [
    `Tone: ${request.tone}`,
    request.role ? `Role: ${request.role}` : '',
    request.company ? `Company: ${request.company}` : '',
    request.jobDescription ? `Target job description:\n<job_description>\n${request.jobDescription.slice(0, 6000)}\n</job_description>` : '',
    `Original bullet:\n<bullet>\n${request.bullet}\n</bullet>`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const out = await callStructured({ system: SYSTEM_REWRITE, user, schema: rewriteSchema, validator: RewriteOut, effort: 'low', maxTokens: 4000 });
  return {
    source: 'llm',
    diagnosis: out.diagnosis,
    suggestions: out.suggestions.slice(0, 4).map((s) => ({ ...s, tone: request.tone, text: s.text.replace(/\.\s*$/, '') })),
  };
}

export async function handleAts(body: unknown): Promise<AtsReport> {
  const { resume, options } = parseBody(AtsBody, body) as unknown as { resume: Resume; options: AtsOptions };
  const base = analyzeAts(resume, options);
  const user = `Target role: ${resume.meta.targetRole || 'not specified'}\n\n<resume>\n${resumeToPlainText(resume)}\n</resume>${
    resume.jobDescription.trim() ? `\n\n<job_description>\n${resume.jobDescription.slice(0, 6000)}\n</job_description>` : ''
  }`;
  const out = await callStructured({ system: SYSTEM_ATS, user, schema: atsSchema, validator: AtsOut, effort: 'medium', maxTokens: 8000 });
  const llmIssues = out.issues.slice(0, 6).map((i, idx) => ({ ...i, id: `llm_${idx}` }));
  const severityRank = { critical: 0, warning: 1, tip: 2 } as const;
  return {
    ...base,
    source: 'llm',
    insights: out.insights.slice(0, 6),
    issues: [...base.issues, ...llmIssues].sort((a, b) => severityRank[a.severity] - severityRank[b.severity]),
  };
}

export async function handleJdMatch(body: unknown): Promise<JdMatchReport> {
  const { resume, jobDescription } = parseBody(JdBody, body) as unknown as { resume: Resume; jobDescription: string };
  const out = await callStructured({
    system: SYSTEM_JD,
    user: `<job_description>\n${jobDescription}\n</job_description>`,
    schema: jdSchema,
    validator: JdOut,
    effort: 'low',
    maxTokens: 6000,
  });
  return scoreKeywords(
    resume,
    jobDescription,
    [
      ...out.hardSkills.slice(0, 25).map((k) => ({ ...k, kind: 'hard' as const })),
      ...out.softSkills.slice(0, 10).map((k) => ({ ...k, kind: 'soft' as const })),
    ],
    { roleTitle: out.roleTitle, company: out.company, source: 'llm' },
  );
}

export async function handleCoverLetter(body: unknown): Promise<CoverLetterResult> {
  const { resume, request } = parseBody(CoverBody, body) as unknown as { resume: Resume; request: CoverLetterRequest };
  const user = [
    `Company: ${request.companyName || 'not specified'}`,
    `Role: ${request.roleTitle || resume.meta.targetRole || 'not specified'}`,
    `Hiring manager: ${request.hiringManager || 'unknown — use "Dear Hiring Manager,"'}`,
    `Tone: ${request.tone}`,
    `<resume>\n${resumeToPlainText(resume)}\n</resume>`,
    resume.jobDescription.trim() ? `<job_description>\n${resume.jobDescription.slice(0, 8000)}\n</job_description>` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
  const out = await callStructured({ system: SYSTEM_COVER_LETTER, user, schema: coverSchema, validator: CoverOut, effort: 'medium', maxTokens: 8000 });
  return { text: out.text.trim(), source: 'llm' };
}
