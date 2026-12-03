import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import type {
  AsyncActionResult,
  PaymentReconciliation,
  PaymentTransaction,
  PaymentTransactionStatus,
} from '../../domain/types';
import { db } from '../firebase';
import { callServerAction } from '../sessionServer/serverAction';
import { logServiceError } from './serviceLog';
import { asIso, asNullableString, asOptionalString } from './normalize';

/** Riwayat pembayaran cukup yang terbaru; layar riwayat tidak dipaginasi. */
const PAYMENT_HISTORY_LIMIT = 50;

function asReconciliation(value: unknown): PaymentReconciliation | null {
  return value === 'paid_after_waived' || value === 'duplicate_payment'
    ? value
    : null;
}

function normalizePayment(
  id: string,
  data: Record<string, unknown>,
): PaymentTransaction {
  const status = data.status;
  const txStatus: PaymentTransactionStatus =
    status === 'success' || status === 'failed' ? status : 'pending';
  const optional = {
    sessionId: asOptionalString(data.sessionId),
  };
  const nullable = {
    snapRedirectUrl: asNullableString(data.snapRedirectUrl),
    midtransTransactionId: asNullableString(data.midtransTransactionId),
    paymentType: asNullableString(data.paymentType),
    failureReason: asNullableString(data.failureReason),
    reconciliation: asReconciliation(data.reconciliation),
  };
  return {
    id,
    fineId: String(data.fineId ?? ''),
    studentId: String(data.studentId ?? ''),
    ...optional,
    amount: typeof data.amount === 'number' ? data.amount : 0,
    status: txStatus,
    createdAt: asIso(data.createdAt),
    updatedAt: asIso(data.updatedAt),
    paidAt: asIso(data.paidAt) || null,
    ...nullable,
  } as PaymentTransaction;
}

export function subscribeStudentPayments(
  uid: string,
  onData: (payments: PaymentTransaction[]) => void,
  onError: (message: string) => void,
) {
  const q = query(
    collection(db, 'payment_transactions'),
    where('studentId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(PAYMENT_HISTORY_LIMIT),
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => normalizePayment(d.id, d.data()))),
    (error) => {
      logServiceError({
        service: 'paymentService',
        operation: 'subscribeStudentPayments',
        uid,
        error,
      });
      onError('Gagal memuat riwayat pembayaran.');
    },
  );
}

/** Riwayat satu tagihan cukup beberapa percobaan terakhir untuk menentukan tombol. */
const FINE_PAYMENT_LIMIT = 5;

export function subscribeFinePayments(
  uid: string,
  fineId: string,
  onData: (payments: PaymentTransaction[]) => void,
  onError: (message: string) => void,
) {
  const q = query(
    collection(db, 'payment_transactions'),
    where('studentId', '==', uid),
    where('fineId', '==', fineId),
    orderBy('createdAt', 'desc'),
    limit(FINE_PAYMENT_LIMIT),
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => normalizePayment(d.id, d.data()))),
    (error) => {
      logServiceError({
        service: 'paymentService',
        operation: 'subscribeFinePayments',
        uid,
        scope: fineId,
        error,
      });
      onError('Gagal memuat status pembayaran.');
    },
  );
}

function actionFailure(
  e: unknown,
  fallback: string,
): { ok: false; reason: string; message: string } {
  const error = (e ?? {}) as { reason?: unknown; message?: unknown };
  return {
    ok: false,
    reason:
      typeof error.reason === 'string' && error.reason
        ? error.reason
        : 'unknown_error',
    message:
      typeof error.message === 'string' && error.message
        ? error.message
        : fallback,
  };
}

export async function createFineCheckout(
  fineId: string,
): Promise<AsyncActionResult<{ orderId: string; redirectUrl: string }>> {
  try {
    const result = await callServerAction<{
      ok: boolean;
      orderId: string;
      redirectUrl: string;
    }>('/createFineCheckout', { fineId });
    if (result.ok && result.redirectUrl) {
      return {
        ok: true,
        data: { orderId: result.orderId, redirectUrl: result.redirectUrl },
      };
    }
    return {
      ok: false,
      reason: 'unknown_error',
      message: 'Respons checkout tidak valid.',
    };
  } catch (e) {
    logServiceError({
      service: 'paymentService',
      operation: 'createFineCheckout',
      scope: fineId,
      error: e,
    });
    return actionFailure(e, 'Gagal membuat checkout.');
  }
}

/**
 * Minta worker mengecek ulang status resmi Midtrans. Hasil bayar tetap dibaca
 * dari listener Firestore, bukan dari respons ini.
 */
export async function syncFinePayment(
  fineId: string,
): Promise<AsyncActionResult> {
  try {
    await callServerAction<{ ok: boolean }>('/syncFinePayment', { fineId });
    return { ok: true };
  } catch (e) {
    logServiceError({
      service: 'paymentService',
      operation: 'syncFinePayment',
      scope: fineId,
      error: e,
    });
    return actionFailure(e, 'Gagal mengecek status pembayaran.');
  }
}
