import type { AttendanceRecord, LeaveRequest, Session } from './types';
import { isFinishedSession } from './sessionRules';

/** Izin hanya bisa diajukan sebelum sesi selesai. */
export function canSubmitLeave(
  session: Session | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!session || isFinishedSession(session)) return false;
  const ends = session.endsAtMs ?? Date.parse(session.endsAt);
  return Number.isFinite(ends) && nowMs <= ends;
}

/**
 * Izin yang masih menunggu tidak memblokir presensi: praktikan bisa hadir
 * meski sudah mengajukan izin. Hanya izin yang disetujui yang memblokir.
 */
export function isLeaveBlockingCheckIn(
  leave: LeaveRequest | undefined,
): boolean {
  return leave?.status === 'approved';
}

/** Asprak memutuskan izin paling lambat 1×24 jam setelah sesi (asumsi 36). */
export const LEAVE_DECISION_MS = 24 * 60 * 60 * 1000;

export function isLeaveDecisionOpen(
  session: Session | undefined,
  nowMs: number = Date.now(),
): boolean {
  const ends = session?.endsAtMs ?? Date.parse(session?.endsAt ?? '');
  return Number.isFinite(ends) && nowMs <= ends + LEAVE_DECISION_MS;
}

/** Hanya izin yang dibatalkan sendiri oleh Praktikan boleh diajukan ulang. */
export function canResubmitLeave(leave: LeaveRequest | undefined): boolean {
  return leave?.status === 'cancelled' && leave.cancelledBy === 'student';
}

/** Praktikan membatalkan izinnya sendiri selama masih menunggu. */
export function canCancelLeave(leave: LeaveRequest | undefined): boolean {
  return leave?.status === 'pending';
}

/**
 * Pengajuan izin hanya tersedia bila sesi masih memungkinkan, praktikan belum
 * hadir, dan belum ada izin untuk sesi itu (kecuali yang ia batalkan sendiri).
 * Izin ditolak bersifat final.
 */
export function canRequestLeave(
  session: Session | undefined,
  attendance: AttendanceRecord | undefined,
  leave: LeaveRequest | undefined,
  nowMs: number = Date.now(),
): boolean {
  return (
    canSubmitLeave(session, nowMs) &&
    !attendance &&
    (!leave || canResubmitLeave(leave))
  );
}
