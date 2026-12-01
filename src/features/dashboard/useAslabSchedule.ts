import { useMemo } from 'react';

import {
  buildAslabSchedule,
  type AslabScheduleFilter,
  type AslabScheduleSummary,
} from '../../domain/aslabScheduleRules';
import { useMinuteClock } from '../../shared/time/useMinuteClock';
import { useAslabDashboard } from './useAslabDashboard';

export type AslabScheduleViewModel = {
  summary: AslabScheduleSummary;
  hasScope: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  retry: () => void;
  refresh: () => void;
};

/**
 * Jadwal Aslab memakai listener yang sama dengan dashboard agar tidak ada
 * langganan Firestore kedua untuk lab, kelas, dan sesi.
 */
export function useAslabSchedule(
  filter: AslabScheduleFilter,
): AslabScheduleViewModel {
  const dashboard = useAslabDashboard('month', 0);
  const now = useMinuteClock();
  // Renggangkan rentang sekali per hari; filterRelatif dihitung domain.
  const dayKey = now.toDateString();
  const summary = useMemo(
    () =>
      buildAslabSchedule({
        labs: dashboard.labs,
        classes: dashboard.classes,
        sessions: dashboard.sessions,
        now,
        filter,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dashboard.labs, dashboard.classes, dashboard.sessions, filter, dayKey],
  );

  return {
    summary,
    hasScope: dashboard.hasScope,
    loading: dashboard.loading || dashboard.periodLoading,
    refreshing: dashboard.refreshing,
    error: dashboard.error,
    retry: dashboard.retry,
    refresh: dashboard.refresh,
  };
}
