import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';

import {
  generateFineId,
  waiveFineOnApprovedLeaveRule,
} from '../../domain/fineRules';
import type { Fine, LeaveRequest } from '../../domain/types';
import { logServiceError } from './serviceLog';

/**
 * Membebaskan denda keterlambatan saat permohonan izin praktikan disetujui (SRS-4.11).
 */
export async function waiveFineIfPresent(
  firestore: Firestore,
  sessionId: string,
  studentId: string,
  approvedLeave: LeaveRequest,
): Promise<{ ok: boolean; reason?: string }> {
  const fineId = generateFineId(sessionId, studentId);
  const fineRef = doc(firestore, 'fines', fineId);

  try {
    const snap = await getDoc(fineRef);
    if (!snap.exists()) {
      return { ok: false, reason: 'fine_not_found' };
    }

    const fine = snap.data() as Fine;
    const waiverResult = waiveFineOnApprovedLeaveRule(fine, approvedLeave);

    if (!waiverResult.ok) {
      return { ok: false, reason: waiverResult.reason };
    }

    await updateDoc(fineRef, {
      status: waiverResult.updatedFine.status,
      waivedAt: waiverResult.updatedFine.waivedAt,
      waiveReason: waiverResult.updatedFine.waiveReason,
      waivedReason: waiverResult.updatedFine.waiveReason,
    });

    return { ok: true };
  } catch (error: any) {
    logServiceError({
      service: 'fineService',
      operation: 'waiveFineIfPresent',
      scope: fineId,
      error,
    });
    return { ok: false, reason: error?.message ?? 'unknown_error' };
  }
}

/** Berlangganan data tagihan milik praktikan dengan instance Firestore eksplisit. */
export function subscribeFinesForStudent(
  firestore: Firestore,
  studentId: string,
  onData: (fines: Fine[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const q = query(
    collection(firestore, 'fines'),
    where('studentId', '==', studentId),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((docSnap) => docSnap.data() as Fine));
    },
    (err) => {
      logServiceError({
        service: 'fineService',
        operation: 'subscribeFinesForStudent',
        uid: studentId,
        error: err,
      });
      onError?.(err);
    },
  );
}
