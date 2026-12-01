import { useCallback, useEffect, useMemo, useState } from 'react';

import type { Lab } from '../../domain/geoTypes';
import {
  buildLabDashboard,
  mergeById,
  periodRange,
  type DashboardPeriod,
  type LabDashboardSummary,
  type PeriodRange,
} from '../../domain/labDashboardRules';
import type { PracticalClass, Session } from '../../domain/types';
import {
  fetchClassesForCourses,
  fetchLabsForCourses,
  fetchSessionsForCourses,
} from '../../services/firestore/labDashboardService';
import { useAuth } from '../../state';
import { useMinuteClock } from '../../shared/time/useMinuteClock';

/** Jendela sesi "saat ini": awal hari ini sampai lima minggu ke depan. */
const CURRENT_WINDOW_DAYS = 35;

type Keyed<T> = { key: string; items: T[] };

const labsCache = new Map<string, Lab[]>();
const classesCache = new Map<string, PracticalClass[]>();
const sessionsCache = new Map<string, Session[]>();

export type AslabDashboardViewModel = {
  hasScope: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  /** Data periode terpilih sedang dimuat ulang setelah filter berubah. */
  periodLoading: boolean;
  range: PeriodRange;
  summary: LabDashboardSummary;
  courseIds: string[];
  labs: Lab[];
  classes: PracticalClass[];
  /** Sesi gabungan dari jendela berjalan dan periode terpilih (tanpa duplikat). */
  sessions: Session[];
  now: Date;
  retry: () => void;
  refresh: () => void;
};

export function useCourseIds(): string[] {
  const { user } = useAuth();
  // Kunci string menjaga referensi array tetap stabil antar-render profil.
  const key = [...(user?.managedCourseIds ?? [])]
    .filter(Boolean)
    .sort()
    .join('|');
  return useMemo(() => (key ? key.split('|') : []), [key]);
}

/**
 * Menggabungkan listener lab, kelas, dan sesi dalam cakupan Aslab.
 * Sesi periode dan sesi "saat ini" diambil terpisah agar mengganti filter
 * tidak memutus status lab yang sedang berlangsung.
 */
