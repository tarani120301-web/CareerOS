import { GoogleGenAI, ThinkingLevel } from '@google/genai';

// Single model constant — swap here to switch across every CareerOS module and agent.
export const GEMINI_MODEL = 'gemini-3.1-flash-lite';

const apiKey = process.env.GEMINI_API_KEY;

export const ai = new GoogleGenAI({
  apiKey: apiKey || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const FAST_THINKING = { thinkingLevel: ThinkingLevel.LOW };
export const BALANCED_THINKING = { thinkingLevel: ThinkingLevel.LOW };

const SHORT_RETRY_MAX_MS = 6000;
const SERVER_CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes
const serverCache = new Map<string, { ts: number; value: unknown }>();

export function ensureGeminiConfigured(): void {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.'
    );
  }
}

export function hashPromptKey(input: unknown): string {
  const str = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function isRateLimitOrBusyError(error: unknown): boolean {
  const status = (error as { status?: number })?.status;
  if (status === 429 || status === 503) return true;
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /429|503|RESOURCE_EXHAUSTED|quota|rate limit|overloaded|too many requests|GEMINI_API_KEY/i.test(
    msg
  );
}

function isHardDailyQuotaError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /PerDay|limit:\s*20|daily quota|free_tier_requests/i.test(msg);
}

export function extractRetryDelayMs(error: unknown): number | null {
  const errObj = error as {
    message?: string;
    details?: Array<{ retryDelay?: string }>;
  };

  if (Array.isArray(errObj?.details)) {
    for (const d of errObj.details) {
      if (typeof d?.retryDelay === 'string') {
        const parsed = parseDurationString(d.retryDelay);
        if (parsed !== null) return parsed;
      }
    }
  }

  const msg = errObj?.message || (error instanceof Error ? error.message : String(error ?? ''));
  try {
    const start = msg.indexOf('{');
    if (start !== -1) {
      const jsonObj = JSON.parse(msg.slice(start)) as {
        error?: { details?: Array<{ retryDelay?: string }> };
      };
      const details = jsonObj?.error?.details;
      if (Array.isArray(details)) {
        for (const d of details) {
          if (typeof d?.retryDelay === 'string') {
            const parsed = parseDurationString(d.retryDelay);
            if (parsed !== null) return parsed;
          }
        }
      }
    }
  } catch {
    // fallback to regex
  }

  const retryDelayMatch = msg.match(/"retryDelay"\s*:\s*"([0-9.]+)\s*(ms|s)"/i);
  if (retryDelayMatch) {
    return parseDurationString(`${retryDelayMatch[1]}${retryDelayMatch[2]}`);
  }
  const proseMatch = msg.match(/retry(?:ing)? in\s+([0-9.]+)\s*(ms|s)/i);
  if (proseMatch) {
    return parseDurationString(`${proseMatch[1]}${proseMatch[2]}`);
  }
  return null;
}

function parseDurationString(raw: string): number | null {
  const match = raw.trim().match(/^([0-9.]+)\s*(ms|s)$/i);
  if (!match) return null;
  const num = Number(match[1]);
  if (Number.isNaN(num) || num < 0) return null;
  return match[2].toLowerCase() === 'ms' ? Math.round(num) : Math.round(num * 1000);
}

export function sanitizeAiErrorMessage(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const trimmed = msg.trim();
  if (
    !trimmed ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    trimmed.includes('"error"') ||
    isRateLimitOrBusyError(error)
  ) {
    return 'AI is temporarily busy. Please try again shortly.';
  }
  return trimmed.slice(0, 200);
}

export async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (isRateLimitOrBusyError(error) && !isHardDailyQuotaError(error)) {
      const retryDelayMs = extractRetryDelayMs(error);
      const waitMs = retryDelayMs ?? 1200;
      if (waitMs > 0 && waitMs <= SHORT_RETRY_MAX_MS) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        return await fn();
      }
    }
    throw error;
  }
}

export interface ServerCallGeminiOptions<T extends Record<string, unknown>, R> {
  moduleKey: string;
  promptInput: unknown;
  bypassCache?: boolean;
  call: () => Promise<R>;
  parse: (res: R) => T;
  fallback: () => T;
}

/**
 * Central server-side Gemini call helper:
 * 1) Checks in-memory prompt-hash cache (unless bypassCache is true).
 * 2) Retries ONCE on 429 using the response's retryDelay when <= 6s.
 * 3) Falls back cleanly to pre-written demo data for that module with _aiFallback metadata
 *    so raw JSON quota errors never leak to the browser.
 */
export async function callGemini<T extends Record<string, unknown>, R>(
  opts: ServerCallGeminiOptions<T, R>
): Promise<T & { _aiFallback?: boolean; _aiNotice?: string }> {
  const key = `${opts.moduleKey}:${hashPromptKey(opts.promptInput)}`;

  if (!opts.bypassCache) {
    const cached = serverCache.get(key);
    if (cached && Date.now() - cached.ts <= SERVER_CACHE_TTL_MS) {
      return cached.value as T;
    }
  }

  if (!process.env.GEMINI_API_KEY) {
    return {
      ...opts.fallback(),
      _aiFallback: true,
      _aiNotice: 'AI is busy, showing sample results',
    };
  }

  const saveAndReturn = (value: T) => {
    if (serverCache.size >= 120) {
      const oldestKey = serverCache.keys().next().value;
      if (oldestKey) serverCache.delete(oldestKey);
    }
    serverCache.set(key, { ts: Date.now(), value });
    return value;
  };

  try {
    const raw = await opts.call();
    return saveAndReturn(opts.parse(raw));
  } catch (firstErr) {
    const status = (firstErr as { status?: number })?.status;
    const isBusy = isRateLimitOrBusyError(firstErr);

    if (isBusy && !isHardDailyQuotaError(firstErr)) {
      const retryDelayMs = extractRetryDelayMs(firstErr);
      const waitMs = retryDelayMs ?? 1200;
      if (waitMs > 0 && waitMs <= SHORT_RETRY_MAX_MS) {
        try {
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          const retryRaw = await opts.call();
          return saveAndReturn(opts.parse(retryRaw));
        } catch (retryErr) {
          console.warn(`[Gemini ${opts.moduleKey}] Retry exhausted (${status || 'busy'}):`, sanitizeAiErrorMessage(retryErr));
          return {
            ...opts.fallback(),
            _aiFallback: true,
            _aiNotice: 'AI is busy, showing sample results',
          };
        }
      }
    }

    console.warn(`[Gemini ${opts.moduleKey}] Using fallback (${status || 'error'}):`, sanitizeAiErrorMessage(firstErr));
    return {
      ...opts.fallback(),
      _aiFallback: true,
      _aiNotice: 'AI is busy, showing sample results',
    };
  }
}

export function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const mergeFallback = (parsed: unknown): T => {
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      fallback &&
      typeof fallback === 'object' &&
      !Array.isArray(fallback)
    ) {
      const merged: Record<string, unknown> = { ...(fallback as Record<string, unknown>) };
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (v !== undefined && v !== null) {
          merged[k] = v;
        }
      }
      return merged as T;
    }
    return (parsed as T) ?? fallback;
  };

  try {
    return mergeFallback(JSON.parse(cleaned));
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return mergeFallback(JSON.parse(cleaned.slice(start, end + 1)));
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}
