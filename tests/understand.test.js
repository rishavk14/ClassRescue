/**
 * Automated Unit Tests for /api/understand.js (JSON validation & error handling)
 * Run with: npm run test:engine
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import handler, { validateAIResponse, isValidHHMM } from '../api/understand.js';
import { TEACHERS, ROOMS } from '../src/data/sampleData.js';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
}

describe('/api/understand validation & error handling', () => {
  it('validates HH:MM time format strictly', () => {
    assert.equal(isValidHHMM('10:00'), true);
    assert.equal(isValidHHMM('13:30'), true);
    assert.equal(isValidHHMM('25:00'), false);
    assert.equal(isValidHHMM('11'), false);
    assert.equal(isValidHHMM(null), false);
  });

  it('accepts valid structured response matching exact schema fields', () => {
    const raw = {
      resourceName: 'Prof. Patil',
      resourceType: 'teacher',
      disruptionType: 'teacher_leave',
      unavailableFrom: '11:00',
      unavailableUntil: '13:00',
      clarificationRequired: false,
      clarificationQuestion: null,
    };
    const res = validateAIResponse(raw, { teachers: TEACHERS, rooms: ROOMS });
    assert.equal(res.ok, true);
    assert.equal(res.data.clarificationRequired, false);
    assert.equal(res.matchedResource.id, 'T1');
    assert.equal(res.data.unavailableFrom, '11:00');
    assert.equal(res.data.unavailableUntil, '13:00');
  });

  it('normalizes laboratory resource type correctly', () => {
    const raw = {
      resourceName: 'Lab 2',
      resourceType: 'laboratory',
      disruptionType: 'equipment_outage',
      unavailableFrom: '10:00',
      unavailableUntil: '13:00',
      clarificationRequired: false,
      clarificationQuestion: null,
    };
    const res = validateAIResponse(raw, { teachers: TEACHERS, rooms: ROOMS });
    assert.equal(res.ok, true);
    assert.equal(res.data.resourceType, 'laboratory');
    assert.equal(res.matchedResource.id, 'LAB2');
  });

  it('rejects AI JSON missing required fields', () => {
    const raw = {
      resourceName: 'Prof. Patil',
      resourceType: 'teacher',
    };
    const res = validateAIResponse(raw, { teachers: TEACHERS, rooms: ROOMS });
    assert.equal(res.ok, false);
    assert.ok(res.error.includes('missing required field'));
  });

  it('rejects invalid enum values for resourceType or disruptionType', () => {
    const raw = {
      resourceName: 'Prof. Patil',
      resourceType: 'alien',
      disruptionType: 'teacher_leave',
      unavailableFrom: '11:00',
      unavailableUntil: '13:00',
      clarificationRequired: false,
      clarificationQuestion: null,
    };
    assert.equal(validateAIResponse(raw, { teachers: TEACHERS, rooms: ROOMS }).ok, false);
  });

  it('converts hallucinated/unknown resource into clarificationRequired', () => {
    const raw = {
      resourceName: 'Prof. Ghost',
      resourceType: 'teacher',
      disruptionType: 'teacher_leave',
      unavailableFrom: '11:00',
      unavailableUntil: '13:00',
      clarificationRequired: false,
      clarificationQuestion: null,
    };
    const res = validateAIResponse(raw, { teachers: TEACHERS, rooms: ROOMS });
    assert.equal(res.ok, true);
    assert.equal(res.data.clarificationRequired, true);
    assert.equal(res.data.resourceName, null);
    assert.ok(res.missingFields.includes('resource'));
  });

  it('converts invalid/inverted time range into clarificationRequired', () => {
    const raw = {
      resourceName: 'Prof. Patil',
      resourceType: 'teacher',
      disruptionType: 'teacher_leave',
      unavailableFrom: '13:00',
      unavailableUntil: '11:00',
      clarificationRequired: false,
      clarificationQuestion: null,
    };
    const res = validateAIResponse(raw, { teachers: TEACHERS, rooms: ROOMS });
    assert.equal(res.ok, true);
    assert.equal(res.data.clarificationRequired, true);
    assert.ok(res.missingFields.includes('time'));
  });

  it('handler enforces POST only (405 on GET)', async () => {
    const req = { method: 'GET' };
    const res = createMockRes();
    await handler(req, res);
    assert.equal(res.statusCode, 405);
    assert.equal(res.body.code, 'METHOD_NOT_ALLOWED');
  });

  it('handler returns 503 MISSING_API_KEY when GEMINI_API_KEY is unset', async () => {
    const saved = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const req = { method: 'POST', body: { message: 'Patil sir is on leave after 11' } };
      const res = createMockRes();
      await handler(req, res);
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.code, 'MISSING_API_KEY');
    } finally {
      if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
    }
  });

  it('handler returns 400 BAD_REQUEST on empty message when key is present', async () => {
    const saved = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-key-not-used';
    try {
      const req = { method: 'POST', body: { message: '   ' } };
      const res = createMockRes();
      await handler(req, res);
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.code, 'BAD_REQUEST');
    } finally {
      if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
      else delete process.env.GEMINI_API_KEY;
    }
  });
});
