import type { PunctualityStatus, Session } from './types';

/** Toleransi kelas default (menit) bila Aslab belum mengaturnya. */
export const DEFAULT_TOLERANCE_MINUTES = 15;
/** Batas atas toleransi yang boleh diatur Aslab per kelas (proses bisnis asumsi 25). */
export const MAX_TOLERANCE_MINUTES = 30;

const MINUTE_MS = 60 * 1000;

export type PunctualityEvaluation = {
  isLate: boolean;
  status: PunctualityStatus;
  deadlineIso: string;
  minutesLate: number;
};

/** Toleransi yang sah: bilangan bulat 0–30. Nilai lain (data lama/rusak) jadi default. */
export function normalizeToleranceMinutes(value: unknown): number {
  return Number.isInteger(value) &&
    (value as number) >= 0 &&
    (value as number) <= MAX_TOLERANCE_MINUTES
    ? (value as number)
    : DEFAULT_TOLERANCE_MINUTES;
}

/** Isian form toleransi: bilangan bulat 0–30, atau null bila tidak sah. */
export function parseToleranceInput(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,2}$/.test(trimmed)) return null;
  const minutes = Number(trimmed);
  return minutes <= MAX_TOLERANCE_MINUTES ? minutes : null;
}

/**
 * Batas tepat waktu =(yang lebih akhir antara jam jadwal dan jam sesi dibuka)
 * + toleransi (proses bisnis asumsi 26). Membuka lebih awal tidak memperpendek
 * batas; membuka terlambat menggesernya.
 */
export function calculateToleranceDeadline(
  startsAtIso: string,
  openedAtIso: string | null | undefined,
  toleranceMinutes: number,
): string {
  const startsMs = Date.parse(startsAtIso);
  const openedMs = openedAtIso ? Date.parse(openedAtIso) : Number.NaN;
  const baseMs = Number.isFinite(openedMs)
    ? Math.max(startsMs, openedMs)
    : startsMs;
  return new Date(
    baseMs + normalizeToleranceMinutes(toleranceMinutes) * MINUTE_MS,
  ).toISOString();
}

/** Menilai absen terhadap batas tepat waktu sesi; menit terlambat dibulatkan ke atas. */
export function evaluateAttendancePunctuality(
  session: Pick<Session, 'startsAt' | 'openedAt' | 'toleranceMinutes'>,
  checkedInAtIso: string,
): PunctualityEvaluation {
  const deadlineIso = calculateToleranceDeadline(
    session.startsAt,
    session.openedAt,
    normalizeToleranceMinutes(session.toleranceMinutes),
  );
  const lateMs = Date.parse(checkedInAtIso) - Date.parse(deadlineIso);

  if (lateMs <= 0) {
    return { isLate: false, status: 'ontime', deadlineIso, minutesLate: 0 };
  }
  return {
    isLate: true,
    status: 'late',
    deadlineIso,
    minutesLate: Math.max(1, Math.ceil(lateMs / MINUTE_MS)),
  };
}

/**
 * Toleransi yang berlaku untuk sesi: sebelum dibuka masih mengikuti kelas
 * (perubahan Aslab berlaku untuk sesi yang belum dibuka), setelah dibuka
 * memakai salinan di sesi.
 */
export function effectiveToleranceMinutes(
  session: Pick<Session, 'status' | 'toleranceMinutes'>,
  classToleranceMinutes: number | undefined,
): number {
  return normalizeToleranceMinutes(
    session.status === 'scheduled' && classToleranceMinutes !== undefined
      ? classToleranceMinutes
      : session.toleranceMinutes,
  );
}
