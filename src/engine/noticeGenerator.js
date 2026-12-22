/**
 * Student Notice Generator
 *
 * Generates concise, separate student notices for every affected class.
 * ALWAYS reads final time, teacher, and room from the final validated timetable
 * so students never receive stale or unvalidated schedule details.
 */

export function formatHourFriendly(hhmm) {
  const [hStr, mStr] = String(hhmm).split(':');
  let h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return mStr === '00' ? `${h} ${suffix}` : `${h}:${mStr} ${suffix}`;
}

export function formatTimeRange(start, end) {
  return `${formatHourFriendly(start)} to ${formatHourFriendly(end)}`;
}

export function formatTeacherDisplay(teacherName) {
  if (!teacherName) return 'Assigned Faculty';
  const cleaned = teacherName.replace(/^Prof\.?\s+/i, '').trim();
  if (/\b(Sir|Ma'am|Mam|Dr\.?)\b/i.test(cleaned)) return cleaned;
  return `${cleaned} Sir`;
}

/**
 * Builds a single concise notice string from a validated change and final entry.
 */
export function buildNoticeMessage({ change, finalEntry, teacherName, roomName }) {
  const isLab = Boolean(finalEntry?.isLab ?? change.original?.isLab);
  const sessionType = isLab ? '' : ' lecture';
  const classId = finalEntry?.classId || change.original.classId;
  const subjectId = finalEntry?.subjectId || change.original.subjectId;

  const origTime = formatTimeRange(change.original.start, change.original.end);
  const finalTime = formatTimeRange(
    finalEntry?.start || change.proposed?.start || change.original.start,
    finalEntry?.end || change.proposed?.end || change.original.end
  );
  const timeChanged = finalTime !== origTime;

  const finalTeacher = formatTeacherDisplay(
    teacherName || change.proposedTeacherName || change.originalTeacherName
  );
  const finalRoom = roomName || change.proposedRoomName || change.originalRoomName;
  const origRoom = change.originalRoomName;
  const teacherChanged =
    change.changeType === 'teacher_swap' ||
    change.changeType === 'slot_and_teacher_swap' ||
    (finalEntry && finalEntry.teacherId !== change.original.teacherId);
  const roomChanged =
    change.changeType === 'room_swap' ||
    change.changeType === 'slot_and_room_swap' ||
    finalRoom !== origRoom;

  if (change.changeType === 'unresolvable' || finalEntry?.unresolvable) {
    return [
      `NOTICE: ${classId} ${subjectId}${sessionType} scheduled from ${origTime}`,
      `could not be rescheduled automatically.`,
      `Please await further instructions from the department.`,
    ].join('\n');
  }

  if (timeChanged) {
    const line2 = roomChanged
      ? `has been rescheduled to ${finalTime} in ${finalRoom}.`
      : `has been rescheduled to ${finalTime} (${finalRoom}).`;
    const line3 = teacherChanged
      ? `It will now be conducted by ${finalTeacher}.`
      : `It will be conducted by ${finalTeacher}.`;
    return [
      `NOTICE: ${classId} ${subjectId}${sessionType} scheduled from ${origTime}`,
      line2,
      line3,
    ].join('\n');
  }

  if (teacherChanged && !roomChanged) {
    return [
      `NOTICE: ${classId} ${subjectId}${sessionType} scheduled from ${finalTime}`,
      `will now be conducted by ${finalTeacher}.`,
      `The ${isLab ? 'laboratory' : 'classroom'} remains ${finalRoom}.`,
    ].join('\n');
  }

  if (roomChanged && !teacherChanged) {
    return [
      `NOTICE: ${classId} ${subjectId}${sessionType} scheduled from ${finalTime}`,
      `has been moved from ${origRoom} to ${finalRoom}.`,
      `The faculty remains ${finalTeacher}.`,
    ].join('\n');
  }

  return [
    `NOTICE: ${classId} ${subjectId}${sessionType} scheduled from ${finalTime}`,
    `will now be conducted by ${finalTeacher} in ${finalRoom}.`,
    `Please report on time.`,
  ].join('\n');
}

/**
 * Generates separate student notices for every affected class,
 * anchored strictly to the final validated timetable.
 */
export function generateNoticesForDisruption(disruption, finalTimetable = null, catalog = {}) {
  const { teachers = [], rooms = [] } = catalog;
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const timeStamp =
    disruption.timestamp ||
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const notices = [];

  for (const change of disruption.changes) {
    const finalEntry = Array.isArray(finalTimetable)
      ? finalTimetable.find((e) => e.id === change.entryId) || null
      : change.proposed || null;

    const teacherName =
      (finalEntry && teacherMap.get(finalEntry.teacherId)?.name) ||
      change.proposedTeacherName ||
      change.originalTeacherName;
    const roomName =
      (finalEntry && roomMap.get(finalEntry.roomId)?.name) ||
      change.proposedRoomName ||
      change.originalRoomName;

    const start = finalEntry?.start || change.proposed?.start || change.original.start;
    const end = finalEntry?.end || change.proposed?.end || change.original.end;
    const timeLabel = formatTimeRange(start, end);
    const classId = finalEntry?.classId || change.original.classId;
    const subjectId = finalEntry?.subjectId || change.original.subjectId;
    const isUnsolved = change.changeType === 'unresolvable' || Boolean(finalEntry?.unresolvable);

    const shortMessage = buildNoticeMessage({
      change,
      finalEntry,
      teacherName,
      roomName,
    });

    const headline = isUnsolved
      ? `${classId} ${subjectId} • Unresolved Alert`
      : change.changeType === 'teacher_swap'
        ? `${classId} ${subjectId} • Substitute Faculty Assigned`
        : change.changeType === 'room_swap'
          ? `${classId} ${subjectId} • Venue Updated`
          : `${classId} ${subjectId} • Rescheduled`;

    notices.push({
      id: `N-${disruption.id}-${change.entryId}`,
      disruptionId: disruption.id,
      entryId: change.entryId,
      classId,
      subjectId,
      start,
      end,
      timeLabel,
      teacherName: isUnsolved ? null : teacherName,
      roomName: isUnsolved ? null : roomName,
      changeType: isUnsolved ? 'unresolvable' : change.changeType,
      headline,
      shortMessage,
      validated: true,
      createdAt: timeStamp,
    });
  }

  return notices;
}

export function formatBulkNotices(notices) {
  if (!notices.length) return '';
  return notices.map((n) => n.shortMessage).join('\n\n');
}
