import assert from 'node:assert/strict';
import test from 'node:test';

import type { AslabAttendanceTrend } from './aslabAnalyticsTypes';
import { buildAttendanceChartBuckets } from './aslabAttendanceTrend';
import { periodRange } from './labDashboardRules';

const SAMPLE_TREND: AslabAttendanceTrend[] = [
  { day: '2026-12-01', ontime: 5, late: 1, excused: 0, absent: 2, present: 6 },
  { day: '2026-12-03', ontime: 3, late: 2, excused: 1, absent: 0, present: 5 },
  { day: '2026-12-10', ontime: 4, late: 0, excused: 0, absent: 1, present: 4 },
  { day: '2026-12-30', ontime: 2, late: 1, excused: 0, absent: 0, present: 3 },
];

test('buildAttendanceChartBuckets: minggu menghasilkan 7 bar Sen–Min', () => {
  const range = periodRange('week', 0, new Date(2026, 11, 2)); // 30 Nov - 7 Des 2026
  const buckets = buildAttendanceChartBuckets(SAMPLE_TREND, 'week', range);

  assert.equal(buckets.length, 7);
  assert.deepEqual(
    buckets.map((b) => b.label),
    ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
  );
  assert.equal(buckets[1].ontime, 5); // Selasa 1 Des
  assert.equal(buckets[3].late, 2); // Kamis 3 Des
  assert.equal(buckets[0].ontime, 0); // Senin kosong
});

test('buildAttendanceChartBuckets: bulan 31 hari menghasilkan 5 bar mingguan M1–M5', () => {
  const range = periodRange('month', 0, new Date(2026, 11, 2)); // Desember 2026 (31 hari)
  const buckets = buildAttendanceChartBuckets(SAMPLE_TREND, 'month', range);

  assert.equal(buckets.length, 5);
  assert.deepEqual(
    buckets.map((b) => b.label),
    ['M1', 'M2', 'M3', 'M4', 'M5'],
  );
  assert.equal(buckets[0].ontime, 8); // 1 Des + 3 Des
  assert.equal(buckets[1].ontime, 4); // 10 Des
  assert.equal(buckets[4].ontime, 2); // 30 Des
});

test('buildAttendanceChartBuckets: Februari non-kabisat (28 hari) menghasilkan 4 bar M1–M4', () => {
  const range = periodRange('month', 0, new Date(2026, 1, 10)); // Februari 2026 (28 hari)
  const febTrend: AslabAttendanceTrend[] = [
    { day: '2026-02-05', ontime: 2, late: 0, excused: 0, absent: 0, present: 2 },
  ];
  const buckets = buildAttendanceChartBuckets(febTrend, 'month', range);

  assert.equal(buckets.length, 4);
  assert.deepEqual(
    buckets.map((b) => b.label),
    ['M1', 'M2', 'M3', 'M4'],
  );
});

test('buildAttendanceChartBuckets: kosong mengembalikan array kosong', () => {
  const range = periodRange('week', 0, new Date(2026, 11, 2));
  assert.deepEqual(buildAttendanceChartBuckets([], 'week', range), []);
});
