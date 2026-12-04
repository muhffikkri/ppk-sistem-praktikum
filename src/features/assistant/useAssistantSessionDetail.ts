import { useCallback, useMemo, useState } from 'react';

import { useTransientState } from '../../shared/navigation/useTransientFeedback';
import {
  buildSessionRosterRecap,
  type SessionRecapResult,
} from '../../domain/sessionRecapRules';
import {
  DEFAULT_TOLERANCE_MINUTES,
  effectiveToleranceMinutes,
} from '../../domain/lateToleranceRules';
import { canOperateSession } from '../../domain/asprakScope';
import { CHECK_IN_EARLY_MS, isWithinOpenWindow } from '../../domain/sessionRules';
import type { AttendanceRecord, Session } from '../../domain/types';
import { useMinuteClock } from '../../shared/time/useMinuteClock';
import { useAssistantSessionsViewModel, useAuth } from '../../state';
import { useAssistantLeaveViewModel } from '../leave/useAssistantLeaveViewModel';
import { formatSessionDate, formatTimeRange } from '../student/formatters';
import { formatClock } from './formatters';

export type AssistantFeedback =
  { kind: 'success'; message: string } | { kind: 'error'; message: string };

type LastAction =
  | { type: 'opened' }
  | { type: 'closed' }
  | { type: 'cancelled' }
  | { type: 'failed'; reason: string };

export type AssistantSessionDetailViewModel = {
  session: Session | undefined;
  attendees: AttendanceRecord[];
  recap: SessionRecapResult;
  /** Toleransi kelas sebelum sesi dibuka, salinan di sesi setelahnya. */
  toleranceMinutes: number;
  canOperate: boolean;
  canOpen: boolean;
  canClose: boolean;
  canEdit: boolean;
  canCancel: boolean;
  statusHint: string;
  feedback: AssistantFeedback | null;
  openSession: () => Promise<void>;
  closeSession: () => Promise<void>;
  cancelSession: (reason: string) => Promise<void>;
  canReplace: boolean;
  dismissFeedback: () => void;
};

const failureMessages: Record<string, string> = {
  session_not_found: 'Sesi tidak ditemukan.',
  invalid_status: 'Aksi tidak sesuai dengan status sesi saat ini.',
  outside_window:
    'Sesi hanya bisa dibuka mulai 15 menit sebelum jadwal sampai waktu selesai.',
  active_session_conflict:
    'Asprak sudah memiliki sesi terbuka. Tutup sesi tersebut sebelum membuka sesi ini.',
  forbidden: 'Kamu bukan asisten pada sesi ini.',
  unauthenticated: 'Sesi login berakhir. Silakan login ulang.',
  server_not_configured: 'Server sesi belum dikonfigurasi.',
  already_checked_in: 'Aksi tidak tersedia untuk sesi ini.',
};

function statusHintFor(session: Session | undefined, nowMs: number): string {
  if (!session) return '';

  switch (session.status) {
    case 'scheduled': {
      if (isWithinOpenWindow(session, nowMs)) {
        return 'Sesi siap dibuka agar praktikan dapat melakukan presensi.';
      }
      const startMs = session.startsAtMs ?? Date.parse(session.startsAt);
      const endMs = session.endsAtMs ?? Date.parse(session.endsAt);
      if (Number.isFinite(endMs) && nowMs > endMs) {
        return `Waktu jadwal sesi ini sudah berakhir (${formatSessionDate(session.startsAt)}, ${formatTimeRange(session.startsAt, session.endsAt)}).`;
      }
      if (Number.isFinite(startMs) && nowMs < startMs - CHECK_IN_EARLY_MS) {
        return `Belum masuk jadwal. Sesi dapat dibuka mulai 15 menit sebelum jadwal (${formatSessionDate(session.startsAt)}, ${formatClock(session.startsAt)}).`;
      }
      return 'Sesi hanya bisa dibuka mulai 15 menit sebelum jadwal sampai waktu selesai.';
    }
    case 'open':
      return 'Sesi sedang terbuka. Tutup sesi bila praktikum telah selesai.';
    case 'closed':
      return 'Sesi sudah ditutup dan tidak bisa dibuka atau dibatalkan lagi.';
    case 'cancelled':
      return 'Sesi dibatalkan. Jadwal tetap terlihat oleh praktikan sebagai dibatalkan.';
    case 'missed':
      return 'Sesi tidak dibuka sampai jam selesai. Buat sesi pengganti untuk pertemuan ini.';
  }
}

