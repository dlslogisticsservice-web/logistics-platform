/**
 * session.ts — HMAC-SHA256 signed session token utilities.
 *
 * Replaces raw base64(JSON) with base64url(payload).base64url(hmac_sig).
 * Uses the Web Crypto API (SubtleCrypto) so it works on both Node.js and
 * Edge runtimes without native bindings.
 *
 * Token format: <base64url-payload>.<base64url-signature>
 *
 * Backward compatibility:
 *   Old unsigned tokens (no ".") are rejected — this forces a fresh login.
 *   This is intentional: old unsigned sessions are a security risk.
 */

/**
 * Inline secret resolution — avoids importing env.ts (which uses process.exit,
 * a Node.js API banned in the Edge Runtime where middleware.ts runs).
 *
 * In development a fixed insecure fallback is used so the dev server starts
 * without requiring SESSION_SECRET to be set.
 * In production this throws immediately if SESSION_SECRET is missing or too short.
 */
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[session.ts] SESSION_SECRET env var is required in production.');
    }
    return 'dev-only-insecure-session-key-do-not-use-in-production-32ch';
  }
  if (process.env.NODE_ENV === 'production' && secret.length < 32) {
    throw new Error('[session.ts] SESSION_SECRET must be at least 32 characters.');
  }
  return secret;
}

export type SessionPayload = {
  userId: string;
  role?: string | null;
  email?: string | null;
  name?: string | null;
  organizationId?: string | null;
  orgId?: string | null;
  tenantId?: string | null;
  iat?: number; // issued-at (unix seconds)
};

// ── Encoding helpers ─────────────────────────────────────────────────────────

function toBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// ── Crypto helpers ────────────────────────────────────────────────────────────

async function importKey(secret: string): Promise<CryptoKey> {
  const keyBytes = new TextEncoder().encode(secret);
  return crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Creates a signed session token from a payload object.
 * Automatically stamps `iat` (issued-at) so tokens can be aged out if needed.
 */
export async function signSession(payload: SessionPayload): Promise<string> {
  const secret = getSessionSecret();
  const stamped: SessionPayload = { ...payload, iat: Math.floor(Date.now() / 1000) };
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(stamped)));

  const key = await importKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  const sigB64 = toBase64Url(sig);

  return `${payloadB64}.${sigB64}`;
}

/**
 * Verifies a signed session token.
 * Returns the payload if the signature is valid, null otherwise.
 *
 * Tokens without a "." are treated as unsigned legacy tokens and rejected.
 */
export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const dotIdx = token.lastIndexOf('.');
    if (dotIdx === -1) {
      // Legacy unsigned token — reject; user must re-login
      return null;
    }

    const payloadB64 = token.slice(0, dotIdx);
    const sigB64 = token.slice(dotIdx + 1);

    const secret = getSessionSecret();
    const key = await importKey(secret);

    const expectedSig = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(payloadB64),
    );

    // Constant-time comparison via SubtleCrypto.verify
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(payloadB64));

    if (!valid) return null;

    const payloadBytes = fromBase64Url(payloadB64);
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Record<string, unknown>;

    if (!parsed || typeof parsed !== 'object' || typeof parsed.userId !== 'string') {
      return null;
    }

    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

/**
 * Synchronous decode of an UNSIGNED legacy base64 token.
 * Used ONLY as a migration path — returns null for signed tokens.
 * @deprecated Remove after all active sessions have been refreshed.
 */
export function decodeLegacySession(token: string): SessionPayload | null {
  try {
    if (token.includes('.')) return null; // Already a signed token — skip
    const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
    const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const json = atob(normalized + padding);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    if (!parsed || typeof parsed.userId !== 'string') return null;
    return parsed as SessionPayload;
  } catch {
    return null;
  }
}
