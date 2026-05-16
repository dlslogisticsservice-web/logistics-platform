/**
 * Central input validation helpers.
 *
 * • parseBody(schema, req)  – parses + validates JSON body against a Zod schema.
 *   Returns { data } on success or throws a ZodValidationError.
 * • sanitizeString(s)       – strips leading/trailing whitespace and
 *   removes characters that have no business in plain-text fields
 *   (angle brackets, null bytes).  Does NOT HTML-encode – that is the
 *   renderer's job.
 * • assertOwnership(resourceTenantId, ctx) – throws if the resource belongs
 *   to a different tenant.  Prevents IDOR / cross-tenant data leaks.
 */

import { z, ZodSchema } from 'zod';
import { NextResponse } from 'next/server';
import type { AuthContext } from './withAuth';

// ── Custom error class ──────────────────────────────────────────────────────
export class ZodValidationError extends Error {
  readonly issues: z.ZodIssue[];
  constructor(error: z.ZodError) {
    super(error.issues.map((i) => i.message).join('; '));
    this.name = 'ZodValidationError';
    this.issues = error.issues;
  }
}

// ── Body parser ─────────────────────────────────────────────────────────────
export async function parseBody<T>(
  schema: ZodSchema<T>,
  req: Request
): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ZodValidationError(
      new z.ZodError([
        { code: 'custom', path: [], message: 'Request body must be valid JSON' },
      ])
    );
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw new ZodValidationError(result.error);
  return result.data;
}

// ── String sanitizer ────────────────────────────────────────────────────────
const DANGEROUS_CHARS = /[<>\u0000]/g;

export function sanitizeString(value: string): string {
  return value.trim().replace(DANGEROUS_CHARS, '');
}

// ── Ownership assertion ──────────────────────────────────────────────────────
/**
 * Throws a 403 NextResponse if the resource's tenantId / organizationId does
 * not match the authenticated request's context.
 *
 * @param resource - The DB record to check (must have tenantId and/or organizationId)
 * @param ctx      - The AuthContext from withAuth
 */
export function assertOwnership(
  resource: { tenantId?: string | null; organizationId?: string | null },
  ctx: AuthContext
): void {
  if (!ctx?.session?.user) {
    throw Object.assign(new Error('Unauthorized'), { _statusCode: 401 });
  }

  // Super admins bypass ownership check (they operate cross-tenant by design)
  if (ctx.session.user.role === 'SUPER_ADMIN') return;

  const tenantMatch =
    ctx.tenantId &&
    resource.tenantId &&
    resource.tenantId === ctx.tenantId;

  const orgMatch =
    ctx.organizationId &&
    resource.organizationId &&
    resource.organizationId === ctx.organizationId;

  if (!tenantMatch && !orgMatch) {
    // Do not reveal that the resource exists – return 404 semantics
    throw Object.assign(new Error('Resource not found'), { _statusCode: 404 });
  }
}

// ── Validation error response helper ────────────────────────────────────────
export function validationErrorResponse(err: ZodValidationError): NextResponse {
  return NextResponse.json(
    { success: false, message: err.message },
    { status: 400 }
  );
}

// ── Re-usable Zod field definitions ─────────────────────────────────────────
/** Non-empty, trimmed string, with dangerous chars stripped at .transform() */
export const safeString = (label: string) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .min(1, `${label} cannot be empty`)
    .max(500, `${label} is too long`)
    .transform(sanitizeString);

/** CUID / UUID-style id: alphanumeric + hyphens/underscores, 1-128 chars */
export const idField = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[\w-]+$/, 'Invalid id format');

/** E-mail validated by Zod's built-in e-mail check, then lowercased */
export const emailField = z.string().email('Invalid email address').toLowerCase();

/** Phone: digits, spaces, +, -, (, ), 7-20 chars */
export const phoneField = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{7,20}$/, 'Invalid phone number');

/** Latitude: -90 to 90 */
export const latField = z.number().min(-90).max(90);

/** Longitude: -180 to 180 */
export const lngField = z.number().min(-180).max(180);
