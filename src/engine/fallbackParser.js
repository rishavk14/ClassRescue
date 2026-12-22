/**
 * Safe Deterministic Fallback Disruption Parser
 *
 * Used automatically when the server-side Gemini API endpoint is unavailable
 * (for example during local `vite dev` without `vercel dev`, or before
 * GEMINI_API_KEY is configured).
 *
 * Strict anti-hallucination guarantees:
 * - Never invents a missing teacher, room, or time window.
 * - Explicitly sets `needsClarification: true` when ambiguous or incomplete.
 */

const DEFAULT_DAY_START = '10:00';
const DEFAULT_DAY_END = '13:00';

function normalizeHourTo24(hourStr, minuteStr, ampm) {
  let h = Number(hourStr);
  const m = minuteStr ? Number(minuteStr) : 0;
  if (Number.isNaN(h) || Number.isNaN(m) || m < 0 || m > 59) return null;

  if (ampm) {
    const lower = ampm.toLowerCase();
    if (lower === 'pm' && h < 12) h += 12;
    if (lower === 'am' && h === 12) h = 0;
  } else {
    // College schedule spans 09:00–16:00; treat bare 1–6 as PM
    if (h >= 1 && h <= 6) h += 12;
  }

  if (h < 0 || h > 23) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function findMatchingTeachers(lowerText, teachers) {
  const matches = [];
  for (const teacher of teachers) {
    const allAliases = [teacher.name, teacher.shortName, ...(teacher.aliases || [])]
      .map((a) => a.toLowerCase())
      .sort((a, b) => b.length - a.length);

    const matched = allAliases.some((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      return regex.test(lowerText);
    });
    if (matched) matches.push(teacher);
  }
  return matches;
}

function findMatchingRooms(lowerText, rooms) {
  const matches = [];
  for (const room of rooms) {
    const allAliases = [room.name, room.id, ...(room.aliases || [])]
      .map((a) => a.toLowerCase())
      .sort((a, b) => b.length - a.length);

    const matched = allAliases.some((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      return regex.test(lowerText);
    });
    if (matched) matches.push(room);
  }
  return matches;
}

function extractTimeWindow(lowerText, dayStart = DEFAULT_DAY_START, dayEnd = DEFAULT_DAY_END) {
  // Range: "from 11 to 1", "between 11:00 and 13:00", "11-12", "11:00 – 13:00"
  const rangeMatch = lowerText.match(
    /(?:from|between)?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|and|-|–|till|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i
  );
  if (rangeMatch) {
    const start = normalizeHourTo24(rangeMatch[1], rangeMatch[2], rangeMatch[3]);
    const end = normalizeHourTo24(rangeMatch[4], rangeMatch[5], rangeMatch[6]);
    if (start && end && start < end) {
      return { start, end, confidence: 0.94, timePhrase: rangeMatch[0].trim() };
    }
  }

  // "after 11", "from 12", "starting 11:30", "onwards from 2pm"
  const afterMatch = lowerText.match(
    /(?:after|from|starting(?:\s+at)?|since)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i
  );
  if (afterMatch) {
    const start = normalizeHourTo24(afterMatch[1], afterMatch[2], afterMatch[3]);
    if (start && start < dayEnd) {
      return { start, end: dayEnd, confidence: 0.92, timePhrase: afterMatch[0].trim() };
    }
  }

  // "before 12", "until 11", "till 12:30"
  const beforeMatch = lowerText.match(
    /(?:before|until|till|up\s+to)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i
  );
  if (beforeMatch) {
    const end = normalizeHourTo24(beforeMatch[1], beforeMatch[2], beforeMatch[3]);
    if (end && end > dayStart) {
      return { start: dayStart, end, confidence: 0.92, timePhrase: beforeMatch[0].trim() };
    }
  }

  // "at 11" / "11 am slot"
  const singleMatch = lowerText.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (singleMatch) {
    const start = normalizeHourTo24(singleMatch[1], singleMatch[2], singleMatch[3]);
    if (start) {
      const [h, m] = start.split(':').map(Number);
      const maxH = Number(dayEnd.split(':')[0]);
      const endH = Math.min(h + 1, maxH);
      const end = `${String(endH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      if (start < end) {
        return { start, end, confidence: 0.85, timePhrase: singleMatch[0].trim() };
      }
    }
  }

  // Full day keywords
  if (/\b(today|all day|whole day|full day|entire day)\b/i.test(lowerText)) {
    return { start: dayStart, end: dayEnd, confidence: 0.95, timePhrase: 'full day' };
  }

  // Morning / Afternoon keywords
  if (/\b(this morning|morning|first half)\b/i.test(lowerText)) {
    return { start: dayStart, end: '12:00', confidence: 0.9, timePhrase: `morning (${dayStart}–12:00)` };
  }
  if (/\b(this afternoon|afternoon|second half|post lunch|after lunch)\b/i.test(lowerText)) {
    return { start: '12:00', end: dayEnd, confidence: 0.9, timePhrase: `late session (12:00–${dayEnd})` };
  }

  return null;
}

function inferDisruptionType(lowerText, resourceType) {
  if (resourceType === 'room') {
    if (/\b(pc|pcs|computer|system|network|internet|wifi|power|electricity|down|broken|fault|crash|maintenance|projector|ac)\b/i.test(lowerText)) {
      return 'equipment_outage';
    }
    return 'room_unavailable';
  }
  if (/\b(sick|medical|ill|hospital|unwell)\b/i.test(lowerText)) return 'medical_leave';
  if (/\b(meeting|seminar|workshop|exam|duty)\b/i.test(lowerText)) return 'official_duty';
  if (/\b(leave|absent|out of station)\b/i.test(lowerText)) return 'teacher_leave';
  return 'teacher_unavailable';
}

export function parseDisruptionFallback(message, { teachers, rooms, dayInfo } = {}) {
  const trimmed = (message || '').trim();
  const lower = trimmed.toLowerCase();
  const dayStart = dayInfo?.startTime || DEFAULT_DAY_START;
  const dayEnd = dayInfo?.endTime || DEFAULT_DAY_END;

  if (!trimmed) {
    return {
      ok: false,
      parserSource: 'deterministic_fallback',
      needsClarification: true,
      missingFields: ['resource', 'time'],
      clarificationQuestion: 'Please describe which teacher or room/lab is unavailable and for what time window.',
      parsed: null,
    };
  }

  const teacherMatches = findMatchingTeachers(lower, teachers);
  const roomMatches = findMatchingRooms(lower, rooms);
  const timeWindow = extractTimeWindow(lower, dayStart, dayEnd);

  const missingFields = [];
  let resourceType = null;
  let resource = null;

  // Ambiguity: mentions generic "a lab" / "a teacher" with no specific match
  if (teacherMatches.length === 0 && roomMatches.length === 0) {
    missingFields.push('resource');
  } else if (teacherMatches.length > 1 || roomMatches.length > 1 || (teacherMatches.length > 0 && roomMatches.length > 0)) {
    const names = [...teacherMatches.map((t) => t.name), ...roomMatches.map((r) => r.name)];
    return {
      ok: true,
      parserSource: 'deterministic_fallback',
      needsClarification: true,
      missingFields: ['specific_resource'],
      clarificationQuestion: `I found multiple resources (${names.join(', ')}). Please report one resource at a time so ClassRescue can apply each constraint cleanly.`,
      parsed: null,
    };
  } else if (teacherMatches.length === 1) {
    resourceType = 'teacher';
    resource = teacherMatches[0];
  } else {
    resourceType = 'room';
    resource = roomMatches[0];
  }

  if (!timeWindow) {
    missingFields.push('time');
  }

  if (missingFields.length > 0) {
    const parts = [];
    if (missingFields.includes('resource')) {
      parts.push('which exact teacher (e.g., Prof. Patil) or room/lab (e.g., Lab 2) is affected');
    }
    if (missingFields.includes('time')) {
      parts.push(
        resource
          ? `what time window ${resource.name} is unavailable (e.g., “after 11:00”, “12:00 to 13:00”, or “all day today”)`
          : 'the exact time window (e.g., “after 11:00” or “today”)'
      );
    }

    return {
      ok: true,
      parserSource: 'deterministic_fallback',
      needsClarification: true,
      missingFields,
      clarificationQuestion: `I need a bit more detail before solving — please specify ${parts.join(' and ')}.`,
      partial: {
        resourceType,
        resourceId: resource?.id || null,
        resourceName: resource?.name || null,
        start: timeWindow?.start || null,
        end: timeWindow?.end || null,
        disruptionType: resourceType ? inferDisruptionType(lower, resourceType) : null,
      },
      parsed: null,
    };
  }

  const disruptionType = inferDisruptionType(lower, resourceType);

  return {
    ok: true,
    parserSource: 'deterministic_fallback',
    needsClarification: false,
    missingFields: [],
    clarificationQuestion: null,
    parsed: {
      resourceType,
      resourceId: resource.id,
      resourceName: resource.name,
      start: timeWindow.start,
      end: timeWindow.end,
      disruptionType,
      summary: `${resource.name} unavailable from ${timeWindow.start} to ${timeWindow.end}`,
      originalMessage: trimmed,
      confidence: timeWindow.confidence,
    },
  };
}
