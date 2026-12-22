/**
 * Barrel export for ClassRescue structured data modules.
 */

export { DAY_INFO, TIME_SLOTS, getSlotById, getSlotsInWindow } from './timeSlots.js';
export {
  STUDENT_CLASSES,
  SUBJECTS,
  getClassById,
  getSubjectById,
} from './classesAndSubjects.js';
export {
  RESOURCE_TYPES,
  TEACHERS,
  TEACHER_AVAILABILITY,
  ROOMS,
  ROOM_AVAILABILITY,
  getTeacherById,
  getRoomById,
  getTeacherFreeSlots,
  getRoomFreeSlots,
} from './resources.js';
export { INITIAL_TIMETABLE, SAMPLE_PROMPTS } from './timetable.js';
