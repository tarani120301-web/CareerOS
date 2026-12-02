export interface CallGeminiOptions<T> {
  moduleKey: string;
  promptInput: unknown;
  bypassCache?: boolean;
  fetcher: () => Promise<T & { _aiFallback?: boolean; _aiNotice?: string }>;
  fallback: () => T;
}

export interface CallGeminiResult<T> {
  data: T;
  fromCache: boolean;
  isSampleFallback: boolean;
  notice?: string;
}

const CACHE_PREFIX = 'careeros_ai_cache_';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const MAX_CACHE_ENTRIES = 45;
const inFlightRequests = new Map<string, Promise<unknown>>();

export function hashPrompt(input: unknown): string {
  const str = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function readCachedEntry<T>(storageKey: string): T | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: T };
    if (!parsed || typeof parsed.ts !== 'number' || parsed.data === undefined) {
      localStorage.removeItem(storageKey);
      return null;
    }
    if (Date.now() - parsed.ts > CACHE_TTL_MS) {
      localStorage.removeItem(storageKey);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCachedEntry<T>(storageKey: string, data: T): void {
  try {
    const keys: Array<{ key: string; ts: number }> = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        try {
          const item = JSON.parse(localStorage.getItem(k) || '{}') as { ts?: number };
          keys.push({ key: k, ts: item.ts || 0 });
        } catch {
          keys.push({ key: k, ts: 0 });
        }
      }
    }
    if (keys.length >= MAX_CACHE_ENTRIES) {
      keys.sort((a, b) => a.ts - b.ts);
      const toRemove = keys.slice(0, keys.length - MAX_CACHE_ENTRIES + 1);
      toRemove.forEach((item) => localStorage.removeItem(item.key));
    }
    localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // ignore storage quota errors
  }
}

function stripFallbackMeta<T extends Record<string, unknown>>(obj: T): T {
  const copy = { ...obj };
  delete copy._aiFallback;
  delete copy._aiNotice;
  return copy;
}

export function formatFriendlyError(error: unknown, fallbackMessage: string): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    trimmed.includes('"error"') ||
    trimmed.includes('RESOURCE_EXHAUSTED') ||
    trimmed.includes('Quota exceeded') ||
    trimmed.includes('429')
  ) {
    return fallbackMessage;
  }
  return trimmed.slice(0, 220);
}

function isQuotaOrBusyError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  return /429|503|RESOURCE_EXHAUSTED|quota|rate limit|busy|network|failed to fetch|overloaded/i.test(
    raw
  );
}

/**
 * Central client-side Gemini call helper:
 * 1) Checks localStorage cache keyed by a deterministic hash of { moduleKey, promptInput }.
 * 2) Deduplicates simultaneous identical in-flight calls.
 * 3) Respects server retry/fallback flags (_aiFallback) and falls back cleanly on 429/busy errors
 *    using pre-written module demo data without ever exposing raw JSON errors.
 */
export async function callGemini<T extends Record<string, unknown>>(
  opts: CallGeminiOptions<T>
): Promise<CallGeminiResult<T>> {
  const promptHash = hashPrompt({ moduleKey: opts.moduleKey, promptInput: opts.promptInput });
  const cacheKey = `${CACHE_PREFIX}${opts.moduleKey}_${promptHash}`;

  if (!opts.bypassCache) {
    const cached = readCachedEntry<T>(cacheKey);
    if (cached) {
      return {
        data: cached,
        fromCache: true,
        isSampleFallback: false,
      };
    }
  }

  const runFetch = async (): Promise<CallGeminiResult<T>> => {
    try {
      const rawRes = await opts.fetcher();
      const isFallback = Boolean(rawRes && rawRes._aiFallback);
      const notice = rawRes?._aiNotice;
      const cleanData = stripFallbackMeta(rawRes);

      if (isFallback) {
        return {
          data: cleanData,
          fromCache: false,
          isSampleFallback: true,
          notice: notice || 'AI is busy, showing sample results',
        };
      }

      writeCachedEntry(cacheKey, cleanData);
      return {
        data: cleanData,
        fromCache: false,
        isSampleFallback: false,
      };
    } catch (err) {
      if (isQuotaOrBusyError(err) || (err instanceof Error && err.message.trim().startsWith('{'))) {
        return {
          data: opts.fallback(),
          fromCache: false,
          isSampleFallback: true,
          notice: 'AI is busy, showing sample results',
        };
      }
      throw new Error(formatFriendlyError(err, 'AI is temporarily unavailable. Please try again.'));
    }
  };

  const existing = inFlightRequests.get(cacheKey);
  if (existing && !opts.bypassCache) {
    return existing as Promise<CallGeminiResult<T>>;
  }

  const promise = runFetch().finally(() => {
    inFlightRequests.delete(cacheKey);
  });
  inFlightRequests.set(cacheKey, promise);
  return promise;
}
