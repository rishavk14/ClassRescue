import { parseDisruptionFallback } from '../engine/fallbackParser.js';
import { DAY_INFO } from '../data/sampleData.js';

/**
 * Calls the secure server-side Vercel endpoint (/api/understand) powered by
 * the official Google Gen AI SDK (@google/genai).
 *
 * - Never sends or stores GEMINI_API_KEY in the browser.
 * - Never lets Gemini decide whether a replacement is clash-free.
 * - Surfaces structured error notices for invalid API keys, network errors,
 *   rate limits, or malformed AI responses, and falls back gracefully to the
 *   strict deterministic parser when /api/understand isn't configured locally.
 */
export async function analyzeDisruptionMessage(message, { teachers, rooms }) {
  let apiWarning = null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const response = await fetch('/api/understand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        message,
        dayInfo: {
          startTime: DAY_INFO.startTime,
          endTime: DAY_INFO.endTime,
        },
        teachers: teachers.map((t) => ({
          id: t.id,
          name: t.name,
          shortName: t.shortName,
          aliases: t.aliases,
        })),
        rooms: rooms.map((r) => ({
          id: r.id,
          name: r.name,
          type: r.type,
          aliases: r.aliases,
        })),
      }),
    });
    clearTimeout(timeoutId);

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();

      if (response.ok && data?.ok) {
        return {
          ...data,
          usedFallback: false,
          apiWarning: null,
        };
      }

      // Structured server error (invalid key, rate limit, bad AI JSON, etc.)
      if (data?.error && data?.code !== 'MISSING_API_KEY') {
        apiWarning = {
          code: data.code || 'API_ERROR',
          message: data.error,
        };
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') {
      apiWarning = {
        code: 'NETWORK_ERROR',
        message: 'Request to /api/understand timed out. Using local deterministic parser.',
      };
    }
    // Note: during plain `vite dev` without `vercel dev`, /api/understand isn't mounted
  }

  const fallback = parseDisruptionFallback(message, { teachers, rooms, dayInfo: DAY_INFO });

  // Build standardized understanding object matching /api/understand schema
  const matchedRoom = fallback.parsed?.resourceType === 'room'
    ? rooms.find((r) => r.id === fallback.parsed.resourceId)
    : null;

  const understanding = fallback.parsed
    ? {
        resourceName: fallback.parsed.resourceName,
        resourceType:
          fallback.parsed.resourceType === 'teacher'
            ? 'teacher'
            : matchedRoom?.type || 'classroom',
        disruptionType: fallback.parsed.disruptionType,
        unavailableFrom: fallback.parsed.start,
        unavailableUntil: fallback.parsed.end,
        clarificationRequired: false,
        clarificationQuestion: null,
      }
    : {
        resourceName: fallback.partial?.resourceName || null,
        resourceType: fallback.partial?.resourceType || null,
        disruptionType: fallback.partial?.disruptionType || null,
        unavailableFrom: fallback.partial?.start || null,
        unavailableUntil: fallback.partial?.end || null,
        clarificationRequired: true,
        clarificationQuestion: fallback.clarificationQuestion,
      };

  return {
    ...fallback,
    understanding,
    parsed: fallback.parsed
      ? {
          ...fallback.parsed,
          displayResourceType: understanding.resourceType,
        }
      : null,
    usedFallback: true,
    apiWarning,
  };
}
