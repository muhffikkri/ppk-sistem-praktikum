/**
 * Bacaan dashboard Aslab (SRS-4.12–4.14). Satu Aslab mengelola semua kelas
 * (proses bisnis asumsi 3), jadi lab dan kelas dibaca seluruhnya (koleksi
 * kecil), sesi dibatasi rentang tanggal, dan denda dibatasi daftar lab.
 */
import {
  collection,
  getDocs,
  orderBy,
  query,
  where,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import type { Lab } from '../../domain/geoTypes';
import type { Fine, PracticalClass, Session } from '../../domain/types';
import { db } from '../firebase';
import { chunkIds } from './batching';
import { normalizeFine } from './fineSubscriptionService';
import { normalizeLab } from './labService';
import { normalizePracticalClass } from './normalize';
import { logServiceError, summarizeIds } from './serviceLog';

function errorMessage(
  e: unknown,
  fallback: string,
  context: { service: string; operation: string; scope: string },
): string {
  logServiceError({ ...context, error: e });

  const code =
    typeof e === 'object' && e !== null && 'code' in e
      ? String((e as { code?: unknown }).code)
      : '';
  if (code === 'permission-denied') {
    return 'Akses ditolak. Pastikan akun Anda terdaftar sebagai Aslab.';
  }
  if (code === 'unavailable') return 'Koneksi bermasalah. Coba lagi.';
  return fallback;
}

async function fetchAll<T>(
  operation: string,
  queries: Query<DocumentData>[],
  toItem: (doc: QueryDocumentSnapshot<DocumentData>) => T,
  fallbackError: string,
  scope = '-',
): Promise<T[]> {
  try {
    const snaps = await Promise.all(queries.map((q) => getDocs(q)));
    return snaps.flatMap((snap) => snap.docs.map(toItem));
  } catch (e) {
    throw new Error(
      errorMessage(e, fallbackError, {
        service: 'labDashboardService',
        operation,
        scope,
      }),
    );
  }
}

const toSession = (d: QueryDocumentSnapshot<DocumentData>) =>
  ({ id: d.id, ...d.data() }) as Session;

export function fetchAllLabs(): Promise<Lab[]> {
  return fetchAll(
    'fetchAllLabs',
    [collection(db, 'labs')],
    (d) => normalizeLab(d.id, d.data()),
    'Gagal memuat laboratorium.',
  );
}

export function fetchAllClasses(): Promise<PracticalClass[]> {
  return fetchAll(
    'fetchAllClasses',
    [collection(db, 'classes')],
    (d) => normalizePracticalClass(d.id, d.data()),
    'Gagal memuat kelas.',
  );
}

/** Sesi yang dimulai dalam `[fromIso, toIso)`. */
export function fetchSessionsInRange(
  fromIso: string,
  toIso: string,
): Promise<Session[]> {
  return fetchAll(
    'fetchSessionsInRange',
    [
      query(
        collection(db, 'sessions'),
        where('startsAt', '>=', fromIso),
        where('startsAt', '<', toIso),
        orderBy('startsAt', 'asc'),
      ),
    ],
    toSession,
    'Gagal memuat sesi praktikum.',
    `${fromIso}..${toIso}`,
  );
}

/** Tagihan denda pada daftar lab (SRS-4.14); `in` dipecah per 30 ID. */
export function fetchFinesForLabs(labIds: readonly string[]): Promise<Fine[]> {
  return fetchAll(
    'fetchFinesForLabs',
    chunkIds(labIds).map((chunk) =>
      query(collection(db, 'fines'), where('labId', 'in', chunk)),
    ),
    (d) => normalizeFine(d.id, d.data()),
    'Gagal memuat riwayat keuangan.',
    summarizeIds(labIds),
  );
}
