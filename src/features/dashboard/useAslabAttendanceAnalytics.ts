import { useCallback, useEffect, useMemo, useState } from 'react';

import type { AslabAttendanceAnalytics } from '../../domain/aslabAnalyticsTypes';
import {
  periodRange,
  type DashboardPeriod,
  type PeriodRange,
} from '../../domain/labDashboardRules';
import { fetchAslabAttendanceAnalytics } from '../../services/sessionServer/aslabAnalytics';
import { useMinuteClock } from '../../shared/time/useMinuteClock';
import { useCourseIds } from './useAslabDashboard';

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
  hasScope: boolean;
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
  const courseIds = useCourseIds();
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
  const fromIso = range.start.toISOString();
  const toIso = range.end.toISOString();
  const courseKey = courseIds.join('|');
  const key = `${courseKey}|${fromIso}|${toIso}|${attempt}`;
  const active = result?.key === key ? result : null;

  useEffect(() => {
    if (!courseKey) return;
    let mounted = true;
    fetchAslabAttendanceAnalytics(courseKey.split('|'), fromIso, toIso)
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
  }, [courseKey, fromIso, toIso, key]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const refresh = useCallback(() => {
    setRefreshing(true);
    setAttempt((value) => value + 1);
  }, []);
  return {
    data: active?.data ?? (refreshing ? (result?.data ?? null) : null),
    loading: Boolean(courseKey) && !active && !refreshing,
    refreshing,
    error: active?.error ?? null,
    hasScope: Boolean(courseKey),
    range,
    retry,
    refresh,
  };
}
