import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  blockHourOf,
  defaultEndHour,
  endHourOptions,
  firstFreeHourBlock,
  formatHourLabel,
  nextHourBlockSelection,
  occupiedHourBlocks,
  startHourOptions,
  validateSessionTimeBlock,
} from './sessionTimeRules';
import type { Session } from './types';

const at = (hour: number, minute = 0, day = 26) =>
  new Date(2026, 10, day, hour, minute);

const session = (
  id: string,
  start: number,
  end: number,
  overrides: Partial<Session> = {},
): Session => ({
  id,
  courseName: 'Praktikum PPK',
  groupName: 'A',
  labId: 'lab-a',
  lab: 'Lab A',
  startsAt: at(start).toISOString(),
  endsAt: at(end).toISOString(),
  status: 'scheduled',
  openedAt: null,
  closedAt: null,
  ...overrides,
});

const reason = (start: Date, end: Date) => {
  const result = validateSessionTimeBlock(start, end);
  return result.ok ? 'ok' : result.reason;
};

describe('pilihan jam sesi (#69)', () => {
  it('jam mulai 07.00 sampai 19.00', () => {
    const hours = startHourOptions();
    assert.equal(hours[0], 7);
    assert.equal(hours.at(-1), 19);
    assert.equal(hours.length, 13);
  });

  it('jam selesai 1–4 jam setelah mulai dan tidak lewat 20.00', () => {
    assert.deepEqual(endHourOptions(8), [9, 10, 11, 12]);
    assert.deepEqual(endHourOptions(18), [19, 20]);
    assert.deepEqual(endHourOptions(19), [20]);
  });

  it('jam selesai bawaan dua jam, dipotong di 20.00', () => {
    assert.equal(defaultEndHour(8), 10);
    assert.equal(defaultEndHour(19), 20);
  });

  it('label jam bulat memakai titik', () => {
    assert.equal(formatHourLabel(7), '07.00');
    assert.equal(formatHourLabel(20), '20.00');
  });

  it('jam tersimpan di luar blok tidak dipilih otomatis', () => {
    const options = startHourOptions();
    assert.equal(blockHourOf(at(9), options), 9);
    assert.equal(blockHourOf(at(9, 31), options), null);
    assert.equal(blockHourOf(at(6), options), null);
  });
});

describe('grid blok jam sesi', () => {
  it('occupiedHourBlocks hanya menandai jam terisi pada lab dan hari yang sama', () => {
    const occupied = occupiedHourBlocks(
      [
        session('s1', 9, 11),
        session('s2', 15, 16, { labId: 'lab-b', lab: 'Lab B' }),
        session('s3', 17, 18, { status: 'cancelled' }),
        session('s4', 18, 19, {
          startsAt: at(18, 0, 27).toISOString(),
          endsAt: at(19, 0, 27).toISOString(),
        }),
        session('s5', 12, 13, { startsAt: at(12, 0, 27).toISOString() }),
      ],
      at(10),
      { id: 'lab-a', name: 'Lab A' },
    );
    assert.deepEqual(
      [...occupied].sort((a, b) => a - b),
      [9, 10],
    );
  });

  it('occupiedHourBlocks mengecualikan sesi yang sedang diedit', () => {
    const occupied = occupiedHourBlocks(
      [session('edit', 9, 11)],
      at(10),
      { id: 'lab-a', name: 'Lab A' },
      'edit',
    );
    assert.equal(occupied.size, 0);
  });

  it('occupiedHourBlocks mengenali lab lama tanpa labId dari labelnya', () => {
    const occupied = occupiedHourBlocks(
      [session('legacy', 9, 10, { labId: undefined })],
      at(10),
      { id: 'lab-a', name: 'lab a' },
    );
    assert.deepEqual([...occupied], [9]);
  });

  it('firstFreeHourBlock memilih rentang bebas pertama dan memotong di 20.00', () => {
    const occupied = new Set([9, 10]);
    assert.deepEqual(firstFreeHourBlock(occupied, 9), {
      startHour: 7,
      endHour: 9,
    });
    assert.deepEqual(firstFreeHourBlock(new Set<number>(), 19, 4), {
      startHour: 19,
      endHour: 20,
    });
    assert.deepEqual(firstFreeHourBlock(new Set([7, 8]), 7, 1), {
      startHour: 9,
      endHour: 10,
    });
  });

  it('nextHourBlockSelection mengikuti aturan pilihan grid', () => {
    const occupied = new Set([9]);
    assert.deepEqual(nextHourBlockSelection(12, null, null, occupied), {
      startHour: 12,
      endHour: 13,
    });
    assert.deepEqual(nextHourBlockSelection(12, 12, 14, occupied), {
      startHour: 12,
      endHour: 13,
    });
    assert.deepEqual(nextHourBlockSelection(14, 12, 13, occupied), {
      startHour: 12,
      endHour: 15,
    });
    assert.deepEqual(nextHourBlockSelection(9, 12, 13, occupied), null);
    assert.deepEqual(nextHourBlockSelection(19, 7, 8, occupied), {
      startHour: 19,
      endHour: 20,
    });
  });
});

describe('validateSessionTimeBlock (#69)', () => {
  it('menerima blok jam bulat yang sah, termasuk batas 07.00 dan 20.00', () => {
    assert.equal(reason(at(7), at(8)), 'ok');
    assert.equal(reason(at(16), at(20)), 'ok');
    assert.equal(reason(at(9), at(11)), 'ok');
  });

  it('menolak menit selain 00', () => {
    assert.equal(reason(at(9, 31), at(11)), 'not_whole_hour');
    assert.equal(reason(at(9), at(10, 37)), 'not_whole_hour');
    assert.equal(reason(at(19, 36), at(20)), 'not_whole_hour');
  });

  it('menolak di luar 07.00–20.00', () => {
    assert.equal(reason(at(6), at(8)), 'outside_hours');
    assert.equal(reason(at(18), at(21)), 'outside_hours');
  });

  it('menolak durasi di bawah 1 jam atau di atas 4 jam', () => {
    assert.equal(reason(at(9), at(9)), 'too_short');
    assert.equal(reason(at(10), at(9)), 'too_short');
    assert.equal(reason(at(8), at(13)), 'too_long');
  });

  it('menolak sesi yang melewati hari', () => {
    assert.equal(reason(at(19), at(9, 0, 27)), 'too_long');
    assert.equal(
      reason(new Date(2026, 10, 26, 22), new Date(2026, 10, 27, 0)),
      'different_day',
    );
  });

  it('menolak waktu tidak valid', () => {
    assert.equal(reason(new Date('x'), at(9)), 'invalid_time');
  });
});
