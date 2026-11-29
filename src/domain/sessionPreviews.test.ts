import assert from 'node:assert/strict';
import test from 'node:test';

import { upcomingSessionsToday } from './sessionPreviews';
import type { Session } from './types';

const now = new Date(2026, 10, 29, 10, 0);

function at(hour: number, day = 29): Date {
  return new Date(2026, 10, day, hour, 0);
}

function session(
  id: string,
  start: Date,
  status: Session['status'] = 'scheduled',
): Session {
  return {
    id,
    courseName: 'Praktikum PPK',
    groupName: 'A',
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 2 * 60 * 60_000).toISOString(),
    status,
    openedAt: null,
    closedAt: null,
  };
}

test('upcomingSessionsToday hanya sesi hari ini yang belum mulai, urut dari terdekat', () => {
  const sessions = [
    session('sore', at(15)),
    session('kemarin', at(9, 28)),
    session('lewat', at(8)),
    session('siang', at(13)),
    session('besok', at(9, 30)),
    session('batal', at(11), 'cancelled'),
    session('selesai', at(12), 'closed'),
    session('pagi', at(11)),
  ];

  assert.deepEqual(
    upcomingSessionsToday(sessions, now).map((s) => s.id),
    ['pagi', 'siang', 'sore'],
  );
});

test('upcomingSessionsToday menghormati batas cuplikan', () => {
  const sessions = [at(11), at(12), at(13), at(14)].map((start, index) =>
    session(`s${index}`, start),
  );
  assert.deepEqual(
    upcomingSessionsToday(sessions, now, 2).map((s) => s.id),
    ['s0', 's1'],
  );
});

test('upcomingSessionsToday kosong bila tidak ada sesi berikutnya', () => {
  assert.deepEqual(upcomingSessionsToday([session('lewat', at(8))], now), []);
  assert.deepEqual(upcomingSessionsToday([], now), []);
});
