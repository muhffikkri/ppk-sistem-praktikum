import type {
  AslabAttendanceAnalytics,
  AslabAttendanceRoster,
} from '../../domain/aslabAnalyticsTypes';
import { callServerAction } from './serverAction';

/** Rekap presensi Aslab dibaca lewat server karena rules menolak akses klien. */
export function fetchAslabAttendanceAnalytics(
  courseIds: readonly string[],
  fromIso: string,
  toIso: string,
): Promise<AslabAttendanceAnalytics> {
  return callServerAction<AslabAttendanceAnalytics>(
    '/getAslabAttendanceAnalytics',
    { courseIds: [...courseIds], fromIso, toIso },
  );
}

export function fetchAslabAttendanceRoster(
  sessionId: string,
): Promise<AslabAttendanceRoster> {
  return callServerAction<AslabAttendanceRoster>('/getAslabAttendanceRoster', {
    sessionId,
  });
}
