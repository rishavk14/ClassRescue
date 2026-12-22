/**
 * Automated Deterministic Solver Test Suite
 * Run with: npm run test:engine
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_TIMETABLE,
  TEACHERS,
  TEACHER_AVAILABILITY,
  ROOMS,
  ROOM_AVAILABILITY,
  SUBJECTS,
  STUDENT_CLASSES,
  TIME_SLOTS,
  DAY_INFO,
} from '../src/data/sampleData.js';
import {
  findAffectedClasses,
  findReplacementTeachers,
  findReplacementRooms,
  solveDisruption,
  parseDisruptionFallback,
  generateNoticesForDisruption,
} from '../src/engine/index.js';

const ctx = {
  teachers: TEACHERS,
  rooms: ROOMS,
  subjects: SUBJECTS,
  classes: STUDENT_CLASSES,
  timeSlots: TIME_SLOTS,
  teacherAvailability: TEACHER_AVAILABILITY,
  roomAvailability: ROOM_AVAILABILITY,
  originalTimetable: INITIAL_TIMETABLE,
};

describe('Deterministic Timetable Solver (solver.js)', () => {
  it('never mutates or overwrites the original timetable', () => {
    const before = JSON.stringify(INITIAL_TIMETABLE);
    const c1 = { id: 'D1', resourceType: 'teacher', resourceId: 'T1', resourceName: 'Prof. Patil', start: '11:00', end: '13:00' };
    const result = solveDisruption({
      currentTimetable: INITIAL_TIMETABLE,
      existingConstraints: [],
      newConstraint: c1,
      previouslyModifiedIds: new Set(),
      context: ctx,
    });
    assert.equal(JSON.stringify(INITIAL_TIMETABLE), before);
    assert.notEqual(result.proposedTimetable, INITIAL_TIMETABLE);
    assert.equal(result.proposedTimetable.find((e) => e.id === 'C03').teacherId, 'T3');
    assert.equal(INITIAL_TIMETABLE.find((e) => e.id === 'C03').teacherId, 'T1');
  });

  it('modularly finds affected classes, replacement teachers, and replacement rooms', () => {
    const cPatil = { id: 'D1', resourceType: 'teacher', resourceId: 'T1', resourceName: 'Prof. Patil', start: '11:00', end: '13:00' };
    const affected = findAffectedClasses(INITIAL_TIMETABLE, cPatil);
    assert.equal(affected.length, 1);
    assert.equal(affected[0].id, 'C03');

    const tRes = findReplacementTeachers(affected[0], TIME_SLOTS[1], INITIAL_TIMETABLE, [cPatil], ctx);
    assert.equal(tRes.best.teacher.id, 'T3'); // Deshmukh (lowest load = 0)
    assert.ok(tRes.candidates.some((c) => c.teacher.id === 'T2')); // Joshi also free 11–12

    const cRoom = { id: 'D2', resourceType: 'room', resourceId: 'R302', resourceName: 'Room 302', start: '11:00', end: '12:00' };
    const rRes = findReplacementRooms(affected[0], TIME_SLOTS[1], 'R302', INITIAL_TIMETABLE, [cRoom], ctx);
    assert.equal(rRes.best.room.id, 'R303');
  });

  it('solves Patil leave after 11 with explanation and valid full timetable', () => {
    const c1 = { id: 'D1', resourceType: 'teacher', resourceId: 'T1', resourceName: 'Prof. Patil', start: '11:00', end: '13:00' };
    const s1 = solveDisruption({
      currentTimetable: INITIAL_TIMETABLE,
      existingConstraints: [],
      newConstraint: c1,
      previouslyModifiedIds: new Set(),
      context: ctx,
    });
    assert.equal(s1.status, 'fully_resolved');
    assert.equal(s1.validation.valid, true);
    assert.equal(s1.canApply, true);
    assert.ok(s1.changes[0].reason.length > 20);
  });

  it('reschedules SY-A DBMS Lab to another period (12–1, Lab 1) when Lab 2 is down', () => {
    const cLab = { id: 'D2', resourceType: 'room', resourceId: 'LAB2', resourceName: 'Lab 2', start: '10:00', end: '13:00' };
    const sLab = solveDisruption({
      currentTimetable: INITIAL_TIMETABLE,
      existingConstraints: [],
      newConstraint: cLab,
      previouslyModifiedIds: new Set(),
      context: ctx,
    });
    assert.equal(sLab.status, 'fully_resolved');
    assert.equal(sLab.changes[0].changeType, 'slot_and_room_swap');
    assert.equal(sLab.changes[0].proposed.slotId, 'S3');
    assert.equal(sLab.changes[0].proposed.roomId, 'LAB1');
    assert.equal(sLab.changes[0].proposed.teacherId, 'T4');
    assert.equal(sLab.validation.valid, true);
    assert.ok(sLab.changes[0].reason.includes('12:00–13:00'));

    const notices = generateNoticesForDisruption(
      { id: 'D2', changes: sLab.changes, timestamp: '10:00 AM' },
      sLab.proposedTimetable,
      { teachers: TEACHERS, rooms: ROOMS }
    );
    assert.equal(notices.length, 1);
    assert.ok(notices[0].shortMessage.includes('NOTICE: SY-A DBMS Lab scheduled from 11 AM to 12 PM'));
    assert.ok(notices[0].shortMessage.includes('12 PM to 1 PM in Lab 1'));
    assert.ok(notices[0].shortMessage.includes('Kulkarni Sir'));
  });

  it('generates exact student notice format from final validated timetable for teacher swap', () => {
    const c1 = { id: 'D1', resourceType: 'teacher', resourceId: 'T1', resourceName: 'Prof. Patil', start: '11:00', end: '13:00' };
    const s1 = solveDisruption({
      currentTimetable: INITIAL_TIMETABLE,
      existingConstraints: [],
      newConstraint: c1,
      previouslyModifiedIds: new Set(),
      context: ctx,
    });
    const notices = generateNoticesForDisruption(
      { id: 'D1', changes: s1.changes, timestamp: '10:00 AM' },
      s1.proposedTimetable,
      { teachers: TEACHERS, rooms: ROOMS }
    );
    assert.equal(notices.length, 1);
    assert.equal(
      notices[0].shortMessage,
      'NOTICE: SY-B DSA lecture scheduled from 11 AM to 12 PM\nwill now be conducted by Deshmukh Sir.\nThe classroom remains Room 302.'
    );
    assert.equal(notices[0].validated, true);
  });

  it('reschedules a teacher-disrupted class to an alternate period when no teacher is free in original slot', () => {
    // Custom valid timetable where SY-A DSA is at 10–11 (Patil), Joshi is blocked 10–11,
    // so only 12–1 (S3) is available with Deshmukh (T3) in Room 303 (R303)!
    const base = [
      { id: 'C01', slotId: 'S1', start: '10:00', end: '11:00', classId: 'SY-A', subjectId: 'DSA', teacherId: 'T1', roomId: 'R301', isLab: false },
    ];
    const customCtx = { ...ctx, originalTimetable: base };
    const existing = [
      { id: 'B1', resourceType: 'teacher', resourceId: 'T2', resourceName: 'Prof. Joshi', start: '10:00', end: '11:00' },
    ];
    const newC = { id: 'B2', resourceType: 'teacher', resourceId: 'T1', resourceName: 'Prof. Patil', start: '10:00', end: '11:00' };
    const solved = solveDisruption({
      currentTimetable: base,
      existingConstraints: existing,
      newConstraint: newC,
      previouslyModifiedIds: new Set(),
      context: customCtx,
    });
    assert.equal(solved.resolvedCount, 1);
    assert.equal(solved.changes[0].changeType, 'slot_and_teacher_swap');
    assert.equal(solved.changes[0].proposed.slotId, 'S2'); // 11–12 with Joshi or Deshmukh in Room 303
    assert.equal(solved.changes[0].proposed.roomId, 'R303');
    assert.equal(solved.validation.valid, true);
    assert.ok(solved.changes[0].reason.includes('Rescheduled SY-A DSA'));
  });

  it('handles 3 chained disruptions using latest timetable while preserving prior valid changes', () => {
    const c1 = { id: 'D1', resourceType: 'room', resourceId: 'LAB2', resourceName: 'Lab 2', start: '10:00', end: '13:00' };
    const s1 = solveDisruption({ currentTimetable: INITIAL_TIMETABLE, existingConstraints: [], newConstraint: c1, previouslyModifiedIds: new Set(), context: ctx });
    const m1 = new Set(s1.changes.map((c) => c.entryId));

    const c2 = { id: 'D2', resourceType: 'teacher', resourceId: 'T1', resourceName: 'Prof. Patil', start: '11:00', end: '13:00' };
    const s2 = solveDisruption({ currentTimetable: s1.proposedTimetable, existingConstraints: [c1], newConstraint: c2, previouslyModifiedIds: m1, context: ctx });
    assert.equal(s2.preservedChanges.length, 1);
    const m2 = new Set([...m1, ...s2.changes.map((c) => c.entryId)]);

    const c3 = { id: 'D3', resourceType: 'teacher', resourceId: 'T2', resourceName: 'Prof. Joshi', start: '12:00', end: '13:00' };
    const s3 = solveDisruption({ currentTimetable: s2.proposedTimetable, existingConstraints: [c1, c2], newConstraint: c3, previouslyModifiedIds: m2, context: ctx });

    assert.equal(s3.resolvedCount, 1);
    assert.equal(s3.preservedChanges.length, 2);
    assert.equal(s3.changes[0].proposed.teacherId, 'T3'); // Deshmukh (Kulkarni is busy in Lab 1!)
    assert.equal(s3.validation.valid, true);
  });

  it('repairs an earlier reassignment when a second disruption hits the substitute', () => {
    const c1 = { id: 'D1', resourceType: 'teacher', resourceId: 'T1', resourceName: 'Prof. Patil', start: '11:00', end: '13:00' };
    const s1 = solveDisruption({ currentTimetable: INITIAL_TIMETABLE, existingConstraints: [], newConstraint: c1, previouslyModifiedIds: new Set(), context: ctx });
    const m1 = new Set(s1.changes.map((c) => c.entryId));

    const c2 = { id: 'D2', resourceType: 'teacher', resourceId: 'T3', resourceName: 'Prof. Deshmukh', start: '11:00', end: '12:00' };
    const s2 = solveDisruption({ currentTimetable: s1.proposedTimetable, existingConstraints: [c1], newConstraint: c2, previouslyModifiedIds: m1, context: ctx });
    assert.equal(s2.changes[0].isRepair, true);
    assert.equal(s2.changes[0].proposed.teacherId, 'T2'); // Joshi (explicitly free 10–12)
    assert.equal(s2.validation.valid, true);
  });

  it('shifts Room 302 classes strictly to Room 303 when Room 302 is unavailable and generates separate notices', () => {
    const cR = { id: 'D3', resourceType: 'room', resourceId: 'R302', resourceName: 'Room 302', start: '10:00', end: '13:00' };
    const sR = solveDisruption({ currentTimetable: INITIAL_TIMETABLE, existingConstraints: [], newConstraint: cR, previouslyModifiedIds: new Set(), context: ctx });
    assert.equal(sR.resolvedCount, 2);
    assert.ok(sR.changes.every((c) => c.proposed.roomId === 'R303'));
    assert.ok(sR.changes.every((c) => c.reason.length > 20));
    assert.equal(sR.validation.valid, true);

    const notices = generateNoticesForDisruption(
      { id: 'D3', changes: sR.changes, timestamp: '10:00 AM' },
      sR.proposedTimetable,
      { teachers: TEACHERS, rooms: ROOMS }
    );
    assert.equal(notices.length, 2);
    assert.notEqual(notices[0].id, notices[1].id);
    assert.ok(notices.every((n) => n.shortMessage.includes('moved from Room 302 to Room 303')));
  });

  it('returns clear no-solution result when no valid arrangement exists', () => {
    const cK = { id: 'D4', resourceType: 'teacher', resourceId: 'T4', resourceName: 'Prof. Kulkarni', start: '10:00', end: '13:00' };
    const sK = solveDisruption({ currentTimetable: INITIAL_TIMETABLE, existingConstraints: [], newConstraint: cK, previouslyModifiedIds: new Set(), context: ctx });
    assert.equal(sK.status, 'no_solution');
    assert.equal(sK.unsolvedCount, 1);
    assert.equal(sK.changes[0].proposed, null);
    assert.ok(sK.changes[0].reason.includes('No other faculty member is qualified'));
    assert.equal(sK.validation.valid, true);
  });

  it('parses natural-language disruptions and asks for clarification when ambiguous', () => {
    const p1 = parseDisruptionFallback('Patil sir is on leave after 11', { teachers: TEACHERS, rooms: ROOMS, dayInfo: DAY_INFO });
    assert.equal(p1.needsClarification, false);
    assert.equal(p1.parsed.resourceId, 'T1');
    assert.equal(p1.parsed.start, '11:00');
    assert.equal(p1.parsed.end, '13:00');

    const ambig = parseDisruptionFallback('Patil sir is unavailable', { teachers: TEACHERS, rooms: ROOMS, dayInfo: DAY_INFO });
    assert.equal(ambig.needsClarification, true);
    assert.equal(ambig.parsed, null);
  });
});
