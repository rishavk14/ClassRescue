/**
 * Barrel export for ClassRescue deterministic scheduling engine.
 */

export {
  toMinutes,
  intervalsOverlap,
  isWithinWindow,
  isLaboratoryRoom,
  isTeacherAvailableForSlot,
  isRoomAvailableForSlot,
  entryViolatesConstraint,
  validateTimetable,
} from './validator.js';

export {
  isTeacherBlocked,
  isRoomBlocked,
  findAffectedClasses,
  findReplacementTeachers,
  findReplacementRooms,
  findAlternateSlotForRoom,
  findAlternateSlotForTeacher,
  solveDisruption,
} from './solver.js';

export { parseDisruptionFallback } from './fallbackParser.js';
export {
  formatTimeRange,
  generateNoticesForDisruption,
  formatBulkNotices,
} from './noticeGenerator.js';
