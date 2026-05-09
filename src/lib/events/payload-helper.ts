/**
 * payload-helper: Manages JSON serialization for PostgreSQL/SQLite cross-compatibility.
 * In SQLite mode payload columns are String, so we store serialized JSON text.
 */

/**
 * serializePayload: Always stores valid JSON text.
 */
export function serializePayload(data: any): string {
  if (typeof data === 'string') {
    return data;
  }

  try {
    return JSON.stringify(data ?? {});
  } catch {
    return JSON.stringify({ value: String(data) });
  }
}

/**
 * deserializePayload: Converts a stored value back into a typed object.
 */
export function deserializePayload<T = any>(payload: any): T {
  if (!payload) return {} as T;
  
  // If Prisma already returned an object (Native PostgreSQL Json)
  if (typeof payload === 'object') return payload as T;
  
  try {
    return JSON.parse(payload) as T;
  } catch (err) {
    // If it's not JSON, return as is (unlikely in this system)
    return payload as T;
  }
}
