import type { SessionStatus } from './types';

/** Satu semester ke belakang: rekap kehadiran semester berjalan tetap utuh. */
export const SESSION_LOOKBACK_DAYS = 180;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Hanya sesi yang pernah dibuka yang bisa punya dokumen absen. */
const STATUSES_WITH_ATTENDANCE: ReadonlySet<SessionStatus> = new Set([
  'open',
  'closed',
]);

/**
 * Batas bawah `startsAt` untuk listener sesi, dibulatkan ke awal hari UTC
 * agar kunci effect stabil sepanjang hari dan listener tidak dibuka ulang.
 */
export function sessionWindowStartIso(nowMs: number): string {
  const start = new Date(nowMs - SESSION_LOOKBACK_DAYS * DAY_MS);
  start.setUTCHours(0, 0, 0, 0);
  return start.toISOString();
}

export function canHaveAttendance(status: SessionStatus): boolean {
  return STATUSES_WITH_ATTENDANCE.has(status);
}
