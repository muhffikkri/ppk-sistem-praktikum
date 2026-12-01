import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  buildFineFinance,
  type FineFinanceSummary,
} from '../../domain/fineFinanceRules';
import type { PeriodRange } from '../../domain/labDashboardRules';
import type { Fine } from '../../domain/types';
import { fetchFinesForLabs } from '../../services/firestore/labDashboardService';

export type AslabFinanceViewModel = {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  summary: FineFinanceSummary;
  retry: () => void;
  refresh: () => void;
};

type FineState = { key: string; fines: Fine[] } | null;

const finesCache = new Map<string, Fine[]>();

/**
 * Tagihan denda di lab yang dikelola. Sekali baca dengan cache per daftar lab;
 * mengganti periode hanya menghitung ulang ringkasan tanpa query baru.
 */
export function useAslabFinance(
  labIds: readonly string[],
  range: PeriodRange,
): AslabFinanceViewModel {
  const labKey = [...labIds].sort().join('|');
  const [state, setState] = useState<FineState>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);
  const [refreshAttempt, setRefreshAttempt] = useState<number | null>(null);
  const requestKey = `${labKey}#${attempt}`;

  useEffect(() => {
    if (finesCache.has(labKey)) return;

    let cancelled = false;
    const ids = labKey ? labKey.split('|') : [];
    fetchFinesForLabs(ids)
      .then((fines) => {
        if (cancelled) return;
        finesCache.set(labKey, fines);
        setState({ key: requestKey, fines });
        setError(null);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError({
          key: requestKey,
          message:
            cause instanceof Error
              ? cause.message
              : 'Gagal memuat riwayat keuangan.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [labKey, requestKey]);

  const cached = finesCache.get(labKey);
  const ready = cached !== undefined || state?.key === requestKey;
  const fines = cached ?? state?.fines ?? NO_FINES;
  const summary = useMemo(() => buildFineFinance(fines, range), [fines, range]);
  const reload = useCallback(
    (asPullRefresh: boolean) => {
      finesCache.delete(labKey);
      setError(null);
      setRefreshAttempt(asPullRefresh ? attempt + 1 : null);
      setAttempt((n) => n + 1);
    },
    [attempt, labKey],
  );
  const retry = useCallback(() => reload(false), [reload]);
  const refresh = useCallback(() => reload(true), [reload]);
  const currentError = error?.key === requestKey ? error.message : null;
  const refreshing = !currentError && refreshAttempt === attempt && !ready;

  return {
    loading: !ready && !currentError && !refreshing,
    refreshing,
    error: currentError,
    summary,
    retry,
    refresh,
  };
}

const NO_FINES: Fine[] = [];
