/**
 * env.ts — Production environment validation.
 *
 * Import this module anywhere that requires a validated env var.
 * In production, missing required vars cause an immediate process exit.
 * In development, missing vars produce loud warnings but allow the server
 * to continue so the dev loop is not broken.
 *
 * NEVER add defaults for secrets here — the whole point is to force
 * operators to set them explicitly.
 */

import { logger } from './logger';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/** Required in ALL environments */
const ALWAYS_REQUIRED = ['DATABASE_URL'] as const;

/** Required ONLY in production — fail hard if missing */
const PRODUCTION_REQUIRED = [
  'SESSION_SECRET', // HMAC signing key for saas_session cookie (min 32 chars)
  'NEXTAUTH_URL',   // Canonical URL used for cookie domain / redirects
] as const;

/** Strongly recommended in production — warn loudly but don't block */
const PRODUCTION_RECOMMENDED = [
  'JWT_SECRET',
  'NEXT_PUBLIC_BASE_URL',
] as const;

function validateEnv(): void {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Always-required: block in any env
  for (const key of ALWAYS_REQUIRED) {
    if (!process.env[key]) {
      errors.push(`Missing required env var: ${key}`);
    }
  }

  if (IS_PRODUCTION) {
    // Hard-fail if production secrets are absent
    for (const key of PRODUCTION_REQUIRED) {
      const val = process.env[key];
      if (!val) {
        errors.push(`[PRODUCTION] Missing required secret: ${key}`);
      } else if (key === 'SESSION_SECRET' && val.length < 32) {
        errors.push(`[PRODUCTION] SESSION_SECRET must be at least 32 characters (got ${val.length})`);
      }
    }

    // Warn about recommended vars
    for (const key of PRODUCTION_RECOMMENDED) {
      if (!process.env[key]) {
        warnings.push(`[PRODUCTION] Missing recommended env var: ${key} — some features may degrade`);
      }
    }

    // Catch dangerous dev-only vars leaking into production
    if (process.env.DEV_FALLBACK_ORG_ID) {
      errors.push('[PRODUCTION] DEV_FALLBACK_ORG_ID must NOT be set in production — remove it');
    }
    if (process.env.DATABASE_URL?.startsWith('file:')) {
      warnings.push('[PRODUCTION] DATABASE_URL points to a local file — ensure this is intentional for your deployment target');
    }
    if (process.env.NEXT_PUBLIC_SOCKET_URL?.includes('localhost')) {
      warnings.push('[PRODUCTION] NEXT_PUBLIC_SOCKET_URL contains "localhost" — update to production socket URL');
    }
    if (process.env.NEXT_PUBLIC_BASE_URL?.includes('localhost')) {
      warnings.push('[PRODUCTION] NEXT_PUBLIC_BASE_URL contains "localhost" — update to production domain');
    }
  }

  for (const w of warnings) {
    logger.warn('[ENV] ' + w);
  }

  if (errors.length > 0) {
    for (const e of errors) {
      logger.error('[ENV] STARTUP FAILURE: ' + e);
    }

    if (IS_PRODUCTION) {
      // Hard exit — do NOT start the server with broken env
      process.exit(1);
    }
  }
}

// Run validation once at module load time
validateEnv();

/**
 * Returns a required env var, throwing if absent.
 * Safe to call after validateEnv() has already screened for production.
 */
export function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val) {
    if (IS_PRODUCTION) {
      throw new Error(`Missing required env var: ${key}`);
    }
    return '';
  }
  return val;
}

/** Returns the SESSION_SECRET or a dev-only fallback (never used in production). */
export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;

  if (IS_PRODUCTION) {
    // validateEnv() would have already exited, but be defensive
    throw new Error('SESSION_SECRET is not set in production');
  }

  // Dev-only deterministic fallback — clearly not a secret
  return 'dev-only-insecure-session-key-do-not-use-in-production-32ch';
}

/** Returns the JWT_SECRET or a dev-only fallback. */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;

  if (IS_PRODUCTION) {
    throw new Error('JWT_SECRET is not set in production');
  }

  return 'dev-only-jwt-secret-not-for-production-use-32char';
}
