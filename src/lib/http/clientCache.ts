type CacheEntry<T> = {
  data: T;
  expiresAt: number;
};

const clientCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

export async function fetchWithClientCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = 15_000
): Promise<T> {
  const now = Date.now();
  const cached = clientCache.get(key) as CacheEntry<T> | undefined;

  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const inflight = inflightRequests.get(key) as Promise<T> | undefined;
  if (inflight) {
    return inflight;
  }

  const request = (async () => {
    const data = await fetcher();
    clientCache.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
    return data;
  })().finally(() => {
    inflightRequests.delete(key);
  });

  inflightRequests.set(key, request);
  return request;
}

export function invalidateClientCache(keyPrefix?: string): void {
  if (!keyPrefix) {
    clientCache.clear();
    inflightRequests.clear();
    return;
  }

  for (const key of Array.from(clientCache.keys())) {
    if (key.startsWith(keyPrefix)) {
      clientCache.delete(key);
    }
  }

  for (const key of Array.from(inflightRequests.keys())) {
    if (key.startsWith(keyPrefix)) {
      inflightRequests.delete(key);
    }
  }
}
