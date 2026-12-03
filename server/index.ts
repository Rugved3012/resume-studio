import './env';
import { createServer } from 'node:http';
import type { AccountUser, SessionInfo } from '../src/types/account';
import { LlmError, MODEL, hasCredentials } from './llm';
import { BadRequest, handleAts, handleCoverLetter, handleJdMatch, handleRewrite } from './routes';
import { HttpError, clientIp, parseCookies, parseJson, readRaw, send, type Ctx } from './http';
import { currentUser, handleLogin, handleLogout, handleSignup } from './auth';
import { billingConfig, billingEnabled, entitlementFor, handleCancel, handleSubscribe, handleVerify, handleWebhook, requirePro } from './billing';

const PORT = Number(process.env.PORT) || 8787;

type Handler = (ctx: Ctx) => unknown;

interface Route {
  handler: Handler;
  /** Webhooks come from Razorpay's servers, not the browser, so they skip the JSON/CSRF check. */
  external?: boolean;
}

async function sessionInfo(ctx: Ctx, user: AccountUser | null = currentUser(ctx)): Promise<SessionInfo> {
  return { user, entitlement: entitlementFor(user), billing: await billingConfig() };
}

/** Claude-powered routes are Pro-only when payments are enabled. */
const pro =
  (fn: (body: unknown) => Promise<unknown>): Handler =>
  (ctx) => {
    requirePro(ctx);
    return fn(ctx.body);
  };

const routes: Record<string, Route> = {
  'GET /api/health': { handler: () => ({ ok: true, llm: hasCredentials(), model: hasCredentials() ? MODEL : null, billing: billingEnabled() }) },

  'GET /api/auth/session': { handler: (ctx) => sessionInfo(ctx) },
  // The new session cookie is only on the response, so pass the user through explicitly.
  'POST /api/auth/signup': { handler: async (ctx) => sessionInfo(ctx, (await handleSignup(ctx)).user) },
  'POST /api/auth/login': { handler: async (ctx) => sessionInfo(ctx, (await handleLogin(ctx)).user) },
  'POST /api/auth/logout': { handler: handleLogout },

  'POST /api/billing/subscribe': { handler: handleSubscribe },
  'POST /api/billing/verify': { handler: handleVerify },
  'POST /api/billing/cancel': { handler: handleCancel },
  'POST /api/billing/webhook': { handler: handleWebhook, external: true },

  'POST /api/ai/rewrite': { handler: pro(handleRewrite) },
  'POST /api/ai/ats': { handler: pro(handleAts) },
  'POST /api/ai/jd-match': { handler: pro(handleJdMatch) },
  'POST /api/ai/cover-letter': { handler: pro(handleCoverLetter) },
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const key = `${req.method} ${url.pathname}`;
  const started = Date.now();
  const route = routes[key];
  if (!route) {
    send(res, 404, { error: 'Not found' });
    return;
  }

  const ctx: Ctx = { req, raw: Buffer.alloc(0), body: {}, ip: clientIp(req), cookies: parseCookies(req), setCookies: [] };
  const cookieHeaders = (): Record<string, string[]> => (ctx.setCookies.length ? { 'Set-Cookie': ctx.setCookies } : {});
  try {
    if (req.method === 'POST') {
      // Requiring a JSON content type blocks cross-site form posts (CSRF): browsers can only send
      // application/json cross-origin after a CORS preflight, which this server never approves.
      if (!route.external && !String(req.headers['content-type'] ?? '').includes('application/json')) {
        throw new HttpError(415, 'Expected application/json.');
      }
      ctx.raw = await readRaw(req);
      ctx.body = parseJson(ctx.raw);
    }
    const result = await route.handler(ctx);
    send(res, 200, result, cookieHeaders());
    if (!key.startsWith('GET ')) console.log(`${key} 200 ${Date.now() - started}ms`);
  } catch (e) {
    const headers = cookieHeaders();
    if (e instanceof HttpError) {
      send(res, e.status, { error: e.message, code: e.code }, headers);
    } else if (e instanceof BadRequest) {
      send(res, 400, { error: e.message }, headers);
    } else if (e instanceof LlmError) {
      send(res, e.status, { error: e.message }, headers);
    } else {
      console.error(`${key} failed`, e);
      send(res, 500, { error: 'Internal server error' }, headers);
    }
    console.log(`${key} ${e instanceof HttpError ? e.status : 'error'} ${Date.now() - started}ms`);
  }
});

server.listen(PORT, () => {
  console.log(
    `Resume Studio API listening on http://localhost:${PORT} — LLM ${hasCredentials() ? `enabled (${MODEL})` : 'disabled (heuristic mode)'}; payments ${billingEnabled() ? 'enabled (Razorpay)' : 'disabled (all features free)'}`,
  );
});
