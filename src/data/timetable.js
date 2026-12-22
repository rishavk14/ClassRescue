/**
 * Original Master Timetable (scheduled assignments only).
 * Kept strictly separate from TEACHER_AVAILABILITY and ROOM_AVAILABILITY.
 *
 *   Time  | Class | Subject  | Teacher  | Room
 *   10–11 | SY-A  | DSA      | Patil    | Room 301
 *   11–12 | SY-A  | DBMS Lab | Kulkarni | Lab 2
 *   11–12 | SY-B  | DSA      | Patil    | Room 302
 *   12–1  | SY-B  | Maths    | Joshi    | Room 302
 */

export const INITIAL_TIMETABLE = Object.freeze([
  Object.freeze({
    id: 'C01',
    slotId: 'S1',
    start: '10:00',
    end: '11:00',
    classId: 'SY-A',
    subjectId: 'DSA',
    teacherId: 'T1',
    roomId: 'R301',
    isLab: false,
  }),
  Object.freeze({
    id: 'C02',
    slotId: 'S2',
    start: '11:00',
    end: '12:00',
    classId: 'SY-A',
    subjectId: 'DBMS Lab',
    teacherId: 'T4',
    roomId: 'LAB2',
    isLab: true,
  }),
  Object.freeze({
    id: 'C03',
    slotId: 'S2',
    start: '11:00',
    end: '12:00',
    classId: 'SY-B',
    subjectId: 'DSA',
    teacherId: 'T1',
    roomId: 'R302',
    isLab: false,
  }),
  Object.freeze({
    id: 'C04',
    slotId: 'S3',
    start: '12:00',
    end: '13:00',
    classId: 'SY-B',
    subjectId: 'Maths',
    teacherId: 'T2',
    roomId: 'R302',
    isLab: false,
  }),
]);

export const SAMPLE_PROMPTS = [
  {
    label: 'Patil sir leave after 11',
    text: 'Patil sir is on leave after 11',
    tag: 'Teacher Leave',
  },
  {
    label: 'Lab 2 PCs down today',
    text: 'Lab 2 PCs are down today',
    tag: 'Slot + Lab Shift',
  },
  {
    label: 'Joshi sir unavailable from 12',
    text: 'Joshi sir is unavailable from 12',
    tag: 'Chained Test',
  },
  {
    label: 'Room 302 unavailable today',
    text: 'Room 302 is unavailable today',
    tag: 'Room Shift',
  },
  {
    label: 'Ambiguous (missing time)',
    text: 'Patil sir is unavailable',
    tag: 'Clarification',
  },
];
