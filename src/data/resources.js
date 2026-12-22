/**
 * Teachers, Rooms, and EXPLICIT Free-Resource Availability.
 *
 * CRITICAL DESIGN PRINCIPLE:
 * - Teacher & room FREE availability is stored separately from scheduled assignments.
 * - A resource is NEVER assumed free outside its explicitly listed free slots.
 * - Room types strictly use `'classroom'` and `'laboratory'`.
 */

export const RESOURCE_TYPES = {
  CLASSROOM: 'classroom',
  LABORATORY: 'laboratory',
};

export const TEACHERS = [
  {
    id: 'T1',
    name: 'Prof. Patil',
    shortName: 'Patil',
    role: 'Faculty',
    department: 'Computer Science',
    email: 'patil@college.edu',
    aliases: ['patil', 'patil sir', 'prof patil', 'prof. patil', 'mr patil', 'mr. patil'],
    subjects: ['DSA'],
    maxDailyClasses: 3,
  },
  {
    id: 'T2',
    name: 'Prof. Joshi',
    shortName: 'Joshi',
    role: 'Faculty',
    department: 'Computer Science',
    email: 'joshi@college.edu',
    aliases: ['joshi', 'joshi sir', 'prof joshi', 'prof. joshi', 'mr joshi', 'mr. joshi'],
    subjects: ['Maths', 'DSA'],
    maxDailyClasses: 3,
  },
  {
    id: 'T3',
    name: 'Prof. Deshmukh',
    shortName: 'Deshmukh',
    role: 'Faculty',
    department: 'Computer Science',
    email: 'deshmukh@college.edu',
    aliases: ['deshmukh', 'deshmukh sir', 'prof deshmukh', 'prof. deshmukh'],
    subjects: ['DSA', 'Maths'],
    maxDailyClasses: 3,
  },
  {
    id: 'T4',
    name: 'Prof. Kulkarni',
    shortName: 'Kulkarni',
    role: 'Faculty',
    department: 'Computer Science',
    email: 'kulkarni@college.edu',
    aliases: ['kulkarni', 'kulkarni sir', 'kulkarni mam', 'kulkarni maam', "kulkarni ma'am", 'prof kulkarni', 'prof. kulkarni'],
    subjects: ['DBMS Lab', 'Maths', 'DSA'],
    maxDailyClasses: 3,
  },
];

/**
 * Explicit teacher free-time availability (separate from scheduled assignments).
 * Source problem statement:
 *   Joshi    : 10–12 (S1, S2)
 *   Deshmukh : 11–1  (S2, S3)
 *   Kulkarni : 12–1  (S3)
 *   Patil    : none listed as free
 */
export const TEACHER_AVAILABILITY = [
  { teacherId: 'T2', slotIds: ['S1', 'S2'], windows: [{ start: '10:00', end: '12:00' }] },
  { teacherId: 'T3', slotIds: ['S2', 'S3'], windows: [{ start: '11:00', end: '13:00' }] },
  { teacherId: 'T4', slotIds: ['S3'], windows: [{ start: '12:00', end: '13:00' }] },
];

export const ROOMS = [
  {
    id: 'R301',
    name: 'Room 301',
    type: RESOURCE_TYPES.CLASSROOM,
    floor: '3rd Floor',
    capacity: 60,
    aliases: ['room 301', 'r301', '301', 'classroom 301'],
    software: [],
    equipment: 'Projector, Whiteboard',
  },
  {
    id: 'R302',
    name: 'Room 302',
    type: RESOURCE_TYPES.CLASSROOM,
    floor: '3rd Floor',
    capacity: 60,
    aliases: ['room 302', 'r302', '302', 'classroom 302'],
    software: [],
    equipment: 'Projector, Whiteboard',
  },
  {
    id: 'R303',
    name: 'Room 303',
    type: RESOURCE_TYPES.CLASSROOM,
    floor: '3rd Floor',
    capacity: 60,
    aliases: ['room 303', 'r303', '303', 'classroom 303'],
    software: [],
    equipment: 'Projector, Smart Board',
  },
  {
    id: 'LAB1',
    name: 'Lab 1',
    type: RESOURCE_TYPES.LABORATORY,
    floor: 'Computer Lab Wing',
    capacity: 60,
    aliases: ['lab 1', 'lab1', 'computer lab 1'],
    software: ['SQL', 'Linux'],
    equipment: '60 Lab PCs, SQL Server',
  },
  {
    id: 'LAB2',
    name: 'Lab 2',
    type: RESOURCE_TYPES.LABORATORY,
    floor: 'Computer Lab Wing',
    capacity: 60,
    aliases: ['lab 2', 'lab2', 'computer lab 2'],
    software: ['SQL', 'Linux'],
    equipment: '60 Lab PCs, SQL Server',
  },
];

/**
 * Explicit room/laboratory free-time availability (separate from scheduled assignments).
 * Source problem statement:
 *   Room 303 : 10–1  (S1, S2, S3)
 *   Lab 1    : 12–1  (S3)
 *   Room 301, Room 302, Lab 2 : none listed as free
 */
export const ROOM_AVAILABILITY = [
  { roomId: 'R303', slotIds: ['S1', 'S2', 'S3'], windows: [{ start: '10:00', end: '13:00' }] },
  { roomId: 'LAB1', slotIds: ['S3'], windows: [{ start: '12:00', end: '13:00' }] },
];

export function getTeacherById(id) {
  return TEACHERS.find((teacher) => teacher.id === id) || null;
}

export function getRoomById(id) {
  return ROOMS.find((room) => room.id === id) || null;
}

export function getTeacherFreeSlots(teacherId) {
  return TEACHER_AVAILABILITY.find((entry) => entry.teacherId === teacherId)?.slotIds || [];
}

export function getRoomFreeSlots(roomId) {
  return ROOM_AVAILABILITY.find((entry) => entry.roomId === roomId)?.slotIds || [];
}