export function useAslabDashboard(
  period: DashboardPeriod,
  offset: number,
): AslabDashboardViewModel {
  const courseIds = useCourseIds();
  const courseKey = courseIds.join('|');
  const now = useMinuteClock();
  const dayKey = now.toDateString();
  const [attempt, setAttempt] = useState(0);
  const [refreshAttempt, setRefreshAttempt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [labs, setLabs] = useState<Keyed<Lab> | null>(null);
  const [classes, setClasses] = useState<Keyed<PracticalClass> | null>(null);
  const [current, setCurrent] = useState<Keyed<Session> | null>(null);
  const [periodData, setPeriodData] = useState<Keyed<Session> | null>(null);

  // `dayKey` menggeser rentang saat tengah malam terlewati.
  const range = useMemo(
    () => periodRange(period, offset),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [period, offset, dayKey],
  );
  const periodKey = `${range.start.toISOString()}|${range.end.toISOString()}`;
  const periodCacheKey = `${courseKey}|${periodKey}`;

  const currentWindow = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + CURRENT_WINDOW_DAYS);
    return { from: start.toISOString(), to: end.toISOString() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey]);
  const currentKey = `${currentWindow.from}|${currentWindow.to}`;
  const currentCacheKey = `${courseKey}|${currentKey}`;

  const onError = useCallback((cause: unknown) => {
    setError(
      cause instanceof Error ? cause.message : 'Gagal memuat data dashboard.',
    );
    setRefreshAttempt(null);
  }, []);

  const labsFetchKey = `${courseKey}#${attempt}`;
  useEffect(() => {
    if (labsCache.has(courseKey) && classesCache.has(courseKey)) return;

    let cancelled = false;
    Promise.all([
      fetchLabsForCourses(courseIds),
      fetchClassesForCourses(courseIds),
    ])
      .then(([nextLabs, nextClasses]) => {
        if (cancelled) return;
        labsCache.set(courseKey, nextLabs);
        classesCache.set(courseKey, nextClasses);
        setLabs({ key: labsFetchKey, items: nextLabs });
        setClasses({ key: labsFetchKey, items: nextClasses });
      })
      .catch((cause) => {
        if (!cancelled) onError(cause);
      });
    return () => {
      cancelled = true;
    };
  }, [courseIds, courseKey, labsFetchKey, onError]);

  const currentFetchKey = `${currentCacheKey}#${attempt}`;
  useEffect(() => {
    if (period === 'all' || sessionsCache.has(currentCacheKey)) return;

    let cancelled = false;
    fetchSessionsForCourses(courseIds, currentWindow.from, currentWindow.to)
      .then((items) => {
        if (cancelled) return;
        sessionsCache.set(currentCacheKey, items);
        setCurrent({ key: currentFetchKey, items });
      })
      .catch((cause) => {
        if (!cancelled) onError(cause);
      });
    return () => {
      cancelled = true;
    };
  }, [period, courseIds, currentWindow, currentCacheKey, currentFetchKey, onError]);

  const periodFetchKey = `${periodCacheKey}#${attempt}`;
  useEffect(() => {
    if (sessionsCache.has(periodCacheKey)) return;

    let cancelled = false;
    fetchSessionsForCourses(
      courseIds,
      range.start.toISOString(),
      range.end.toISOString(),
    )
      .then((items) => {
        if (cancelled) return;
        sessionsCache.set(periodCacheKey, items);
        setPeriodData({ key: periodFetchKey, items });
      })
      .catch((cause) => {
        if (!cancelled) onError(cause);
      });
    return () => {
      cancelled = true;
    };
  }, [courseIds, range, periodCacheKey, periodFetchKey, onError]);

  const cachedLabs = labsCache.get(courseKey);
  const cachedClasses = classesCache.get(courseKey);
  const cachedCurrent = sessionsCache.get(currentCacheKey);
  const cachedPeriod = sessionsCache.get(periodCacheKey);

  const labsReady = cachedLabs !== undefined || labs?.key === labsFetchKey;
  const classesReady =
    cachedClasses !== undefined || classes?.key === labsFetchKey;
  const currentReady =
    period === 'all' ||
    cachedCurrent !== undefined ||
    current?.key === currentFetchKey;
  const periodReady =
    cachedPeriod !== undefined || periodData?.key === periodFetchKey;

  const periodSessions = cachedPeriod ?? periodData?.items ?? NO_SESSIONS;
  const currentSessions =
    period === 'all' ? NO_SESSIONS : (cachedCurrent ?? current?.items ?? NO_SESSIONS);
  const labList = cachedLabs ?? labs?.items ?? NO_LABS;
  const classList = cachedClasses ?? classes?.items ?? NO_CLASSES;

  const sessions = useMemo(
    () => mergeById(periodSessions, currentSessions),
    [periodSessions, currentSessions],
  );
  const summary = useMemo(
    () =>
      buildLabDashboard({
        labs: labList,
        classes: classList,
        periodSessions: sessions,
        currentSessions: NO_SESSIONS,
        range,
        now,
      }),
    [labList, classList, sessions, range, now],
  );

  const reload = useCallback(
    (asPullRefresh: boolean) => {
      labsCache.delete(courseKey);
      classesCache.delete(courseKey);
      sessionsCache.delete(currentCacheKey);
      sessionsCache.delete(periodCacheKey);
      setError(null);
      if (asPullRefresh) {
        setRefreshAttempt(attempt + 1);
      } else {
        setRefreshAttempt(null);
        setLabs(null);
        setClasses(null);
        setCurrent(null);
        setPeriodData(null);
      }
      setAttempt((n) => n + 1);
    },
    [attempt, courseKey, currentCacheKey, periodCacheKey],
  );

  const retry = useCallback(() => reload(false), [reload]);
  const refresh = useCallback(() => reload(true), [reload]);
  const refreshing =
    !error &&
    refreshAttempt === attempt &&
    (!labsReady || !classesReady || !currentReady || !periodReady);

  return {
    hasScope: courseIds.length > 0,
    loading:
      !error &&
      !refreshing &&
      (!labsReady ||
        !classesReady ||
        (period === 'all' ? !periodReady : !currentReady)),
    refreshing,
    error,
    periodLoading: !error && !refreshing && !periodReady,
    range,
    summary,
    courseIds,
    labs: labList,
    classes: classList,
    sessions,
    now,
    retry,
    refresh,
  };
}

const NO_SESSIONS: Session[] = [];
const NO_LABS: Lab[] = [];
const NO_CLASSES: PracticalClass[] = [];
