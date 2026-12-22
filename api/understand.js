/**
 * Vercel Serverless Function: POST /api/understand
 *
 * Uses the official Google Gen AI JavaScript SDK (@google/genai) to extract
 * structured disruption intent from plain-English messages.
 *
 * Security & Separation of Concerns:
 * - Reads GEMINI_API_KEY strictly from server-side process.env.
 * - Never exposes the API key to the browser.
 * - NEVER asks or allows Gemini to solve timetables or validate clashes.
 * - Strictly validates the returned JSON and verifies resources exist in catalog.
 */

import { GoogleGenAI, Type } from '@google/genai';

const VALID_RESOURCE_TYPES = new Set(['teacher', 'classroom', 'laboratory']);
const VALID_DISRUPTION_TYPES = new Set([
  'teacher_leave',
  'medical_leave',
  'official_duty',
  'teacher_unavailable',
  'equipment_outage',
  'room_unavailable',
]);

export function isValidHHMM(value) {
  if (typeof value !== 'string') return false;
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value.trim());
}

/**
 * OpenAPI-style schema passed to Gemini `config.responseSchema`.
 */
export const DISRUPTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    resourceName: {
      type: Type.STRING,
      nullable: true,
      description: 'Exact name of the teacher, classroom, or laboratory from the provided list, or null if ambiguous/missing.',
    },
    resourceType: {
      type: Type.STRING,
      nullable: true,
      enum: ['teacher', 'classroom', 'laboratory'],
      description: 'Type of the unavailable resource, or null if unknown.',
    },
    disruptionType: {
      type: Type.STRING,
      nullable: true,
      enum: [
        'teacher_leave',
        'medical_leave',
        'official_duty',
        'teacher_unavailable',
        'equipment_outage',
        'room_unavailable',
      ],
      description: 'Category of disruption, or null if unknown.',
    },
    unavailableFrom: {
      type: Type.STRING,
      nullable: true,
      description: 'Start time in 24-hour HH:MM format, or null if missing/ambiguous.',
    },
    unavailableUntil: {
      type: Type.STRING,
      nullable: true,
      description: 'End time in 24-hour HH:MM format, or null if missing/ambiguous.',
    },
    clarificationRequired: {
      type: Type.BOOLEAN,
      description: 'True if the message is missing a specific resource or time window, or mentions multiple resources ambiguously.',
    },
    clarificationQuestion: {
      type: Type.STRING,
      nullable: true,
      description: 'Short, helpful question asking the user for missing details when clarificationRequired is true; otherwise null.',
    },
  },
  required: [
    'resourceName',
    'resourceType',
    'disruptionType',
    'unavailableFrom',
    'unavailableUntil',
    'clarificationRequired',
    'clarificationQuestion',
  ],
};

function buildPrompt(message, teachers, rooms, dayInfo = {}) {
  const startTime = dayInfo.startTime || '10:00';
  const endTime = dayInfo.endTime || '13:00';

  const teacherList = teachers
    .map((t) => `- ${t.name} (aliases: ${(t.aliases || []).join(', ')})`)
    .join('\n');
  const roomList = rooms
    .map((r) => `- ${r.name} [${r.type}] (aliases: ${(r.aliases || []).join(', ')})`)
    .join('\n');

  return `You are ClassRescue's natural-language disruption parser for a college timetable (operating hours ${startTime} to ${endTime}).

Your ONLY job is to extract structured disruption fields from the user's message.
Do NOT suggest replacements, do NOT reschedule classes, and do NOT check timetable clashes.

KNOWN TEACHERS (use ONLY these exact names; NEVER invent a teacher):
${teacherList}

KNOWN ROOMS & LABORATORIES (use ONLY these exact names; NEVER invent a room):
${roomList}

STRICT RULES:
1. Never invent missing information.
2. Convert time expressions to 24-hour HH:MM (operating window ${startTime}–${endTime}):
   - "after 11" -> unavailableFrom: "11:00", unavailableUntil: "${endTime}"
   - "from 12" -> unavailableFrom: "12:00", unavailableUntil: "${endTime}"
   - "before 12" / "until 12" -> unavailableFrom: "${startTime}", unavailableUntil: "12:00"
   - "today" / "all day" -> unavailableFrom: "${startTime}", unavailableUntil: "${endTime}"
   - "12-1" / "12 to 1" -> unavailableFrom: "12:00", unavailableUntil: "13:00"
   - Bare hours 1–6 mean PM (13:00–18:00), 9–11 mean AM (09:00–11:00), 12 means 12:00.
3. If the message does NOT clearly identify one specific teacher/room/laboratory OR does NOT specify a time window, set clarificationRequired to true, leave missing fields null, and write a concise clarificationQuestion.
4. If the message is clear and unambiguous, set clarificationRequired to false and clarificationQuestion to null.

User message:
"${message}"`;
}

