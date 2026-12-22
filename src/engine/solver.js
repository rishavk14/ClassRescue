/**
 * Modular, Deterministic JavaScript Timetable Solver
 *
 * Guarantees:
 * - Zero AI / Gemini dependency for solving or clash checking.
 * - Never mutates `currentTimetable` or `originalTimetable`.
 * - Operates on the latest updated timetable and preserves prior valid changes.
 * - Strictly enforces explicit TEACHER_AVAILABILITY & ROOM_AVAILABILITY.
 * - Ensures laboratory sessions only use laboratory rooms.
 * - Supports same-slot teacher/room replacement AND rescheduling to another period
 *   when required for either room OR teacher disruptions.
 * - Independently validates the complete proposed timetable before allowing apply.
 * - Always returns a clear explanation reason or an explicit no-solution result.
 */

import {
  intervalsOverlap,
  entryViolatesConstraint,
  isLaboratoryRoom,
  isTeacherAvailableForSlot,
  isRoomAvailableForSlot,
  validateTimetable,
} from './validator.js';

export function isTeacherBlocked(teacherId, start, end, constraints) {
  return constraints.some(
    (c) =>
      c.resourceType === 'teacher' &&
      c.resourceId === teacherId &&
      intervalsOverlap(start, end, c.start, c.end)
  );
}

export function isRoomBlocked(roomId, start, end, constraints) {
  return constraints.some(
    (c) =>
      c.resourceType === 'room' &&
      c.resourceId === roomId &&
      intervalsOverlap(start, end, c.start, c.end)
  );
}

function getTeacherDailyLoad(teacherId, timetable) {
  return timetable.filter((e) => !e.unresolvable && e.teacherId === teacherId).length;
}

function hasBackToBackClass(teacherId, slotIndex, timetable, timeSlots) {
  const adjacentSlotIds = new Set();
  if (slotIndex > 0) adjacentSlotIds.add(timeSlots[slotIndex - 1].id);
  if (slotIndex < timeSlots.length - 1) adjacentSlotIds.add(timeSlots[slotIndex + 1].id);
  return timetable.some(
    (e) => !e.unresolvable && e.teacherId === teacherId && adjacentSlotIds.has(e.slotId)
  );
}

/**
 * Step 1: Identify all active scheduled classes affected by a disruption constraint.
 * Laboratory sessions are prioritized first because they have stricter room constraints.
 */
export function findAffectedClasses(timetable, constraint) {
  return timetable
    .filter((entry) => !entry.unresolvable && entryViolatesConstraint(entry, constraint))
    .sort((a, b) => {
      if (a.isLab !== b.isLab) return a.isLab ? -1 : 1;
      const timeCmp = a.start.localeCompare(b.start);
      if (timeCmp !== 0) return timeCmp;
      return a.classId.localeCompare(b.classId);
    });
}

/**
 * Step 2a: Generate ranked valid replacement teachers for a given entry and target slot.
 */
