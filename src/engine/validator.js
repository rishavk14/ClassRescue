/**
 * Deterministic Timetable Conflict Validator
 *
 * Runs completely independently of AI / Gemini.
 * Strictly separates explicit free-resource availability from scheduled assignments
 * and never assumes a resource is free outside its explicitly listed slots.
 */

export function toMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return NaN;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return NaN;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return NaN;
  return h * 60 + m;
}

export function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  const s1 = toMinutes(aStart);
  const e1 = toMinutes(aEnd);
  const s2 = toMinutes(bStart);
  const e2 = toMinutes(bEnd);
  if ([s1, e1, s2, e2].some(Number.isNaN)) return false;
  return s1 < e2 && s2 < e1;
}

export function isWithinWindow(innerStart, innerEnd, outerStart, outerEnd) {
  const s1 = toMinutes(innerStart);
  const e1 = toMinutes(innerEnd);
  const s2 = toMinutes(outerStart);
  const e2 = toMinutes(outerEnd);
  if ([s1, e1, s2, e2].some(Number.isNaN)) return false;
  return s1 >= s2 && e1 <= e2;
}

export function isLaboratoryRoom(room) {
  return room?.type === 'laboratory' || room?.type === 'lab';
}

/**
 * Checks whether a teacher is explicitly free in a slot (from TEACHER_AVAILABILITY)
 * OR is keeping an assignment they already held in the original timetable.
 */
export function isTeacherAvailableForSlot(
  teacherId,
  slotId,
  start,
  end,
  { teacherAvailability = [], originalTimetable = [], entryId = null } = {}
) {
  const freeRecord = teacherAvailability.find((a) => a.teacherId === teacherId);
  if (freeRecord) {
    if (slotId && Array.isArray(freeRecord.slotIds) && freeRecord.slotIds.includes(slotId)) {
      return true;
    }
    if (
      Array.isArray(freeRecord.windows) &&
      freeRecord.windows.some((w) => isWithinWindow(start, end, w.start, w.end))
    ) {
      return true;
    }
  }

  // Allow keeping the original scheduled assignment (do not treat an already-booked slot as invalid)
  return originalTimetable.some(
    (orig) =>
      orig.teacherId === teacherId &&
      (!entryId || orig.id === entryId) &&
      orig.slotId === slotId
  );
}

/**
 * Checks whether a room/laboratory is explicitly free in a slot (from ROOM_AVAILABILITY)
 * OR is keeping an assignment it already held in the original timetable.
 */
export function isRoomAvailableForSlot(
  roomId,
  slotId,
  start,
  end,
  { roomAvailability = [], originalTimetable = [], entryId = null } = {}
) {
  const freeRecord = roomAvailability.find((a) => a.roomId === roomId);
  if (freeRecord) {
    if (slotId && Array.isArray(freeRecord.slotIds) && freeRecord.slotIds.includes(slotId)) {
      return true;
    }
    if (
      Array.isArray(freeRecord.windows) &&
      freeRecord.windows.some((w) => isWithinWindow(start, end, w.start, w.end))
    ) {
      return true;
    }
  }

  return originalTimetable.some(
    (orig) =>
      orig.roomId === roomId &&
      (!entryId || orig.id === entryId) &&
      orig.slotId === slotId
  );
}

/**
 * Checks if a single disruption constraint affects a specific timetable entry.
 */
export function entryViolatesConstraint(entry, constraint) {
  if (!entry || !constraint) return false;
  if (!intervalsOverlap(entry.start, entry.end, constraint.start, constraint.end)) {
    return false;
  }
  if (constraint.resourceType === 'teacher') {
    return entry.teacherId === constraint.resourceId;
  }
  if (constraint.resourceType === 'room') {
    return entry.roomId === constraint.resourceId;
  }
  return false;
}

/**
 * Validates an entire timetable against all hard scheduling rules,
 * explicit resource availability, and active disruption constraints.
 */