/**
 * Validates raw parsed JSON returned by Gemini against schema + catalog rules.
 */
export function validateAIResponse(rawData, { teachers = [], rooms = [] } = {}) {
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    return { ok: false, error: 'AI response was not a valid JSON object.' };
  }

  const requiredKeys = [
    'resourceName',
    'resourceType',
    'disruptionType',
    'unavailableFrom',
    'unavailableUntil',
    'clarificationRequired',
    'clarificationQuestion',
  ];

  for (const key of requiredKeys) {
    if (!(key in rawData)) {
      return { ok: false, error: `AI response missing required field "${key}".` };
    }
  }

  if (typeof rawData.clarificationRequired !== 'boolean') {
    return { ok: false, error: '"clarificationRequired" must be a boolean.' };
  }

  if (rawData.resourceType !== null && !VALID_RESOURCE_TYPES.has(rawData.resourceType)) {
    return { ok: false, error: `Invalid resourceType "${rawData.resourceType}".` };
  }

  if (rawData.disruptionType !== null && !VALID_DISRUPTION_TYPES.has(rawData.disruptionType)) {
    return { ok: false, error: `Invalid disruptionType "${rawData.disruptionType}".` };
  }

  // If clarification already requested, return normalized clarification payload
  if (rawData.clarificationRequired) {
    const missingFields = [];
    if (!rawData.resourceName || !rawData.resourceType) missingFields.push('resource');
    if (!rawData.unavailableFrom || !rawData.unavailableUntil) missingFields.push('time');
    return {
      ok: true,
      data: {
        resourceName: rawData.resourceName ?? null,
        resourceType: rawData.resourceType ?? null,
        disruptionType: rawData.disruptionType ?? null,
        unavailableFrom: rawData.unavailableFrom ?? null,
        unavailableUntil: rawData.unavailableUntil ?? null,
        clarificationRequired: true,
        clarificationQuestion:
          rawData.clarificationQuestion ||
          'Please clarify which specific teacher or room/lab is affected and for what time window.',
      },
      missingFields: missingFields.length > 0 ? missingFields : ['details'],
      matchedResource: null,
    };
  }

  // Verify resource exists in real catalog (prevent hallucinated resources)
  let matchedResource = null;
  let normalizedName = null;
  if (rawData.resourceType === 'teacher') {
    matchedResource = teachers.find(
      (t) =>
        t.name.toLowerCase() === String(rawData.resourceName || '').toLowerCase() ||
        t.shortName?.toLowerCase() === String(rawData.resourceName || '').toLowerCase()
    );
    normalizedName = matchedResource?.name || null;
  } else if (rawData.resourceType === 'classroom' || rawData.resourceType === 'laboratory') {
    matchedResource = rooms.find(
      (r) => r.name.toLowerCase() === String(rawData.resourceName || '').toLowerCase()
    );
    normalizedName = matchedResource?.name || null;
  }

  if (!matchedResource) {
    return {
      ok: true,
      data: {
        resourceName: null,
        resourceType: null,
        disruptionType: rawData.disruptionType ?? null,
        unavailableFrom: rawData.unavailableFrom ?? null,
        unavailableUntil: rawData.unavailableUntil ?? null,
        clarificationRequired: true,
        clarificationQuestion:
          'I could not match that resource to a listed teacher, classroom, or laboratory. Please specify an exact resource name (e.g., Prof. Patil or Lab 2).',
      },
      missingFields: ['resource'],
      matchedResource: null,
    };
  }

  // Validate time range strictly
  if (
    !isValidHHMM(rawData.unavailableFrom) ||
    !isValidHHMM(rawData.unavailableUntil) ||
    rawData.unavailableFrom >= rawData.unavailableUntil
  ) {
    return {
      ok: true,
      data: {
        resourceName: normalizedName,
        resourceType: rawData.resourceType,
        disruptionType: rawData.disruptionType ?? null,
        unavailableFrom: null,
        unavailableUntil: null,
        clarificationRequired: true,
        clarificationQuestion: `Please specify a valid time window when ${normalizedName} is unavailable (for example, "after 11", "from 12", or "today").`,
      },
      missingFields: ['time'],
      matchedResource: null,
    };
  }

  return {
    ok: true,
    data: {
      resourceName: normalizedName,
      resourceType: matchedResource.type || rawData.resourceType,
      disruptionType:
        rawData.disruptionType ||
        (rawData.resourceType === 'teacher' ? 'teacher_unavailable' : 'room_unavailable'),
      unavailableFrom: rawData.unavailableFrom,
      unavailableUntil: rawData.unavailableUntil,
      clarificationRequired: false,
      clarificationQuestion: null,
    },
    missingFields: [],
    matchedResource,
  };
}