export function findReplacementTeachers(
  entry,
  targetSlot,
  workingTimetable,
  allConstraints,
  context,
  { allowOriginalTeacher = false } = {}
) {
  const { teachers, timeSlots, teacherAvailability = [], originalTimetable = [] } = context;
  const slotIndex = timeSlots.findIndex((s) => s.id === targetSlot.id);
  const candidates = [];
  const rejections = [];

  for (const teacher of teachers) {
    if (!allowOriginalTeacher && teacher.id === entry.teacherId) continue;
    if (!teacher.subjects.includes(entry.subjectId)) continue;

    const explicitlyFree = isTeacherAvailableForSlot(
      teacher.id,
      targetSlot.id,
      targetSlot.start,
      targetSlot.end,
      { teacherAvailability, originalTimetable, entryId: entry.id }
    );
    if (!explicitlyFree) {
      rejections.push(`${teacher.name} (not listed free at ${targetSlot.start}–${targetSlot.end})`);
      continue;
    }

    if (isTeacherBlocked(teacher.id, targetSlot.start, targetSlot.end, allConstraints)) {
      rejections.push(`${teacher.name} (unavailable due to disruption constraint)`);
      continue;
    }

    const busyEntry = workingTimetable.find(
      (e) =>
        !e.unresolvable &&
        e.id !== entry.id &&
        e.teacherId === teacher.id &&
        intervalsOverlap(e.start, e.end, targetSlot.start, targetSlot.end)
    );
    if (busyEntry) {
      rejections.push(`${teacher.name} (teaching ${busyEntry.classId} ${busyEntry.subjectId})`);
      continue;
    }

    const load = getTeacherDailyLoad(teacher.id, workingTimetable);
    if (teacher.id !== entry.teacherId && load >= teacher.maxDailyClasses) {
      rejections.push(`${teacher.name} (at daily cap of ${teacher.maxDailyClasses} classes)`);
      continue;
    }

    const backToBack = hasBackToBackClass(teacher.id, slotIndex, workingTimetable, timeSlots);
    candidates.push({ teacher, load, backToBack });
  }

  candidates.sort((a, b) => {
    if (a.load !== b.load) return a.load - b.load;
    if (a.backToBack !== b.backToBack) return a.backToBack ? 1 : -1;
    return a.teacher.id.localeCompare(b.teacher.id);
  });

  return { best: candidates[0] || null, candidates, rejections };
}

/**
 * Step 2b: Generate ranked valid replacement rooms/laboratories for a given entry and slot.
 */
export function findReplacementRooms(
  entry,
  targetSlot,
  excludeRoomId,
  workingTimetable,
  allConstraints,
  context
) {
  const { rooms, subjects, classes, roomAvailability = [], originalTimetable = [] } = context;
  const subject = subjects.find((s) => s.id === entry.subjectId);
  const studentClass = classes.find((c) => c.id === entry.classId);
  const requiresLab = Boolean(subject?.isLab || entry.isLab);
  const requiredSoftware = subject?.requiredSoftware || [];

  const candidates = [];
  const rejections = [];

  for (const room of rooms) {
    if (excludeRoomId && room.id === excludeRoomId) continue;
    if (requiresLab && !isLaboratoryRoom(room)) continue;

    if (requiresLab && requiredSoftware.length > 0) {
      const missing = requiredSoftware.filter((sw) => !room.software.includes(sw));
      if (missing.length > 0) {
        rejections.push(`${room.name} (missing ${missing.join(', ')})`);
        continue;
      }
    }

    if (studentClass && room.capacity < studentClass.size) {
      rejections.push(`${room.name} (capacity ${room.capacity} < ${studentClass.size} students)`);
      continue;
    }

    const explicitlyFree = isRoomAvailableForSlot(
      room.id,
      targetSlot.id,
      targetSlot.start,
      targetSlot.end,
      { roomAvailability, originalTimetable, entryId: entry.id }
    );
    if (!explicitlyFree) {
      rejections.push(`${room.name} (not listed free at ${targetSlot.start}–${targetSlot.end})`);
      continue;
    }

    if (isRoomBlocked(room.id, targetSlot.start, targetSlot.end, allConstraints)) {
      rejections.push(`${room.name} (offline/unavailable)`);
      continue;
    }

    const busyEntry = workingTimetable.find(
      (e) =>
        !e.unresolvable &&
        e.id !== entry.id &&
        e.roomId === room.id &&
        intervalsOverlap(e.start, e.end, targetSlot.start, targetSlot.end)
    );
    if (busyEntry) {
      rejections.push(`${room.name} (occupied by ${busyEntry.classId} ${busyEntry.subjectId})`);
      continue;
    }

    const typeScore = requiresLab
      ? isLaboratoryRoom(room)
        ? 0
        : 2
      : room.type === 'classroom'
        ? 0
        : 1;

    const capacityWaste = studentClass ? room.capacity - studentClass.size : 0;
    candidates.push({ room, typeScore, capacityWaste });
  }

  candidates.sort((a, b) => {
    if (a.typeScore !== b.typeScore) return a.typeScore - b.typeScore;
    if (a.capacityWaste !== b.capacityWaste) return a.capacityWaste - b.capacityWaste;
    return a.room.id.localeCompare(b.room.id);
  });

  return { best: candidates[0] || null, candidates, rejections };
}

