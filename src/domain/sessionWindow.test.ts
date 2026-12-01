import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canHaveAttendance,
  SESSION_LOOKBACK_DAYS,
  sessionWindowStartIso,
} from './sessionWindow';

test('jendela sesi mundur satu semester dan dibulatkan ke awal hari UTC', () => {
  const now = Date.parse('2026-12-02T15:30:00.000Z');
  const start = sessionWindowStartIso(now);
  assert.equal(start, '2026-06-05T00:00:00.000Z');
  assert.ok(now - Date.parse(start) >= SESSION_LOOKBACK_DAYS * 86_400_000);
});

test('jendela sesi stabil sepanjang satu hari', () => {
  assert.equal(
    sessionWindowStartIso(Date.parse('2026-12-02T00:00:01.000Z')),
    sessionWindowStartIso(Date.parse('2026-12-02T23:59:59.000Z')),
  );
});

test('hanya sesi yang pernah dibuka yang punya absen', () => {
  assert.equal(canHaveAttendance('open'), true);
  assert.equal(canHaveAttendance('closed'), true);
  assert.equal(canHaveAttendance('scheduled'), false);
  assert.equal(canHaveAttendance('missed'), false);
  assert.equal(canHaveAttendance('cancelled'), false);
});
