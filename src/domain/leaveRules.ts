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

/**
 * Pengajuan izin hanya tersedia bila sesi masih memungkinkan, praktikan belum
 * hadir, dan belum ada izin untuk sesi itu. Izin ditolak bersifat final.
 */
export function canRequestLeave(
  session: Session | undefined,
  attendance: AttendanceRecord | undefined,
  leave: LeaveRequest | undefined,
  nowMs: number = Date.now(),
): boolean {
  return canSubmitLeave(session, nowMs) && !attendance && !leave;
}