function toFeedback(
  action: LastAction | null,
  session: Session | undefined,
): AssistantFeedback | null {
  if (!action) return null;

  if (action.type === 'opened') {
    const time = session?.openedAt
      ? ` pukul ${formatClock(session.openedAt)}`
      : '';
    return { kind: 'success', message: `Sesi dibuka${time}.` };
  }

  if (action.type === 'closed') {
    const time = session?.closedAt
      ? ` pukul ${formatClock(session.closedAt)}`
      : '';
    return { kind: 'success', message: `Sesi ditutup${time}.` };
  }

  if (action.type === 'cancelled') {
    return { kind: 'success', message: 'Sesi dibatalkan.' };
  }

  return {
    kind: 'error',
    message: failureMessages[action.reason] ?? 'Aksi tidak dapat diselesaikan.',
  };
}

/**
 * Satu sumber rekap sesi untuk detail sesi maupun daftar kehadiran asisten:
 * filter izin per sesi dan pembangunan rekap dilakukan di sini saja.
 */
export function useSessionRosterRecap(sessionId: string) {
  const { getSessionById, getAttendanceForSession, getClassById } =
    useAssistantSessionsViewModel();
  const { leaveRequests } = useAssistantLeaveViewModel();

  const session = getSessionById(sessionId);
  const attendees = getAttendanceForSession(sessionId);
  const toleranceMinutes = session
    ? effectiveToleranceMinutes(
        session,
        session.classId
          ? getClassById(session.classId)?.toleranceMinutes
          : undefined,
      )
    : DEFAULT_TOLERANCE_MINUTES;

  const recap = useMemo(
    () =>
      buildSessionRosterRecap({
        participantIds: session?.participantIds ?? [],
        attendees,
        leaves: leaveRequests.filter((l) => l.sessionId === sessionId),
        sessionStartsAt: session?.startsAt,
        sessionOpenedAt: session?.openedAt,
        toleranceMinutes,
      }),
    [
      session?.participantIds,
      session?.startsAt,
      session?.openedAt,
      toleranceMinutes,
      attendees,
      leaveRequests,
      sessionId,
    ],
  );

  return { session, attendees, recap, toleranceMinutes };
}

/**
 * ViewModel layar detail sesi asisten.
 * Membungkus `useAssistantSessionsViewModel` (kontrak bersama) dan menambahkan
 * state presentasi: aksi yang tersedia, petunjuk status, serta feedback aksi.
 */
export function useAssistantSessionDetail(
  sessionId: string,
): AssistantSessionDetailViewModel {
  const { user } = useAuth();
  const canOperate = canOperateSession(user?.role);
  const viewModel = useAssistantSessionsViewModel();
  const { session, attendees, recap, toleranceMinutes } =
    useSessionRosterRecap(sessionId);
  const [lastAction, setLastAction] = useState<LastAction | null>(null);
  const now = useMinuteClock();

  const openSession = async () => {
    const result = await viewModel.openSession(sessionId);
    setLastAction(
      result.ok
        ? { type: 'opened' }
        : { type: 'failed', reason: result.reason },
    );
  };

  const closeSession = async () => {
    const result = await viewModel.closeSession(sessionId);
    setLastAction(
      result.ok
        ? { type: 'closed' }
        : { type: 'failed', reason: result.reason },
    );
  };

  const cancelSession = async (reason: string) => {
    const result = await viewModel.cancelSession(sessionId, reason);
    setLastAction(
      result.ok
        ? { type: 'cancelled' }
        : { type: 'failed', reason: result.reason },
    );
  };

  const isScheduled = session?.status === 'scheduled';
  const canOpen =
    canOperate && isScheduled && session
      ? isWithinOpenWindow(session, now.getTime())
      : false;
  const feedback = toFeedback(lastAction, session);
  const dismissFeedback = useCallback(() => setLastAction(null), []);

  useTransientState({
    pending: feedback !== null,
    revision: feedback,
    clear: dismissFeedback,
  });

  return {
    session,
    attendees,
    recap,
    toleranceMinutes,
    canOperate,
    canOpen,
    canClose: canOperate && session?.status === 'open',
    canEdit: canOperate && isScheduled,
    canCancel: canOperate && isScheduled,
    // Satu pengganti per pertemuan yang dibatalkan atau terlewat (asumsi 19).
    canReplace:
      canOperate &&
      (session?.status === 'cancelled' || session?.status === 'missed') &&
      !session.replacementSessionId,
    statusHint: statusHintFor(session, now.getTime()),
    feedback,
    openSession,
    closeSession,
    cancelSession,
    dismissFeedback,
  };
}
