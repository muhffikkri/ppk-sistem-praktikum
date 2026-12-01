import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calculateToleranceDeadline,
  effectiveToleranceMinutes,
  evaluateAttendancePunctuality,
  normalizeToleranceMinutes,
  parseToleranceInput,
} from './lateToleranceRules';
import type { Session } from './types';

const baseSession: Session = {
  id: 'session-201',
  classId: 'class-01',
  courseName: 'Praktikum Basis Data',
  groupName: 'Kelas 3SE2 - Kelompok B',
  startsAt: '2026-11-25T10:00:00.000Z',
  endsAt: '2026-11-25T12:00:00.000Z',
  status: 'open',
  openedAt: '2026-11-25T09:50:00.000Z',
  closedAt: null,
  toleranceMinutes: 15,
};

test('calculateToleranceDeadline: dibuka lebih awal, batas dari jam jadwal', () => {
  // Proses bisnis §8: jadwal 10.00, dibuka 09.50, toleransi 15 -> 10.15.
  assert.equal(
    calculateToleranceDeadline(
      '2026-11-25T10:00:00.000Z',
      '2026-11-25T09:50:00.000Z',
      15,
    ),
    '2026-11-25T10:15:00.000Z',
  );
});

test('calculateToleranceDeadline: dibuka terlambat, batas dari jam dibuka', () => {
  // Proses bisnis §8: jadwal 10.00, dibuka 10.11, toleransi 15 -> 10.26.
  assert.equal(
    calculateToleranceDeadline(
      '2026-11-25T10:00:00.000Z',
      '2026-11-25T10:11:00.000Z',
      15,
    ),
    '2026-11-25T10:26:00.000Z',
  );
});

test('calculateToleranceDeadline: sesi belum dibuka memakai jam jadwal', () => {
  assert.equal(
    calculateToleranceDeadline('2026-11-25T10:00:00.000Z', null, 20),
    '2026-11-25T10:20:00.000Z',
  );
});

test('evaluateAttendancePunctuality: absen pada atau sebelum batas tepat waktu', () => {
  // Budi absen 10.12 pada sesi yang dibuka 09.50 -> tepat waktu.
  const early = evaluateAttendancePunctuality(
    baseSession,
    '2026-11-25T10:12:00.000Z',
  );
  assert.equal(early.status, 'ontime');
  assert.equal(early.minutesLate, 0);

  const exact = evaluateAttendancePunctuality(
    baseSession,
    '2026-11-25T10:15:00.000Z',
  );
  assert.equal(exact.status, 'ontime');
});

test('evaluateAttendancePunctuality: absen setelah batas terlambat', () => {
  // Proses bisnis §8: dibuka 10.11, Budi absen 10.30 -> terlambat 4 menit.
  const late = evaluateAttendancePunctuality(
    { ...baseSession, openedAt: '2026-11-25T10:11:00.000Z' },
    '2026-11-25T10:30:00.000Z',
  );
  assert.equal(late.status, 'late');
  assert.equal(late.isLate, true);
  assert.equal(late.minutesLate, 4);

  const oneSecond = evaluateAttendancePunctuality(
    baseSession,
    '2026-11-25T10:15:01.000Z',
  );
  assert.equal(oneSecond.minutesLate, 1);
});

test('evaluateAttendancePunctuality: toleransi kelas dipakai, nilai rusak jadi 15', () => {
  const thirty = evaluateAttendancePunctuality(
    { ...baseSession, toleranceMinutes: 30 },
    '2026-11-25T10:25:00.000Z',
  );
  assert.equal(thirty.status, 'ontime');

  const broken = evaluateAttendancePunctuality(
    { ...baseSession, toleranceMinutes: 90 },
    '2026-11-25T10:20:00.000Z',
  );
  assert.equal(broken.status, 'late');
});

test('normalizeToleranceMinutes: bilangan bulat 0–30, selain itu 15', () => {
  assert.equal(normalizeToleranceMinutes(0), 0);
  assert.equal(normalizeToleranceMinutes(30), 30);
  assert.equal(normalizeToleranceMinutes(31), 15);
  assert.equal(normalizeToleranceMinutes(-1), 15);
  assert.equal(normalizeToleranceMinutes(7.5), 15);
  assert.equal(normalizeToleranceMinutes(undefined), 15);
  assert.equal(normalizeToleranceMinutes('10'), 15);
});

test('parseToleranceInput: hanya bilangan bulat 0–30 dari form', () => {
  assert.equal(parseToleranceInput('15'), 15);
  assert.equal(parseToleranceInput(' 0 '), 0);
  assert.equal(parseToleranceInput('30'), 30);
  assert.equal(parseToleranceInput('31'), null);
  assert.equal(parseToleranceInput(''), null);
  assert.equal(parseToleranceInput('7.5'), null);
  assert.equal(parseToleranceInput('-5'), null);
});

test('effectiveToleranceMinutes: sesi terjadwal ikut kelas, sesi dibuka pakai salinan', () => {
  assert.equal(
    effectiveToleranceMinutes(
      { status: 'scheduled', toleranceMinutes: 15 },
      25,
    ),
    25,
  );
  assert.equal(
    effectiveToleranceMinutes({ status: 'open', toleranceMinutes: 10 }, 25),
    10,
  );
  assert.equal(
    effectiveToleranceMinutes({ status: 'scheduled' }, undefined),
    15,
  );
});