/**
 * Step 8a: Find an alternate period + compatible room when a room/lab disruption
 * cannot be resolved inside the original period.
 */
export function findAlternateSlotForRoom(entry, workingTimetable, allConstraints, context) {
  const { teachers, timeSlots, teacherAvailability = [], originalTimetable = [] } = context;
  const teacher = teachers.find((t) => t.id === entry.teacherId);
  const slotRejections = [];

  for (const slot of timeSlots) {
    if (slot.id === entry.slotId) continue;

    const classBusy = workingTimetable.find(
      (e) =>
        !e.unresolvable &&
        e.id !== entry.id &&
        e.classId === entry.classId &&
        intervalsOverlap(e.start, e.end, slot.start, slot.end)
    );
    if (classBusy) {
      slotRejections.push(`${slot.short} (${entry.classId} has ${classBusy.subjectId})`);
      continue;
    }

    const teacherFree =
      teacher &&
      isTeacherAvailableForSlot(teacher.id, slot.id, slot.start, slot.end, {
        teacherAvailability,
        originalTimetable,
        entryId: entry.id,
      });
    if (!teacherFree) {
      slotRejections.push(`${slot.short} (${teacher?.name || entry.teacherId} not listed free)`);
      continue;
    }

    if (isTeacherBlocked(teacher.id, slot.start, slot.end, allConstraints)) {
      slotRejections.push(`${slot.short} (${teacher.name} blocked by disruption)`);
      continue;
    }

    const teacherBusy = workingTimetable.find(
      (e) =>
        !e.unresolvable &&
        e.id !== entry.id &&
        e.teacherId === teacher.id &&
        intervalsOverlap(e.start, e.end, slot.start, slot.end)
    );
    if (teacherBusy) {
      slotRejections.push(
        `${slot.short} (${teacher.name} teaching ${teacherBusy.classId} ${teacherBusy.subjectId})`
      );
      continue;
    }

    const { best, rejections } = findReplacementRooms(
      entry,
      slot,
      null,
      workingTimetable,
      allConstraints,
      context
    );
    if (best) {
      return { slot, room: best.room, slotRejections };
    }
    slotRejections.push(`${slot.short} (${rejections.join('; ') || 'no compatible room'})`);
  }

  return { slot: null, room: null, slotRejections };
}

/**
 * Step 8b: Find an alternate period + eligible teacher + compatible room when a teacher
 * disruption cannot be resolved inside the original period.
 */
export function findAlternateSlotForTeacher(entry, workingTimetable, allConstraints, context) {
  const { timeSlots } = context;
  const slotRejections = [];

  for (const slot of timeSlots) {
    if (slot.id === entry.slotId) continue;

    const classBusy = workingTimetable.find(
      (e) =>
        !e.unresolvable &&
        e.id !== entry.id &&
        e.classId === entry.classId &&
        intervalsOverlap(e.start, e.end, slot.start, slot.end)
    );
    if (classBusy) {
      slotRejections.push(`${slot.short} (${entry.classId} has ${classBusy.subjectId})`);
      continue;
    }

    const tRes = findReplacementTeachers(entry, slot, workingTimetable, allConstraints, context, {
      allowOriginalTeacher: true,
    });
    if (!tRes.best) {
      slotRejections.push(
        `${slot.short} (${tRes.rejections.join('; ') || 'no qualified teacher free'})`
      );
      continue;
    }

    const rRes = findReplacementRooms(entry, slot, null, workingTimetable, allConstraints, context);
    if (!rRes.best) {
      slotRejections.push(
        `${slot.short} (${rRes.rejections.join('; ') || 'no compatible room free'})`
      );
      continue;
    }

    return {
      slot,
      teacher: tRes.best.teacher,
      load: tRes.best.load,
      room: rRes.best.room,
      slotRejections,
    };
  }

  return { slot: null, teacher: null, room: null, slotRejections };
}

/**
 * Main deterministic solver entry point.
 * Produces a new proposed timetable without modifying `currentTimetable` or `originalTimetable`.
 */
