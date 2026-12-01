import type { AsyncActionResult } from '../../domain/types';
import { callServerAction } from './serverAction';
import { sessionServerFailure } from './sessionServerResult';

/** Satu pertemuan yang dikirim ke worker; waktu dalam ISO 8601 UTC. */
export type MeetingInput = {
  startsAt: string;
  endsAt: string;
  labId?: string;
};

export type SchedulePatternInput = {
  classId: string;
  labId?: string;
  /** YYYY-MM-DD (WIB); harinya menjadi hari pola. */
  firstDate: string;
  startHour: number;
  endHour: number;
  meetingCount: number;
};

export type SchedulePatternResult = {
  patternId: string;
  created: string[];
  rejected: { meetingNumber: number; startsAt: string; message: string }[];
};

async function run<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<AsyncActionResult<T>> {
  try {
    const data = await callServerAction<T>(path, body);
    return { ok: true, data } as AsyncActionResult<T>;
  } catch (error) {
    return sessionServerFailure(error) as AsyncActionResult<T>;
  }
}

/** Aslab membuat pola mingguan; worker menolak pertemuan yang bentrok. */
export function createSchedulePattern(input: SchedulePatternInput) {
  return run<SchedulePatternResult>('/createSchedulePattern', input);
}

/** Geser satu pertemuan, paling lambat 1 jam sebelum jadwal lama. */
export function rescheduleSession(sessionId: string, meeting: MeetingInput) {
  return run<{ sessionId: string }>('/rescheduleSession', {
    sessionId,
    ...meeting,
  });
}

/** Satu sesi pengganti untuk pertemuan yang dibatalkan atau terlewat. */
export function createReplacementSession(
  originalSessionId: string,
  meeting: MeetingInput,
) {
  return run<{ sessionId: string }>('/createReplacementSession', {
    sessionId: originalSessionId,
    ...meeting,
  });
}
