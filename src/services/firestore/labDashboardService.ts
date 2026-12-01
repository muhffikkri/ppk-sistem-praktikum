/**
 * Listener baca dashboard Aslab (SRS-4.12–4.14).
 *
 * Semua query dibatasi `managedCourseIds` (atau lab turunannya) agar data
 * mata kuliah lain tidak pernah diminta. Daftar ID dipecah per 30 nilai
 * (batas filter `in`) dan hasil tiap potongan digabung sebelum dikirim.
 */
import {
  collection,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';

import type { Lab } from '../../domain/geoTypes';
import type { Fine, PracticalClass, Session } from '../../domain/types';
import { db } from '../firebase';
import { chunkIds } from './batching';
import { normalizeFine } from './fineSubscriptionService';
import { normalizeLab } from './labService';
import { normalizePracticalClass } from './normalize';
import { logServiceError, logServiceEvent, summarizeIds } from './serviceLog';

type Listener<T> = {
  onData: (items: T[]) => void;
  onError: (message: string) => void;
};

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
    return 'Akses ditolak. Pastikan akun Aslab sudah ditugaskan ke mata kuliah.';
  }
  if (code === 'unavailable') return 'Koneksi bermasalah. Coba lagi.';
  return fallback;
}

/**
 * Satu listener per potongan ID. Data baru dikirim setelah semua
 * potongan menerima snapshot pertama, sehingga layar tidak menampilkan angka
 * parsial.
 */
function subscribeInChunks<T>(
  ids: readonly string[],
  operation: string,
  buildQuery: (chunk: string[]) => Query<DocumentData>,
  toItem: (doc: QueryDocumentSnapshot<DocumentData>) => T,
  { onData, onError }: Listener<T>,
  fallbackError: string,
): Unsubscribe {
  const chunks = chunkIds(ids);
  if (chunks.length === 0) {
    logServiceEvent({
      service: 'labDashboardService',
      operation,
      scope: '-',
    });
    onData([]);
    return () => {};
  }

  const results: (T[] | undefined)[] = chunks.map(() => undefined);
  const emit = () => {
    if (results.some((items) => items === undefined)) return;
    onData((results as T[][]).flat());
  };

  const unsubscribers = chunks.map((chunk, index) =>
    onSnapshot(
      buildQuery(chunk),
      (snap) => {
        results[index] = snap.docs.map(toItem);
        emit();
      },
      (e) =>
        onError(
          errorMessage(e, fallbackError, {
            service: 'labDashboardService',
            operation,
            scope: summarizeIds(chunk),
          }),
        ),
    ),
  );
  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}

const toSession = (d: QueryDocumentSnapshot<DocumentData>) =>
  ({ id: d.id, ...d.data() }) as Session;

const toClass = (d: QueryDocumentSnapshot<DocumentData>) =>
  normalizePracticalClass(d.id, d.data());

export function subscribeLabsForCourses(
  courseIds: readonly string[],
  listener: Listener<Lab>,
): Unsubscribe {
  return subscribeInChunks(
    courseIds,
    'subscribeLabsForCourses',
    (chunk) => query(collection(db, 'labs'), where('courseId', 'in', chunk)),
    (d) => normalizeLab(d.id, d.data()),
    listener,
    'Gagal memuat laboratorium.',
  );
}

export function subscribeClassesForCourses(
  courseIds: readonly string[],
  listener: Listener<PracticalClass>,
): Unsubscribe {
  return subscribeInChunks(
    courseIds,
    'subscribeClassesForCourses',
    (chunk) =>
      query(collection(db, 'classes'), where('courseCode', 'in', chunk)),
    toClass,
    listener,
    'Gagal memuat kelas.',
  );
}

/** Sesi mata kuliah terkelola yang dimulai dalam `[fromIso, toIso)`. */
export function subscribeSessionsForCourses(
  courseIds: readonly string[],
  fromIso: string,
  toIso: string,
  listener: Listener<Session>,
): Unsubscribe {
  return subscribeInChunks(
    courseIds,
    'subscribeSessionsForCourses',
    (chunk) =>
      query(
        collection(db, 'sessions'),
        where('courseCode', 'in', chunk),
        where('startsAt', '>=', fromIso),
        where('startsAt', '<', toIso),
        orderBy('startsAt', 'asc'),
      ),
    toSession,
    listener,
    'Gagal memuat sesi praktikum.',
  );
}

/** Tagihan denda pada lab yang dikelola Aslab (SRS-4.14). */
export function subscribeFinesForLabs(
  labIds: readonly string[],
  listener: Listener<Fine>,
): Unsubscribe {
  return subscribeInChunks(
    labIds,
    'subscribeFinesForLabs',
    (chunk) => query(collection(db, 'fines'), where('labId', 'in', chunk)),
    (d) => normalizeFine(d.id, d.data()),
    listener,
    'Gagal memuat riwayat keuangan.',
  );
}

async function fetchInChunks<T>(
  ids: readonly string[],
  operation: string,
  buildQuery: (chunk: string[]) => Query<DocumentData>,
  toItem: (doc: QueryDocumentSnapshot<DocumentData>) => T,
  fallbackError: string,
): Promise<T[]> {
  const chunks = chunkIds(ids);
  if (chunks.length === 0) {
    logServiceEvent({
      service: 'labDashboardService',
      operation,
      scope: '-',
    });
    return [];
  }

  try {
    const snaps = await Promise.all(
      chunks.map((chunk) => getDocs(buildQuery(chunk))),
    );
    return snaps.flatMap((snap) => snap.docs.map(toItem));
  } catch (e) {
    throw new Error(
      errorMessage(e, fallbackError, {
        service: 'labDashboardService',
        operation,
        scope: summarizeIds(ids),
      }),
    );
  }
}

export function fetchLabsForCourses(
  courseIds: readonly string[],
): Promise<Lab[]> {
  return fetchInChunks(
    courseIds,
    'fetchLabsForCourses',
    (chunk) => query(collection(db, 'labs'), where('courseId', 'in', chunk)),
    (d) => normalizeLab(d.id, d.data()),
    'Gagal memuat laboratorium.',
  );
}

export function fetchClassesForCourses(
  courseIds: readonly string[],
): Promise<PracticalClass[]> {
  return fetchInChunks(
    courseIds,
    'fetchClassesForCourses',
    (chunk) =>
      query(collection(db, 'classes'), where('courseCode', 'in', chunk)),
    toClass,
    'Gagal memuat kelas.',
  );
}

/** Sesi mata kuliah terkelola yang dimulai dalam `[fromIso, toIso)` (sekali baca). */
export function fetchSessionsForCourses(
  courseIds: readonly string[],
  fromIso: string,
  toIso: string,
): Promise<Session[]> {
  return fetchInChunks(
    courseIds,
    'fetchSessionsForCourses',
    (chunk) =>
      query(
        collection(db, 'sessions'),
        where('courseCode', 'in', chunk),
        where('startsAt', '>=', fromIso),
        where('startsAt', '<', toIso),
        orderBy('startsAt', 'asc'),
      ),
    toSession,
    'Gagal memuat sesi praktikum.',
  );
}

/** Tagihan denda pada lab yang dikelola Aslab (sekali baca, SRS-4.14). */
export function fetchFinesForLabs(labIds: readonly string[]): Promise<Fine[]> {
  return fetchInChunks(
    labIds,
    'fetchFinesForLabs',
    (chunk) => query(collection(db, 'fines'), where('labId', 'in', chunk)),
    (d) => normalizeFine(d.id, d.data()),
    'Gagal memuat riwayat keuangan.',
  );
}
