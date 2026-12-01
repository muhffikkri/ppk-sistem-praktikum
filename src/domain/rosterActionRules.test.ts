import assert from 'node:assert/strict';
import test from 'node:test';

import { rosterActionsFor } from './rosterActionRules';
import type { SessionRosterEntry } from './sessionRecapRules';
import type { Session } from './types';

const session: Session = {
  id: 's1',
  courseName: 'PPK',
  groupName: 'A',
  startsAt: '2026-12-07T03:00:00.000Z',
  endsAt: '2026-12-07T05:00:00.000Z',
  status: 'open',
  openedAt: '2026-12-07T03:00:00.000Z',
  closedAt: null,
};
const during = Date.parse('2026-12-07T04:00:00.000Z');
const nextDay = Date.parse('2026-12-08T04:00:00.000Z');
const entry = (patch: Partial<SessionRosterEntry>): SessionRosterEntry => ({
  studentId: 'p1',
  studentName: 'Ana',
  status: 'absent',
  ...patch,
});

test('rosterActionsFor: sesi dibuka', () => {
  assert.deepEqual(rosterActionsFor(entry({}), session, during), [
    'checkIn',
    'leave',
  ]);
  assert.deepEqual(
    rosterActionsFor(entry({ status: 'present' }), session, during),
    ['correct', 'cancel'],
  );
  assert.deepEqual(
    rosterActionsFor(entry({ status: 'excused' }), session, during),
    [],
  );
  assert.deepEqual(
    rosterActionsFor(entry({ leaveStatus: 'rejected' }), session, during),
    ['checkIn'],
  );
});

test('rosterActionsFor: setelah sesi hanya izin manual sampai 1×24 jam', () => {
  const closed = { ...session, status: 'closed' as const };
  assert.deepEqual(rosterActionsFor(entry({}), closed, nextDay), ['leave']);
  assert.deepEqual(
    rosterActionsFor(entry({ status: 'present' }), closed, nextDay),
    [],
  );
  assert.deepEqual(
    rosterActionsFor(entry({}), closed, nextDay + 2 * 60 * 60 * 1000),
    [],
  );
  assert.deepEqual(
    rosterActionsFor(entry({}), { ...session, status: 'cancelled' }, during),
    [],
  );
});
