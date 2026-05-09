import { logger } from '@/lib/logger';

export type SafeFetchResult<T> = {
  ok: boolean;
  status: number;
  data: T;
  error: string | null;
};

function normalizeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error || 'Unknown error');
}

export async function safeFetchJson<T>(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  fallback: T,
  context = 'safeFetchJson'
): Promise<SafeFetchResult<T>> {
  try {
    const response = await fetch(input, init);
    const parsed = (await response.json().catch(() => null)) as T | null;

    if (!response.ok) {
      const message = `HTTP ${response.status}`;
      logger.warn(`${context}: request failed`, {
        status: response.status,
      });

      return {
        ok: false,
        status: response.status,
        data: parsed ?? fallback,
        error: message,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: parsed ?? fallback,
      error: null,
    };
  } catch (error) {
    const message = normalizeError(error);
    logger.warn(`${context}: request crashed`, { error: message });

    return {
      ok: false,
      status: 0,
      data: fallback,
      error: message,
    };
  }
}
