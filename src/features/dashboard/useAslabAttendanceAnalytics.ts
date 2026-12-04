import { useCallback, useEffect, useMemo, useState } from 'react';

import type { AslabAttendanceAnalytics } from '../../domain/aslabAnalyticsTypes';
import {
  periodRange,
  type DashboardPeriod,
  type PeriodRange,
} from '../../domain/labDashboardRules';
import { fetchAslabAttendanceAnalytics } from '../../services/sessionServer/aslabAnalytics';
import { SessionServerError } from '../../services/sessionServer/sessionServerResult';
import { useMinuteClock } from '../../shared/time/useMinuteClock';

const ALL_RANGES_DAYS = [
  { past: 150, future: 30 },
  { past: 45, future: 15 },
  { past: 23, future: 7 },
] as const;

function boundedAllRange(
  pastDays: number,
  futureDays: number,
): { fromIso: string; toIso: string } {
  const base = new Date();
  const start = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() - pastDays,
  );
  const end = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + futureDays,
  );
  return { fromIso: start.toISOString(), toIso: end.toISOString() };
}

type Result = {
  key: string;
  data: AslabAttendanceAnalytics | null;
  error: string | null;
};

export type AslabAttendanceViewModel = {
  data: AslabAttendanceAnalytics | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  range: PeriodRange;
  retry: () => void;
  refresh: () => void;
};

/**
 * Satu permintaan per periode; tidak membuka listener attendance di klien.
 * `loading` dan `error` diturunkan dari kunci permintaan aktif sehingga efek
 * hanya menulis state di callback async.
 */
export function useAslabAttendanceAnalytics(
  period: DashboardPeriod,
  offset: number,
): AslabAttendanceViewModel {
  const now = useMinuteClock();
  const dayKey = now.toDateString();
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const range = useMemo(
    () => periodRange(period, offset),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [period, offset, dayKey],
  );
  // Server `/getAslabAttendanceAnalytics` membatasi rentang hari; untuk mode
  // 'all' gunakan rentang 180 hari dengan cadangan bertahap bila ditolak server.
  const apiRange = useMemo(
    () =>
      period === 'all'
        ? boundedAllRange(ALL_RANGES_DAYS[0].past, ALL_RANGES_DAYS[0].future)
        : {
            fromIso: range.start.toISOString(),
            toIso: range.end.toISOString(),
          },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [period, dayKey, range],
  );
  const { fromIso, toIso } = apiRange;
  const key = `${period}|${fromIso}|${toIso}|${attempt}`;
  const active = result?.key === key ? result : null;

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (period !== 'all') {
        return fetchAslabAttendanceAnalytics(fromIso, toIso);
      }

      let lastError: unknown;
      for (const windowDays of ALL_RANGES_DAYS) {
        const candidate =
          windowDays === ALL_RANGES_DAYS[0]
            ? { fromIso, toIso }
            : boundedAllRange(windowDays.past, windowDays.future);
        try {
          return await fetchAslabAttendanceAnalytics(
            candidate.fromIso,
            candidate.toIso,
          );
        } catch (e: unknown) {
          lastError = e;
          if (
            !(e instanceof SessionServerError) ||
            (e.status !== 400 && e.status !== 422)
          ) {
            throw e;
          }
        }
      }
      throw lastError;
    };

    load()
      .then((data) => {
        if (mounted) {
          setResult({ key, data, error: null });
          setRefreshing(false);
        }
      })
      .catch((e: unknown) => {
        if (mounted) {
          setResult({
            key,
            data: null,
            error:
              e instanceof Error ? e.message : 'Rekap presensi gagal dimuat.',
          });
          setRefreshing(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [period, dayKey, fromIso, toIso, key]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const refresh = useCallback(() => {
    setRefreshing(true);
    setAttempt((value) => value + 1);
  }, []);
  return {
    data: active?.data ?? (refreshing ? (result?.data ?? null) : null),
    loading: !active && !refreshing,
    refreshing,
    error: active?.error ?? null,
    range,
    retry,
    refresh,
  };
}