export function validateTimetable(
  timetable,
  {
    teachers = [],
    rooms = [],
    subjects = [],
    classes = [],
    constraints = [],
    teacherAvailability = [],
    roomAvailability = [],
    originalTimetable = [],
  }
) {
  const violations = [];
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const classMap = new Map(classes.map((c) => [c.id, c]));

  const hasExplicitTeacherAvail = teacherAvailability.length > 0;
  const hasExplicitRoomAvail = roomAvailability.length > 0;
  const activeEntries = timetable.filter((e) => !e.unresolvable);

  // 1. Per-entry rules
  for (const entry of activeEntries) {
    const teacher = teacherMap.get(entry.teacherId);
    const room = roomMap.get(entry.roomId);
    const subject = subjectMap.get(entry.subjectId);
    const studentClass = classMap.get(entry.classId);

    if (!teacher) {
      violations.push({
        type: 'invalid_teacher',
        severity: 'critical',
        entryIds: [entry.id],
        message: `${entry.classId} (${entry.start}–${entry.end}) references unknown teacher "${entry.teacherId}".`,
      });
      continue;
    }

    if (!room) {
      violations.push({
        type: 'invalid_room',
        severity: 'critical',
        entryIds: [entry.id],
        message: `${entry.classId} (${entry.start}–${entry.end}) references unknown room "${entry.roomId}".`,
      });
      continue;
    }

    if (!subject) {
      violations.push({
        type: 'invalid_subject',
        severity: 'critical',
        entryIds: [entry.id],
        message: `${entry.classId} (${entry.start}–${entry.end}) references unknown subject "${entry.subjectId}".`,
      });
      continue;
    }

    if (!studentClass) {
      violations.push({
        type: 'invalid_class',
        severity: 'critical',
        entryIds: [entry.id],
        message: `Entry ${entry.id} references unknown class "${entry.classId}".`,
      });
      continue;
    }

    // Teacher qualification
    if (!teacher.subjects.includes(entry.subjectId)) {
      violations.push({
        type: 'unqualified_teacher',
        severity: 'critical',
        entryIds: [entry.id],
        message: `${teacher.name} is not qualified to teach ${entry.subjectId} (${entry.classId}, ${entry.start}–${entry.end}).`,
      });
    }

    // Explicit teacher availability (never assume free outside listed slots)
    if (hasExplicitTeacherAvail) {
      const ok = isTeacherAvailableForSlot(entry.teacherId, entry.slotId, entry.start, entry.end, {
        teacherAvailability,
        originalTimetable,
        entryId: entry.id,
      });
      if (!ok) {
        violations.push({
          type: 'teacher_not_available',
          severity: 'critical',
          entryIds: [entry.id],
          message: `${teacher.name} is not listed as available during ${entry.start}–${entry.end}.`,
        });
      }
    }

    // Explicit room/laboratory availability (never assume free outside listed slots)
    if (hasExplicitRoomAvail) {
      const ok = isRoomAvailableForSlot(entry.roomId, entry.slotId, entry.start, entry.end, {
        roomAvailability,
        originalTimetable,
        entryId: entry.id,
      });
      if (!ok) {
        violations.push({
          type: 'room_not_available',
          severity: 'critical',
          entryIds: [entry.id],
          message: `${room.name} is not listed as available during ${entry.start}–${entry.end}.`,
        });
      }
    }

    // Laboratory room type requirement
    if (subject.isLab && !isLaboratoryRoom(room)) {
      violations.push({
        type: 'lab_room_mismatch',
        severity: 'critical',
        entryIds: [entry.id],
        message: `${subject.id} requires a laboratory, but ${room.name} is a ${room.type}.`,
      });
    }

    // Laboratory software requirement
    if (subject.isLab && Array.isArray(subject.requiredSoftware)) {
      const missingSw = subject.requiredSoftware.filter((sw) => !room.software.includes(sw));
      if (missingSw.length > 0) {
        violations.push({
          type: 'missing_software',
          severity: 'critical',
          entryIds: [entry.id],
          message: `${room.name} lacks required software (${missingSw.join(', ')}) for ${subject.id}.`,
        });
      }
    }

    // Room capacity
    if (room.capacity < studentClass.size) {
      violations.push({
        type: 'room_capacity',
        severity: 'critical',
        entryIds: [entry.id],
        message: `${room.name} (capacity ${room.capacity}) cannot fit ${studentClass.name} (${studentClass.size} students).`,
      });
    }

    // Active disruption constraints
    for (const constraint of constraints) {
      if (entryViolatesConstraint(entry, constraint)) {
        violations.push({
          type: 'disruption_violation',
          severity: 'critical',
          entryIds: [entry.id],
          message: `${constraint.resourceName} is unavailable during ${constraint.start}–${constraint.end}, affecting ${entry.classId} ${entry.subjectId} (${entry.start}–${entry.end}).`,
        });
      }
    }
  }

  // 2. Pairwise clash checks (teacher, room, class)
  for (let i = 0; i < activeEntries.length; i += 1) {
    const a = activeEntries[i];
    for (let j = i + 1; j < activeEntries.length; j += 1) {
      const b = activeEntries[j];
      if (!intervalsOverlap(a.start, a.end, b.start, b.end)) continue;

      if (a.teacherId === b.teacherId) {
        const t = teacherMap.get(a.teacherId);
        violations.push({
          type: 'teacher_clash',
          severity: 'critical',
          entryIds: [a.id, b.id],
          message: `Teacher clash: ${t?.name || a.teacherId} is double-booked for ${a.classId} (${a.subjectId}) and ${b.classId} (${b.subjectId}) at ${a.start}–${a.end}.`,
        });
      }

      if (a.roomId === b.roomId) {
        const r = roomMap.get(a.roomId);
        violations.push({
          type: 'room_clash',
          severity: 'critical',
          entryIds: [a.id, b.id],
          message: `Room clash: ${r?.name || a.roomId} is double-booked for ${a.classId} (${a.subjectId}) and ${b.classId} (${b.subjectId}) at ${a.start}–${a.end}.`,
        });
      }

      if (a.classId === b.classId) {
        violations.push({
          type: 'class_clash',
          severity: 'critical',
          entryIds: [a.id, b.id],
          message: `Class clash: ${a.classId} has overlapping classes (${a.subjectId} and ${b.subjectId}) at ${a.start}–${a.end}.`,
        });
      }
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