export function solveDisruption({
  currentTimetable,
  existingConstraints = [],
  newConstraint,
  previouslyModifiedIds = new Set(),
  context,
}) {
  const {
    teachers,
    rooms,
    subjects,
    classes,
    timeSlots,
    teacherAvailability = [],
    roomAvailability = [],
    originalTimetable = [],
  } = context;
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  const allConstraints = [...existingConstraints, newConstraint];
  const workingTimetable = currentTimetable.map((entry) => ({ ...entry }));
  const affectedEntries = findAffectedClasses(workingTimetable, newConstraint);

  const affectedIdSet = new Set(affectedEntries.map((e) => e.id));
  const preservedChanges = currentTimetable
    .filter((e) => previouslyModifiedIds.has(e.id) && !affectedIdSet.has(e.id) && !e.unresolvable)
    .map((e) => ({
      entryId: e.id,
      classId: e.classId,
      subjectId: e.subjectId,
      start: e.start,
      end: e.end,
      teacherName: teacherMap.get(e.teacherId)?.name || e.teacherId,
      roomName: roomMap.get(e.roomId)?.name || e.roomId,
    }));

  const changes = [];
  const resolved = [];
  const unresolvable = [];

  for (const entry of affectedEntries) {
    const original = { ...entry };
    const isRepair = previouslyModifiedIds.has(entry.id);
    const targetIdx = workingTimetable.findIndex((e) => e.id === entry.id);
    const currentSlot = timeSlots.find((s) => s.id === entry.slotId) || {
      id: entry.slotId,
      start: entry.start,
      end: entry.end,
      short: `${entry.start}–${entry.end}`,
    };

    if (newConstraint.resourceType === 'teacher') {
      const origTeacher = teacherMap.get(original.teacherId);
      const origRoom = roomMap.get(original.roomId);

      // Step A: Same-slot replacement teacher
      const sameSlot = findReplacementTeachers(
        entry,
        currentSlot,
        workingTimetable,
        allConstraints,
        context
      );

      if (sameSlot.best) {
        const updated = {
          ...entry,
          teacherId: sameSlot.best.teacher.id,
          unresolvable: false,
          unresolvableReason: null,
        };
        workingTimetable[targetIdx] = updated;

        const altCount = sameSlot.candidates.length - 1;
        const reasonParts = [
          `${origTeacher?.name || original.teacherId} is unavailable (${newConstraint.start}–${newConstraint.end}).`,
          `${sameSlot.best.teacher.name} is qualified for ${entry.subjectId}, explicitly free at ${entry.start}–${entry.end}, and had the lowest active load (${sameSlot.best.load} class${sameSlot.best.load === 1 ? '' : 'es'} today).`,
        ];
        if (isRepair) {
          reasonParts.unshift('Repaired an earlier reassignment after the new disruption.');
        }
        if (altCount > 0) {
          reasonParts.push(
            `${altCount} other eligible faculty member${altCount === 1 ? ' was' : 's were'} also available.`
          );
        }

        const record = {
          entryId: entry.id,
          changeType: 'teacher_swap',
          isRepair,
          original,
          proposed: updated,
          originalTeacherName: origTeacher?.name || original.teacherId,
          proposedTeacherName: sameSlot.best.teacher.name,
          originalRoomName: origRoom?.name || original.roomId,
          proposedRoomName: origRoom?.name || updated.roomId,
          reason: reasonParts.join(' '),
          rejectedOptions: sameSlot.rejections,
        };
        changes.push(record);
        resolved.push(record);
        continue;
      }

      // Step B: Alternate-period rescheduling with available teacher + compatible room
      const alt = findAlternateSlotForTeacher(entry, workingTimetable, allConstraints, context);
      if (alt.slot && alt.teacher && alt.room) {
        const updated = {
          ...entry,
          slotId: alt.slot.id,
          start: alt.slot.start,
          end: alt.slot.end,
          teacherId: alt.teacher.id,
          roomId: alt.room.id,
          unresolvable: false,
          unresolvableReason: null,
        };
        workingTimetable[targetIdx] = updated;

        const reasonParts = [
          `${origTeacher?.name || original.teacherId} is unavailable (${newConstraint.start}–${newConstraint.end}).`,
          `No qualified replacement was explicitly free at ${original.start}–${original.end}${
            sameSlot.rejections.length > 0 ? ` (${sameSlot.rejections.join('; ')})` : ''
          }.`,
          `Rescheduled ${entry.classId} ${entry.subjectId} to ${alt.slot.start}–${alt.slot.end} with ${alt.teacher.name} in ${alt.room.name} — class, teacher, and ${alt.room.name} are all explicitly free with zero clashes.`,
        ];
        if (isRepair) {
          reasonParts.unshift('Repaired an earlier reassignment after the new disruption.');
        }

        const record = {
          entryId: entry.id,
          changeType: 'slot_and_teacher_swap',
          isRepair,
          original,
          proposed: updated,
          originalTeacherName: origTeacher?.name || original.teacherId,
          proposedTeacherName: alt.teacher.name,
          originalRoomName: origRoom?.name || original.roomId,
          proposedRoomName: alt.room.name,
          reason: reasonParts.join(' '),
          rejectedOptions: [...sameSlot.rejections, ...alt.slotRejections],
        };
        changes.push(record);
        resolved.push(record);
        continue;
      }

      // Step C: Truly no solution exists
      const qualifiedOthers = teachers.filter(
        (t) => t.id !== original.teacherId && t.subjects.includes(entry.subjectId)
      );
      const allRejections = [...sameSlot.rejections, ...alt.slotRejections];
      const failureReason =
        qualifiedOthers.length === 0
          ? `No other faculty member is qualified to teach ${entry.subjectId}, and ${origTeacher?.name || original.teacherId} has no other free slot with a compatible room. ClassRescue never assigns an unqualified or invented teacher.`
          : `No conflict-free qualified teacher and compatible room combination is available in the original or alternate slots (${allRejections.join('; ')}).`;

      workingTimetable[targetIdx] = {
        ...entry,
        unresolvable: true,
        unresolvableReason: failureReason,
      };

      const record = {
        entryId: entry.id,
        changeType: 'unresolvable',
        isRepair,
        original,
        proposed: null,
        originalTeacherName: origTeacher?.name || original.teacherId,
        proposedTeacherName: null,
        originalRoomName: origRoom?.name || original.roomId,
        proposedRoomName: null,
        reason: failureReason,
        rejectedOptions: allRejections,
      };
      changes.push(record);
      unresolvable.push(record);
    } else if (newConstraint.resourceType === 'room') {
      const origRoom = roomMap.get(original.roomId);
      const subject = subjects.find((s) => s.id === entry.subjectId);

      // Step A: Same-slot replacement room
      const sameSlot = findReplacementRooms(
        entry,
        currentSlot,
        original.roomId,
        workingTimetable,
        allConstraints,
        context
      );

      if (sameSlot.best) {
        const updated = {
          ...entry,
          roomId: sameSlot.best.room.id,
          unresolvable: false,
          unresolvableReason: null,
        };
        workingTimetable[targetIdx] = updated;

        const swText =
          subject?.isLab && subject.requiredSoftware?.length
            ? ` with required software (${subject.requiredSoftware.join(', ')})`
            : '';

        const reasonParts = [
          `${origRoom?.name || original.roomId} is unavailable (${newConstraint.start}–${newConstraint.end}).`,
          `${sameSlot.best.room.name} (${sameSlot.best.room.capacity} seats, ${sameSlot.best.room.type}) is explicitly free at ${entry.start}–${entry.end}${swText}.`,
        ];
        if (isRepair) {
          reasonParts.unshift('Repaired an earlier room assignment after the new disruption.');
        }

        const record = {
          entryId: entry.id,
          changeType: 'room_swap',
          isRepair,
          original,
          proposed: updated,
          originalTeacherName: teacherMap.get(original.teacherId)?.name || original.teacherId,
          proposedTeacherName: teacherMap.get(updated.teacherId)?.name || updated.teacherId,
          originalRoomName: origRoom?.name || original.roomId,
          proposedRoomName: sameSlot.best.room.name,
          reason: reasonParts.join(' '),
          rejectedOptions: sameSlot.rejections,
        };
        changes.push(record);
        resolved.push(record);
        continue;
      }

      // Step B: Alternate-period rescheduling with compatible room/lab
      const alt = findAlternateSlotForRoom(entry, workingTimetable, allConstraints, context);
      if (alt.slot && alt.room) {
        const updated = {
          ...entry,
          slotId: alt.slot.id,
          start: alt.slot.start,
          end: alt.slot.end,
          roomId: alt.room.id,
          unresolvable: false,
          unresolvableReason: null,
        };
        workingTimetable[targetIdx] = updated;

        const teacherName = teacherMap.get(original.teacherId)?.name || original.teacherId;
        const reasonParts = [
          `${origRoom?.name || original.roomId} is unavailable (${newConstraint.start}–${newConstraint.end}).`,
          `No compatible ${subject?.isLab ? 'laboratory' : 'classroom'} was explicitly free at ${original.start}–${original.end}${
            sameSlot.rejections.length > 0 ? ` (${sameSlot.rejections.join('; ')})` : ''
          }.`,
          `Rescheduled ${entry.classId} ${entry.subjectId} to ${alt.slot.start}–${alt.slot.end} in ${alt.room.name} with ${teacherName} — class, faculty, and ${alt.room.name} are all explicitly free with zero clashes.`,
        ];
        if (isRepair) {
          reasonParts.unshift('Repaired an earlier room assignment after the new disruption.');
        }

        const record = {
          entryId: entry.id,
          changeType: 'slot_and_room_swap',
          isRepair,
          original,
          proposed: updated,
          originalTeacherName: teacherName,
          proposedTeacherName: teacherName,
          originalRoomName: origRoom?.name || original.roomId,
          proposedRoomName: alt.room.name,
          reason: reasonParts.join(' '),
          rejectedOptions: [...sameSlot.rejections, ...alt.slotRejections],
        };
        changes.push(record);
        resolved.push(record);
        continue;
      }

      // Step C: Truly no solution exists
      const allRejections = [...sameSlot.rejections, ...alt.slotRejections];
      const failureReason = entry.isLab
        ? `No compatible laboratory is explicitly free in the original slot or any alternate slot${
            allRejections.length > 0 ? ` (${allRejections.join('; ')})` : ''
          }. ClassRescue never downgrades a laboratory session to a classroom or invents a resource.`
        : `No room with sufficient capacity is explicitly free in the original slot or any alternate slot${
            allRejections.length > 0 ? ` (${allRejections.join('; ')})` : ''
          }.`;

      workingTimetable[targetIdx] = {
        ...entry,
        unresolvable: true,
        unresolvableReason: failureReason,
      };

      const record = {
        entryId: entry.id,
        changeType: 'unresolvable',
        isRepair,
        original,
        proposed: null,
        originalTeacherName: teacherMap.get(original.teacherId)?.name || original.teacherId,
        proposedTeacherName: null,
        originalRoomName: origRoom?.name || original.roomId,
        proposedRoomName: null,
        reason: failureReason,
        rejectedOptions: allRejections,
      };
      changes.push(record);
      unresolvable.push(record);
    }
  }

  // Step 9: Independently validate the entire proposed timetable before allowing apply
  const validation = validateTimetable(workingTimetable, {
    teachers,
    rooms,
    subjects,
    classes,
    constraints: allConstraints,
    teacherAvailability,
    roomAvailability,
    originalTimetable,
  });

  const canApply = validation.valid;

  return {
    newConstraint,
    affectedCount: affectedEntries.length,
    resolvedCount: resolved.length,
    unsolvedCount: unresolvable.length,
    changes,
    resolved,
    unresolvable,
    preservedChanges,
    proposedTimetable: workingTimetable,
    validation,
    canApply,
    status:
      affectedEntries.length === 0
        ? 'no_impact'
        : !validation.valid
          ? 'invalid'
          : unresolvable.length === 0
            ? 'fully_resolved'
            : resolved.length > 0
              ? 'partially_resolved'
              : 'no_solution',
  };
}
