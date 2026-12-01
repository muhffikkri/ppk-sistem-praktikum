import type { AsyncActionResult, PunctualityStatus } from '../../domain/types';
import { callServerAction } from './serverAction';
import { sessionServerFailure } from './sessionServerResult';

/** Satu Praktikan di satu sesi, dengan alasan wajib dari Asprak. */
export type RosterActionInput = {
  sessionId: string;
  studentId: string;
  reason: string;
};

async function run(
  path: string,
  body: Record<string, unknown>,
): Promise<AsyncActionResult> {
  try {
    await callServerAction(path, body);
    return { ok: true };
  } catch (error) {
    return sessionServerFailure(error) as AsyncActionResult;
  }
}

/** Absen manual selama sesi dibuka; status dari jam saat diabsenkan. */
export function manualCheckIn(input: RosterActionInput) {
  return run('/manualCheckIn', input);
}

/** Batalkan absen; denda keterlambatannya ikut dibebaskan worker. */
export function cancelAttendance(input: RosterActionInput) {
  return run('/cancelAttendance', input);
}

/** Koreksi tepat waktu ↔ terlambat; worker menyesuaikan denda. */
export function correctAttendance(
  input: RosterActionInput & { punctuality: PunctualityStatus },
) {
  return run('/correctAttendance', input);
}

/** Izin manual langsung disetujui, sampai 1×24 jam setelah sesi. */
export function createManualLeave(input: RosterActionInput) {
  return run('/createManualLeave', input);
}
