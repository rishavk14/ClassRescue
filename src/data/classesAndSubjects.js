/**
 * Student classes/batches and subject definitions.
 * Lab subjects explicitly declare `requiresLab: true` and `requiredSoftware`.
 */

export const STUDENT_CLASSES = [
  { id: 'SY-A', name: 'SY-A', year: 'Second Year', division: 'Div A', size: 60 },
  { id: 'SY-B', name: 'SY-B', year: 'Second Year', division: 'Div B', size: 60 },
];

export const SUBJECTS = [
  {
    id: 'DSA',
    name: 'Data Structures & Algorithms',
    code: 'DSA',
    isLab: false,
    requiredRoomType: 'classroom',
    requiredSoftware: [],
  },
  {
    id: 'DBMS Lab',
    name: 'DBMS Practical Lab',
    code: 'DBMS-L',
    isLab: true,
    requiredRoomType: 'laboratory',
    requiredSoftware: ['SQL'],
  },
  {
    id: 'Maths',
    name: 'Engineering Mathematics',
    code: 'MATH',
    isLab: false,
    requiredRoomType: 'classroom',
    requiredSoftware: [],
  },
];

export function getClassById(id) {
  return STUDENT_CLASSES.find((cls) => cls.id === id) || null;
}

export function getSubjectById(id) {
  return SUBJECTS.find((subject) => subject.id === id) || null;
}
