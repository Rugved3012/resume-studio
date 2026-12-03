import { existsSync } from 'node:fs';

/** Loads `.env` from the working directory (Node ≥ 20.12) before any other server module reads process.env. */
if (existsSync('.env') && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile('.env');
  } catch (e) {
    console.warn(`[env] Could not parse .env: ${(e as Error).message}`);
  }
}
