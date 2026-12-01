import type { AsyncActionResult } from '../../domain/types';
import { callServerAction } from './serverAction';
import { sessionServerFailure } from './sessionServerResult';

/** Hasil penempatan: yang belum mendaftar menunggu sampai registrasi (asumsi 12). */
export type PlacementResult = {
  placed: number;
  pending: number;
  invalid: string[];
};

export type PlacementRequest =
  { identifiers: string[] } | { studentClass: string; cohort: number };

export type InviteResult = {
  invited: string[];
  alreadyInvited: number;
  invalid: string[];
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

/** Aslab menempatkan Praktikan lewat daftar email/NIM atau kelas kuliah + angkatan. */
export function placeStudents(classId: string, request: PlacementRequest) {
  return run<PlacementResult>('/placeStudents', { classId, ...request });
}

/** Praktikan baru mengambil penempatan yang menunggu atas email/NIM-nya. */
export function claimPendingPlacements() {
  return run<{ classIds: string[] }>('/claimPlacements', {});
}

/** Aslab mengundang banyak Asprak sekaligus lewat email (asumsi 5). */
export function inviteAssistants(emails: string[]) {
  return run<InviteResult>('/inviteAssistants', { emails });
}

/** Ringkasan Indonesia untuk hasil penempatan. */
export function placementMessage(result: PlacementResult): string {
  const parts: string[] = [];
  if (result.placed) parts.push(`${result.placed} ditempatkan`);
  if (result.pending) parts.push(`${result.pending} menunggu registrasi`);
  if (result.invalid.length) parts.push(`${result.invalid.length} tidak valid`);
  return parts.length
    ? `${parts.join(', ')}.`
    : 'Tidak ada Praktikan yang cocok.';
}
