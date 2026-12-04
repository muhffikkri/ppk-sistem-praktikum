import type { AslabAttendanceTrend } from './aslabAnalyticsTypes';
import type { DashboardPeriod, PeriodRange } from './labDashboardRules';

export type ChartBucket = {
  key: string;
  label: string;
  ontime: number;
  late: number;
  excused: number;
  absent: number;
};

const MAX_ALL_BARS = 10;
const DAYS_IN_WEEK = 7;
const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDayKey(dayKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey.trim());
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function shortDayMonth(date: Date): string {
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

/**
 * Mengelompokkan tren kehadiran harian menjadi bar grafik sesuai filter periode:
 * - `day`: 1 bar tanggal terpilih
 * - `week`: 7 bar (`Sen`–`Min`)
 * - `month`: 4–5 bar mingguan (`M1`–`M4`/`M5`) sesuai jumlah hari bulan tersebut
 * - `all`: maksimal 10 hari aktif terbaru
 */
export function buildAttendanceChartBuckets(
  trend: readonly AslabAttendanceTrend[],
  period: DashboardPeriod,
  range: PeriodRange,
): ChartBucket[] {
  if (trend.length === 0) return [];

  if (period === 'week') {
    const byDay = new Map<string, AslabAttendanceTrend>();
    for (const item of trend) {
      byDay.set(item.day, item);
    }

    const buckets: ChartBucket[] = [];
    for (let i = 0; i < DAYS_IN_WEEK; i++) {
      const date = new Date(
        range.start.getFullYear(),
        range.start.getMonth(),
        range.start.getDate() + i,
      );
      const key = toLocalDayKey(date);
      const hit = byDay.get(key);
      buckets.push({
        key,
        label: WEEKDAY_LABELS[date.getDay()],
        ontime: hit?.ontime ?? 0,
        late: hit?.late ?? 0,
        excused: hit?.excused ?? 0,
        absent: hit?.absent ?? 0,
      });
    }
    return buckets;
  }

  if (period === 'month') {
    const year = range.start.getFullYear();
    const month = range.start.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const weekCount = Math.ceil(daysInMonth / DAYS_IN_WEEK);
    const buckets: ChartBucket[] = Array.from(
      { length: weekCount },
      (_, idx) => ({
        key: `${year}-${month + 1}-w${idx + 1}`,
        label: `M${idx + 1}`,
        ontime: 0,
        late: 0,
        excused: 0,
        absent: 0,
      }),
    );

    for (const item of trend) {
      const parsed = parseDayKey(item.day);
      if (!parsed) continue;
      if (parsed.getFullYear() !== year || parsed.getMonth() !== month) continue;
      const idx = Math.min(
        weekCount - 1,
        Math.floor((parsed.getDate() - 1) / DAYS_IN_WEEK),
      );
      buckets[idx].ontime += item.ontime;
      buckets[idx].late += item.late;
      buckets[idx].excused += item.excused;
      buckets[idx].absent += item.absent;
    }
    return buckets;
  }

  const visible =
    period === 'all' && trend.length > MAX_ALL_BARS
      ? trend.slice(-MAX_ALL_BARS)
      : trend;

  return visible.map((item) => {
    const parsed = parseDayKey(item.day);
    return {
      key: item.day,
      label: parsed ? shortDayMonth(parsed) : item.day,
      ontime: item.ontime,
      late: item.late,
      excused: item.excused,
      absent: item.absent,
    };
  });
}
