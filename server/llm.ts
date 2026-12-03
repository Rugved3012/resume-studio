import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

export const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';

let client: Anthropic | null = null;

/** The SDK resolves credentials itself (ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile). */
export function getClient(): Anthropic {
  if (!client) client = new Anthropic({ maxRetries: 2, timeout: 60_000 });
  return client;
}

/** Cheap capability probe for /api/health: is any credential source configured? */
export function hasCredentials(): boolean {
  // RESUME_STUDIO_LLM=1 forces LLM mode when credentials come from an `ant auth login` profile on disk.
  return Boolean(
    process.env.RESUME_STUDIO_LLM === '1' ||
      process.env.ANTHROPIC_API_KEY ||
      process.env.ANTHROPIC_AUTH_TOKEN ||
      process.env.ANTHROPIC_PROFILE ||
      process.env.ANTHROPIC_FEDERATION_RULE_ID,
  );
}

export class LlmError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
  }
}

export type Effort = 'low' | 'medium' | 'high';

interface StructuredCall<T> {
  system: string;
  user: string;
  schema: Record<string, unknown>;
  validator: z.ZodType<T>;
  effort: Effort;
  maxTokens?: number;
}

/**
 * One structured-output request to Claude. The response is constrained to `schema` by the API
 * (output_config.format) and then re-validated with zod before it reaches the app.
 */
export async function callStructured<T>({ system, user, schema, validator, effort, maxTokens = 16000 }: StructuredCall<T>): Promise<T> {
  let response;
  try {
    response = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: user }],
      output_config: {
        effort,
        format: { type: 'json_schema', schema },
      },
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new LlmError('The AI service is rate limited — try again in a moment.', 429);
    if (e instanceof Anthropic.AuthenticationError) throw new LlmError('The AI service rejected the server credentials.', 503);
    if (e instanceof Anthropic.BadRequestError) throw new LlmError(`The AI request was invalid: ${e.message}`, 400);
    if (e instanceof Anthropic.APIConnectionError) throw new LlmError('Could not reach the AI service.', 503);
    if (e instanceof Anthropic.APIError) throw new LlmError(`AI service error (${e.status ?? 'unknown'}).`, 502);
    throw e;
  }

  if (response.stop_reason === 'refusal') throw new LlmError('The AI declined this request.', 422);
  if (response.stop_reason === 'max_tokens') throw new LlmError('The AI response was cut off.', 502);

  const text = response.content
    .filter((b): b is Extract<(typeof response.content)[number], { type: 'text' }> => b.type === 'text')
    .map((b) => b.text)
    .join('');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new LlmError('The AI returned malformed JSON.', 502);
  }
  const result = validator.safeParse(parsed);
  if (!result.success) throw new LlmError('The AI response did not match the expected shape.', 502);
  return result.data;
}
