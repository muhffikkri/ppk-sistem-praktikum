import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';

import type { Fine, FineStatus } from '../../domain/types';
import { db } from '../firebase';
import { asIso, asNullableString, asOptionalString } from './normalize';
import { errorDetails, logServiceError } from './serviceLog';

export function normalizeFine(id: string, data: Record<string, unknown>): Fine {
  const status = data.status;
  const fineStatus: FineStatus =
    status === 'paid' || status === 'waived' ? status : 'unpaid';
  const issuedAt = asIso(data.createdAt) || asIso(data.issuedAt);
  const waiveReason =
    asNullableString(data.waiveReason) ?? asNullableString(data.waivedReason);
  const optional = {
    classId: asOptionalString(data.classId),
    courseName: asOptionalString(data.courseName),
    groupName: asOptionalString(data.groupName),
    labId: asOptionalString(data.labId),
    lab: asOptionalString(data.lab),
  };

  return {
    id,
    studentId: String(data.studentId ?? ''),
    studentName: String(data.studentName ?? ''),
    sessionId: String(data.sessionId ?? ''),
    attendanceId: String(data.attendanceId ?? ''),
    ...optional,
    amount: typeof data.amount === 'number' ? data.amount : 0,
    status: fineStatus,
    createdAt: issuedAt,
    issuedAt,
    paidAt: asIso(data.paidAt) || null,
    waivedAt: asIso(data.waivedAt) || null,
    waiveReason,
    waivedReason: waiveReason,
    paymentOrderId: asNullableString(data.paymentOrderId),
  } as Fine;
}

/** Urutkan tagihan dari yang terbaru tanpa butuh composite index di Firestore. */
function sortFinesNewestFirst(fines: Fine[]): Fine[] {
  return [...fines].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || ''),
  );
}

/** Berlangganan tagihan denda milik praktikan tertentu (SRS-4.16). */
export function subscribeStudentFines(
  uid: string,
  onData: (fines: Fine[]) => void,
  onError: (message: string) => void,
) {
  const q = query(collection(db, 'fines'), where('studentId', '==', uid));
  return onSnapshot(
    q,
    (snap) =>
      onData(
        sortFinesNewestFirst(
          snap.docs.map((d) => normalizeFine(d.id, d.data())),
        ),
      ),
    (error) => {
      logServiceError({
        service: 'fineSubscriptionService',
        operation: 'subscribeStudentFines',
        uid,
        error,
      });
      const { code } = errorDetails(error);
      const detail = code ? ` (${code})` : '';
      onError(`Gagal memuat tagihan. Periksa koneksi lalu coba lagi.${detail}`);
    },
  );
}

/** Berlangganan satu detail tagihan denda. */
export function subscribeFine(
  fineId: string,
  onData: (fine: Fine | null) => void,
  onError: (message: string) => void,
) {
  return onSnapshot(
    doc(db, 'fines', fineId),
    (snap) =>
      onData(snap.exists() ? normalizeFine(snap.id, snap.data()) : null),
    (error) => {
      logServiceError({
        service: 'fineSubscriptionService',
        operation: 'subscribeFine',
        scope: fineId,
        error,
      });
      onError('Gagal memuat detail tagihan.');
    },
  );
}
