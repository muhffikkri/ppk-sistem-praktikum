import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildAslabSchedule } from './aslabScheduleRules';
import type { Lab } from './geoTypes';
import type { PracticalClass, Session } from './types';

const NOW = new Date(2026, 10, 26, 10, 0);

function lab(id: string, name: string): Lab {
  return {
    id,
    name,
    building: 'Gedung B',
    description: null,
    courseId: 'IF3121',
    location: { latitude: -6.2, longitude: 106.8 },
    radiusMeters: 50,
    isActive: true,
    createdBy: 'aslab',
    createdAt: '',
    updatedAt: '',
  };
}

function session(
  id: string,
  start: Date,
  overrides: Partial<Session> = {},
): Session {
  return {
    id,
    classId: 'class-a',
    courseName: 'Praktikum Sistem Terdistribusi',
    groupName: 'A',
    labId: 'l1',
    toleranceMinutes: 15,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 2 * 60 * 60 * 1000).toISOString(),
    status: 'scheduled',
    openedAt: null,
    closedAt: null,
    ...overrides,
  };
}

function cls(
  id: string,
  overrides: Partial<PracticalClass> = {},
): PracticalClass {
  return {
    id,
    courseCode: 'IF3121',
    courseName: 'Praktikum Sistem Terdistribusi',
    groupName: id,
    assistantIds: [],
    participantIds: [],
    labId: 'l1',
    toleranceMinutes: 15,
    createdBy: 'asprak',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

describe('buildAslabSchedule (#85)', () => {
  it('mengelompokkan sesi per lab dengan urutan live, terjadwal, kosong', () => {
    const summary = buildAslabSchedule({
      labs: [lab('l1', 'Lab A'), lab('l2', 'Lab B'), lab('l3', 'Lab C')],
      classes: [
        cls('class-a', {
          assistantIds: ['asprak-1'],
          participantIds: ['s1', 's2'],
        }),
      ],
      sessions: [
        session('live', new Date(2026, 10, 26, 9), {
          status: 'open',
          assistantIds: ['asprak-2'],
          participantIds: ['s3'],
        }),
        session('next', new Date(2026, 10, 27, 9), { labId: 'l2' }),
      ],
      now: NOW,
    });

    assert.deepEqual(
      summary.groups.map((group) => [group.labId, group.state]),
      [
        ['l1', 'live'],
        ['l2', 'scheduled'],
        ['l3', 'empty'],
      ],
    );
    assert.equal(summary.sessionCount, 2);
    assert.equal(summary.groups[0].assistantCount, 2);
    assert.equal(summary.groups[0].participantCount, 3);
  });

  it('menghitung bentrok sesi pada lab yang sama', () => {
    const summary = buildAslabSchedule({
      labs: [lab('l1', 'Lab A'), lab('l2', 'Lab B')],
      classes: [],
      sessions: [
        session('a', new Date(2026, 10, 26, 14), { labId: 'l2' }),
        session('b', new Date(2026, 10, 26, 15), { labId: 'l2' }),
        session('c', new Date(2026, 10, 26, 17), { labId: 'l2' }),
      ],
      now: NOW,
    });

    assert.equal(summary.overlapCount, 1);
    assert.equal(summary.groups[0].overlapCount, 1);
  });

  it('menghormati filter hari ini dan memakai lab dari kelas bila sesi belum punya lab', () => {
    const later = session('later', new Date(2026, 10, 27, 9), {
      labId: undefined,
      classId: 'class-b',
    });
    const summary = buildAslabSchedule({
      labs: [lab('l1', 'Lab A'), lab('l2', 'Lab B')],
      classes: [cls('class-b', { labId: 'l2', assistantIds: ['asprak-1'] })],
      sessions: [session('today', new Date(2026, 10, 26, 13)), later],
      now: NOW,
      filter: 'today',
    });

    assert.equal(summary.sessionCount, 1);
    assert.deepEqual(
      summary.groups.map((group) => group.labId),
      ['l1', 'l2'],
    );
    assert.equal(summary.groups[1].state, 'empty');
  });

  it('memfilter sesi untuk bulan ini', () => {
    const summary = buildAslabSchedule({
      labs: [lab('l1', 'Lab A')],
      classes: [],
      sessions: [
        session('in-month', new Date(2026, 10, 29, 9)),
        session('next-month', new Date(2026, 11, 5, 9)),
      ],
      now: NOW,
      filter: 'month',
    });

    assert.equal(summary.sessionCount, 1);
    assert.deepEqual(
      summary.groups[0].sessions.map((item) => item.id),
      ['in-month'],
    );
  });
});
