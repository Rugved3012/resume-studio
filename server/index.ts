import './env';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { LlmError, MODEL, hasCredentials } from './llm';
import { BadRequest, handleAts, handleCoverLetter, handleJdMatch, handleRewrite } from './routes';

const PORT = Number(process.env.PORT) || 8787;
const MAX_BODY_BYTES = 1_000_000;

type Handler = (body: unknown) => Promise<unknown>;

const routes: Record<string, Handler> = {
  'POST /api/ai/rewrite': handleRewrite,
  'POST /api/ai/ats': handleAts,
  'POST /api/ai/jd-match': handleJdMatch,
  'POST /api/ai/cover-letter': handleCoverLetter,
};

function send(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new BadRequest('Request body too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(new BadRequest('Body is not valid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const key = `${req.method} ${url.pathname}`;
  const started = Date.now();

  if (key === 'GET /api/health') {
    send(res, 200, { ok: true, llm: hasCredentials(), model: hasCredentials() ? MODEL : null });
    return;
  }

  const handler = routes[key];
  if (!handler) {
    send(res, 404, { error: 'Not found' });
    return;
  }

  try {
    const body = await readJson(req);
    const result = await handler(body);
    send(res, 200, result);
    console.log(`${key} 200 ${Date.now() - started}ms`);
  } catch (e) {
    if (e instanceof BadRequest) {
      send(res, 400, { error: e.message });
    } else if (e instanceof LlmError) {
      send(res, e.status, { error: e.message });
    } else {
      console.error(`${key} failed`, e);
      send(res, 500, { error: 'Internal server error' });
    }
    console.log(`${key} error ${Date.now() - started}ms`);
  }
});

server.listen(PORT, () => {
  console.log(`Resume Studio API listening on http://localhost:${PORT} — LLM ${hasCredentials() ? `enabled (${MODEL})` : 'disabled (heuristic mode)'}`);
});
