import { useCallback, useEffect, useState } from 'react';

import type { AslabAttendanceRoster } from '../../domain/aslabAnalyticsTypes';
import { fetchAslabAttendanceRoster } from '../../services/sessionServer/aslabAnalytics';

type Result = {
  key: string;
  data: AslabAttendanceRoster | null;
  error: string | null;
};

export type AslabRosterViewModel = {
  data: AslabAttendanceRoster | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
};

export function useAslabAttendanceRoster(
  sessionId: string,
): AslabRosterViewModel {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const key = `${sessionId}|${attempt}`;
  const active = result?.key === key ? result : null;

  useEffect(() => {
    let mounted = true;
    fetchAslabAttendanceRoster(sessionId)
      .then((data) => {
        if (mounted) setResult({ key, data, error: null });
      })
      .catch((e: unknown) => {
        if (mounted) {
          setResult({
            key,
            data: null,
            error: e instanceof Error ? e.message : 'Rekap sesi gagal dimuat.',
          });
        }
      });
    return () => {
      mounted = false;
    };
  }, [sessionId, key]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return {
    data: active?.data ?? null,
    loading: !active,
    error: active?.error ?? null,
    retry,
  };
}
