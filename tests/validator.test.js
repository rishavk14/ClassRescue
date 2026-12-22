/**
 * Automated Conflict Checker / Validator Test Suite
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
} from '../src/data/sampleData.js';
import {
  validateTimetable,
  intervalsOverlap,
  isLaboratoryRoom,
} from '../src/engine/index.js';

const ctx = {
  teachers: TEACHERS,
  rooms: ROOMS,
  subjects: SUBJECTS,
  classes: STUDENT_CLASSES,
  teacherAvailability: TEACHER_AVAILABILITY,
  roomAvailability: ROOM_AVAILABILITY,
  originalTimetable: INITIAL_TIMETABLE,
};

describe('Conflict Checker (validator.js)', () => {
  it('verifies original 4-class timetable has zero clashes', () => {
    const res = validateTimetable(INITIAL_TIMETABLE, { ...ctx, constraints: [] });
    assert.equal(res.valid, true, JSON.stringify(res.violations));
    assert.equal(res.violations.length, 0);
  });

  it('detects overlapping intervals accurately', () => {
    assert.equal(intervalsOverlap('10:00', '11:00', '10:30', '11:30'), true);
    assert.equal(intervalsOverlap('10:00', '11:00', '11:00', '12:00'), false);
    assert.equal(intervalsOverlap('11:00', '13:00', '12:00', '13:00'), true);
  });

  it('detects teacher double-booking clashes', () => {
    const bad = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C02' ? { ...e, teacherId: 'T1' } : { ...e } // T1 already teaches C03 at 11–12
    );
    const res = validateTimetable(bad, { ...ctx, constraints: [] });
    assert.equal(res.valid, false);
    assert.ok(res.violations.some((v) => v.type === 'teacher_clash'));
  });

  it('detects room double-booking clashes', () => {
    const bad = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C03' ? { ...e, roomId: 'LAB2' } : { ...e } // LAB2 already hosts C02 at 11–12
    );
    const res = validateTimetable(bad, { ...ctx, constraints: [] });
    assert.equal(res.valid, false);
    assert.ok(res.violations.some((v) => v.type === 'room_clash'));
  });

  it('detects student class double-booking clashes', () => {
    const bad = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C03' ? { ...e, classId: 'SY-A' } : { ...e } // SY-A already has C02 at 11–12
    );
    const res = validateTimetable(bad, { ...ctx, constraints: [] });
    assert.equal(res.valid, false);
    assert.ok(res.violations.some((v) => v.type === 'class_clash'));
  });

  it('enforces laboratory sessions only use laboratory rooms', () => {
    assert.equal(isLaboratoryRoom(ROOMS.find((r) => r.id === 'LAB1')), true);
    assert.equal(isLaboratoryRoom(ROOMS.find((r) => r.id === 'R303')), false);

    const bad = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C02' ? { ...e, roomId: 'R303' } : { ...e } // Classroom for DBMS Lab
    );
    const res = validateTimetable(bad, { ...ctx, constraints: [] });
    assert.equal(res.valid, false);
    assert.ok(res.violations.some((v) => v.type === 'lab_room_mismatch'));
  });

  it('rejects teachers assigned outside their explicitly listed free slots', () => {
    const bad = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C01' ? { ...e, teacherId: 'T4' } : { ...e } // Kulkarni not listed free 10–11
    );
    const res = validateTimetable(bad, { ...ctx, constraints: [] });
    assert.equal(res.valid, false);
    assert.ok(res.violations.some((v) => v.type === 'teacher_not_available'));
  });

  it('rejects rooms/labs assigned outside their explicitly listed free slots', () => {
    const badLab = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C02' ? { ...e, roomId: 'LAB1' } : { ...e } // Lab 1 only free 12–1
    );
    assert.ok(
      validateTimetable(badLab, { ...ctx, constraints: [] }).violations.some(
        (v) => v.type === 'room_not_available'
      )
    );

    const badRoom = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C04' ? { ...e, roomId: 'R301' } : { ...e } // Room 301 not listed free 12–1
    );
    assert.ok(
      validateTimetable(badRoom, { ...ctx, constraints: [] }).violations.some(
        (v) => v.type === 'room_not_available'
      )
    );
  });

  it('rejects unqualified teachers', () => {
    const bad = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C02' ? { ...e, teacherId: 'T2' } : { ...e } // Joshi does not teach DBMS Lab
    );
    const res = validateTimetable(bad, { ...ctx, constraints: [] });
    assert.equal(res.valid, false);
    assert.ok(res.violations.some((v) => v.type === 'unqualified_teacher'));
  });

  it('detects active disruption constraint violations', () => {
    const constraints = [
      { id: 'D1', resourceType: 'teacher', resourceId: 'T1', resourceName: 'Prof. Patil', start: '11:00', end: '13:00' },
    ];
    const res = validateTimetable(INITIAL_TIMETABLE, { ...ctx, constraints });
    assert.equal(res.valid, false);
    assert.ok(res.violations.some((v) => v.type === 'disruption_violation'));
  });

  it('rejects unknown/invented teacher or room IDs', () => {
    const badTeacher = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C01' ? { ...e, teacherId: 'T999' } : { ...e }
    );
    assert.ok(
      validateTimetable(badTeacher, { ...ctx, constraints: [] }).violations.some(
        (v) => v.type === 'invalid_teacher'
      )
    );

    const badRoom = INITIAL_TIMETABLE.map((e) =>
      e.id === 'C01' ? { ...e, roomId: 'R999' } : { ...e }
    );
    assert.ok(
      validateTimetable(badRoom, { ...ctx, constraints: [] }).violations.some(
        (v) => v.type === 'invalid_room'
      )
    );
  });
});
