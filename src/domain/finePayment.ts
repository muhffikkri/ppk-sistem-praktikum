import type { Fine, PaymentTransaction } from './types';

/**
 * Keadaan tagihan dari sisi Praktikan. Status lunas hanya datang dari worker
 * setelah webhook terverifikasi; aplikasi hanya membaca (proses bisnis 46).
 */
export type FinePaymentState =
  | 'payable'
  | 'awaiting'
  | 'retry'
  | 'paid'
  | 'waived';

type FineFields = Pick<Fine, 'status' | 'paymentOrderId'>;
type TransactionFields = Pick<PaymentTransaction, 'id' | 'status'>;

/** `latest` adalah transaksi terbaru untuk tagihan ini, atau null. */
export function finePaymentState(
  fine: FineFields,
  latest: TransactionFields | null,
): FinePaymentState {
  if (fine.status === 'paid') return 'paid';
  if (fine.status === 'waived') return 'waived';
  if (!latest) return 'payable';
  // Sukses yang denda-nya belum ikut lunas masih diproses worker.
  if (latest.status === 'success') return 'awaiting';
  if (latest.status === 'pending') {
    return latest.id === fine.paymentOrderId ? 'awaiting' : 'payable';
  }
  // Gagal atau kedaluwarsa boleh diulang dengan transaksi baru (proses bisnis 47).
  return 'retry';
}

/** Hanya tagihan yang belum dibayar yang membuka halaman pembayaran. */
export function canOpenCheckout(state: FinePaymentState): boolean {
  return state === 'payable' || state === 'awaiting' || state === 'retry';
}