function classifyGeminiError(err) {
  const status = err?.status || err?.code;
  const msg = String(err?.message || '');

  if (
    status === 401 ||
    status === 403 ||
    /API[_\s-]?KEY|PERMISSION_DENIED|UNAUTHENTICATED|invalid.*key/i.test(msg)
  ) {
    return {
      httpStatus: 401,
      code: 'INVALID_API_KEY',
      error: 'Gemini API key is invalid or unauthorized. Check GEMINI_API_KEY in server environment variables.',
    };
  }

  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) {
    return {
      httpStatus: 429,
      code: 'RATE_LIMITED',
      error: 'Gemini API rate limit or quota exceeded. Please try again shortly.',
    };
  }

  if (/fetch|network|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|timeout|abort/i.test(msg)) {
    return {
      httpStatus: 502,
      code: 'NETWORK_ERROR',
      error: 'Unable to reach Gemini API due to a network or timeout error.',
    };
  }

  return {
    httpStatus: 502,
    code: 'GEMINI_ERROR',
    error: 'Gemini API request failed while analyzing the disruption.',
  };
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      error: 'Method not allowed. Use POST.',
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return res.status(503).json({
      ok: false,
      configured: false,
      code: 'MISSING_API_KEY',
      error: 'GEMINI_API_KEY is not configured on the server.',
    });
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({
      ok: false,
      code: 'BAD_REQUEST',
      error: 'Request body must be valid JSON.',
    });
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const teachers = Array.isArray(body.teachers) ? body.teachers : [];
  const rooms = Array.isArray(body.rooms) ? body.rooms : [];
  const dayInfo = body.dayInfo && typeof body.dayInfo === 'object' ? body.dayInfo : {};

  if (!message) {
    return res.status(400).json({
      ok: false,
      code: 'BAD_REQUEST',
      error: 'A disruption message is required.',
    });
  }

  if (message.length > 500) {
    return res.status(400).json({
      ok: false,
      code: 'BAD_REQUEST',
      error: 'Disruption message is too long (maximum 500 characters).',
    });
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  let responseText = '';
  try {
    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    const prompt = buildPrompt(message, teachers, rooms, dayInfo);

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: DISRUPTION_RESPONSE_SCHEMA,
      },
    });

    responseText = response?.text || '';
  } catch (err) {
    const classified = classifyGeminiError(err);
    return res.status(classified.httpStatus).json({
      ok: false,
      configured: true,
      code: classified.code,
      error: classified.error,
    });
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(responseText);
  } catch {
    return res.status(502).json({
      ok: false,
      configured: true,
      code: 'INVALID_AI_RESPONSE',
      error: 'Gemini returned malformed JSON that could not be parsed.',
    });
  }

  const validated = validateAIResponse(parsedJson, { teachers, rooms });
  if (!validated.ok) {
    return res.status(502).json({
      ok: false,
      configured: true,
      code: 'INVALID_AI_RESPONSE',
      error: validated.error,
    });
  }

  const solverResourceType =
    validated.data.resourceType === 'teacher'
      ? 'teacher'
      : validated.data.resourceType
        ? 'room'
        : null;

  return res.status(200).json({
    ok: true,
    configured: true,
    parserSource: 'gemini',
    model,
    understanding: validated.data,
    needsClarification: validated.data.clarificationRequired,
    missingFields: validated.missingFields,
    clarificationQuestion: validated.data.clarificationQuestion,
    parsed: validated.data.clarificationRequired
      ? null
      : {
          resourceType: solverResourceType,
          displayResourceType: validated.data.resourceType,
          resourceId: validated.matchedResource.id,
          resourceName: validated.data.resourceName,
          start: validated.data.unavailableFrom,
          end: validated.data.unavailableUntil,
          disruptionType: validated.data.disruptionType,
          summary: `${validated.data.resourceName} unavailable from ${validated.data.unavailableFrom} to ${validated.data.unavailableUntil}`,
          originalMessage: message,
        },
  });
}
