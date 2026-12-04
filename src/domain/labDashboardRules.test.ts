import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { Lab } from './geoTypes';
import {
  buildLabDashboard,
  isWithinRange,
  periodRange,
} from './labDashboardRules';
import type { PracticalClass, Session } from './types';

// Kamis, 26 November 2026 10.00 waktu perangkat.
const NOW = new Date(2026, 10, 26, 10, 0);

function lab(id: string, overrides: Partial<Lab> = {}): Lab {
  return {
    id,
    name: `Lab ${id}`,
    building: 'Gedung B',
    description: null,
    location: { latitude: -6.2, longitude: 106.8 },
    radiusMeters: 50,
    isActive: true,
    createdBy: 'aslab',
    createdAt: '',
    updatedAt: '',
    ...overrides,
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
  participantIds: string[],
  overrides: Partial<PracticalClass> = {},
): PracticalClass {
  return {
    id,
    courseCode: 'IF3121',
    courseName: 'Praktikum Sistem Terdistribusi',
    groupName: id,
    assistantIds: [],
    participantIds,
    toleranceMinutes: 15,
    createdBy: 'asprak',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

function attentionCount(
  summary: { attention: { key: string; count: number }[] },
  key: string,
): number {
  return summary.attention.find((entry) => entry.key === key)?.count ?? 0;
}

describe('periodRange', () => {
  it('hari: tengah malam hingga tengah malam berikutnya', () => {
    const range = periodRange('day', 0, NOW);
    assert.deepEqual(range.start, new Date(2026, 10, 26));
    assert.deepEqual(range.end, new Date(2026, 10, 27));
  });

  it('minggu: Senin sampai Senin berikutnya, dapat digeser', () => {
    assert.deepEqual(periodRange('week', 0, NOW).start, new Date(2026, 10, 23));
    assert.deepEqual(periodRange('week', 0, NOW).end, new Date(2026, 10, 30));
    assert.deepEqual(
      periodRange('week', -1, NOW).start,
      new Date(2026, 10, 16),
    );
  });

  it('minggu: hari Minggu tetap ikut minggu yang dimulai Senin sebelumnya', () => {
    const sunday = new Date(2026, 10, 29, 9);
    assert.deepEqual(
      periodRange('week', 0, sunday).start,
      new Date(2026, 10, 23),
    );
  });

  it('bulan: melintasi pergantian tahun', () => {
    const range = periodRange('month', 1, NOW);
    assert.deepEqual(range.start, new Date(2026, 11, 1));
    assert.deepEqual(range.end, new Date(2027, 0, 1));
  });

  it('semua: mencakup seluruh rentang waktu', () => {
    const range = periodRange('all', 0, NOW);
    assert.equal(isWithinRange(NOW.toISOString(), range), true);
    assert.equal(
      isWithinRange(new Date(2020, 5, 1).toISOString(), range),
      true,
    );
  });

  it('isWithinRange: batas akhir tidak termasuk', () => {
    const range = periodRange('day', 0, NOW);
    assert.equal(isWithinRange(range.start.toISOString(), range), true);
    assert.equal(isWithinRange(range.end.toISOString(), range), false);
  });
});

describe('buildLabDashboard (SRS-4.12, SRS-4.13)', () => {
  const range = periodRange('week', 0, NOW);

  it('menghitung praktikan unik sekali di seluruh kelas', () => {
    const summary = buildLabDashboard({
      labs: [lab('l1'), lab('l2', { isActive: false })],
      classes: [cls('a', ['s1', 's2']), cls('b', ['s2', 's3'])],
      periodSessions: [],
      currentSessions: [],
      range,
      now: NOW,
    });
    assert.equal(summary.labCount, 2);
    assert.equal(summary.activeLabCount, 1);
    assert.equal(summary.participantCount, 3);
  });

  it('menghitung asprak unik dan lab yang sudah ditugaskan', () => {
    const summary = buildLabDashboard({
      labs: [lab('l1'), lab('l2'), lab('l3', { isActive: false }), lab('l4')],
      classes: [
        cls('a', ['s1'], {
          labId: 'l1',
          assistantIds: ['asprak-1', 'asprak-2'],
        }),
        cls('b', ['s2'], { labId: 'l2', assistantIds: ['asprak-2'] }),
      ],
      periodSessions: [
        session('x', new Date(2026, 10, 26, 9), {
          labId: 'l1',
          assistantIds: ['asprak-3'],
        }),
      ],
      currentSessions: [],
      range,
      now: NOW,
    });

    assert.equal(summary.assistantCount, 3);
    assert.equal(summary.assignedLabCount, 2);
  });

  it('menandai sesi tanpa lab, belum ditutup, lab kosong, dan jadwal bentrok', () => {
    const summary = buildLabDashboard({
      labs: [lab('l1'), lab('l2'), lab('l3')],
      classes: [cls('a', ['s1'], { labId: 'l1', assistantIds: ['asprak-1'] })],
      periodSessions: [
        session('expired', new Date(2026, 10, 25, 9), {
          labId: 'l2',
          status: 'open',
        }),
        session('no-lab', new Date(2026, 10, 26, 11), {
          classId: 'class-tanpa-lab',
          labId: undefined,
        }),
        session('missed', new Date(2026, 10, 24, 9), {
          labId: 'l2',
          status: 'missed',
        }),
        session('replaced', new Date(2026, 10, 23, 9), {
          labId: 'l1',
          status: 'missed',
          replacementSessionId: 'x',
        }),
        session('first', new Date(2026, 10, 26, 14), { labId: 'l2' }),
        session('second', new Date(2026, 10, 26, 15), { labId: 'l2' }),
      ],
      currentSessions: [],
      range,
      now: NOW,
    });

    assert.equal(attentionCount(summary, 'session_without_lab'), 1);
    assert.equal(attentionCount(summary, 'expired_open'), 1);
    assert.equal(attentionCount(summary, 'missed'), 1);
    assert.equal(attentionCount(summary, 'overlap'), 1);
    // Tiap entri sesi membuka sesi yang perlu diperbaiki.
    const sessionIdOf = (key: string) =>
      summary.attention.find((entry) => entry.key === key)?.sessionId;
    assert.equal(sessionIdOf('missed'), 'missed');
    assert.equal(sessionIdOf('session_without_lab'), 'no-lab');
    assert.equal(sessionIdOf('expired_open'), 'expired');
    assert.equal(sessionIdOf('overlap'), 'first');
  });

  it('menandai kelas tanpa Asprak, tanpa praktikan, dan tanpa lab', () => {
    const summary = buildLabDashboard({
      labs: [lab('l1')],
      classes: [
        cls('lengkap', ['s1'], {
          labId: 'l1',
          createdBy: 'aslab',
          assistantIds: ['aslab', 'asprak-1'],
        }),
        cls('tanpa-asprak', ['s2'], {
          labId: 'l1',
          createdBy: 'aslab',
          assistantIds: ['aslab'],
        }),
        cls('kosong', [], {
          createdBy: 'aslab',
          assistantIds: ['aslab', 'asprak-2'],
        }),
      ],
      periodSessions: [],
      currentSessions: [],
      range,
      now: NOW,
    });

    assert.equal(attentionCount(summary, 'class_without_asprak'), 1);
    assert.equal(attentionCount(summary, 'class_without_participant'), 1);
    assert.equal(attentionCount(summary, 'class_without_lab'), 1);
  });

  it('menentukan status lab: berlangsung, terjadwal, kosong, nonaktif', () => {
    const open = session('open', new Date(2026, 10, 26, 9), {
      status: 'open',
      labId: 'l1',
    });
    const next = session('next', new Date(2026, 10, 27, 9), { labId: 'l2' });
    const summary = buildLabDashboard({
      labs: [
        lab('l3', { name: 'C' }),
        lab('l2', { name: 'B' }),
        lab('l1', { name: 'A' }),
        lab('l4', { name: 'D', isActive: false }),
      ],
      classes: [],
      periodSessions: [],
      currentSessions: [open, next],
      range,
      now: NOW,
    });
    assert.deepEqual(
      summary.labs.map((row) => [row.lab.id, row.status]),
      [
        ['l1', 'live'],
        ['l2', 'scheduled'],
        ['l3', 'idle'],
        ['l4', 'inactive'],
      ],
    );
    assert.equal(summary.labs[0].current?.id, 'open');
    assert.equal(summary.labs[1].next?.id, 'next');
  });

  it('tidak menampilkan sesi open yang sudah lewat jam selesai sebagai live', () => {
    const expired = session('expired', new Date(2026, 10, 25, 9), {
      labId: 'l1',
      status: 'open',
    });
    const live = session('live', new Date(2026, 10, 26, 9), {
      labId: 'l2',
      status: 'open',
    });
    const summary = buildLabDashboard({
      labs: [lab('l1'), lab('l2')],
      classes: [],
      periodSessions: [expired, live],
      currentSessions: [],
      range,
      now: NOW,
    });

    assert.deepEqual(
      summary.live.map((s) => s.id),
      ['live'],
    );
    assert.deepEqual(
      summary.labs.map((row) => [row.lab.id, row.status]),
      [
        ['l2', 'live'],
        ['l1', 'idle'],
      ],
    );
    assert.ok(summary.history.some((s) => s.id === 'expired'));
  });

  it('memisahkan sesi berlangsung, akan datang, dan riwayat periode', () => {
    const closed = session('closed', new Date(2026, 10, 24, 9), {
      status: 'closed',
    });
    const cancelled = session('cancelled', new Date(2026, 10, 25, 9), {
      status: 'cancelled',
    });
    const missed = session('missed', new Date(2026, 10, 25, 13));
    const open = session('open', new Date(2026, 10, 26, 9), { status: 'open' });
    const later = session('later', new Date(2026, 10, 26, 13));
    const outside = session('outside', new Date(2026, 10, 10, 9), {
      status: 'closed',
    });

    const summary = buildLabDashboard({
      labs: [lab('l1')],
      classes: [],
      periodSessions: [closed, cancelled, missed, open, later],
      // Sesi yang sama dari dua query tidak boleh terhitung ganda.
      currentSessions: [open, later, outside],
      range,
      now: NOW,
    });

    assert.deepEqual(
      summary.live.map((s) => s.id),
      ['open'],
    );
    assert.deepEqual(
      summary.upcoming.map((s) => s.id),
      ['later'],
    );
    assert.deepEqual(
      summary.history.map((s) => s.id),
      ['missed', 'cancelled', 'closed'],
    );
    assert.equal(summary.periodSessionCount, 4);
    assert.equal(summary.labs[0].periodSessionCount, 4);
  });

  it('menghitung praktikan periode dari sesi, dengan cadangan roster kelas', () => {
    const summary = buildLabDashboard({
      labs: [],
      classes: [cls('class-a', ['s1', 's2'])],
      periodSessions: [
        session('x', new Date(2026, 10, 24, 9), { participantIds: ['s3'] }),
        session('y', new Date(2026, 10, 25, 9)),
        session('z', new Date(2026, 10, 25, 13), {
          status: 'cancelled',
          participantIds: ['s9'],
        }),
      ],
      currentSessions: [],
      range,
      now: NOW,
    });
    assert.equal(summary.periodParticipantCount, 3);
  });

  it('cakupan kosong menghasilkan ringkasan nol', () => {
    const summary = buildLabDashboard({
      labs: [],
      classes: [],
      periodSessions: [],
      currentSessions: [],
      range,
      now: NOW,
    });
    assert.equal(summary.labCount, 0);
    assert.equal(summary.participantCount, 0);
    assert.deepEqual(summary.labs, []);
    assert.deepEqual(summary.history, []);
  });
});
