import assert from 'node:assert/strict';
import test from 'node:test';

import { canOpenCheckout, finePaymentState } from './finePayment';

const unpaid = { status: 'unpaid' as const, paymentOrderId: null };
const tx = (id: string, status: 'pending' | 'success' | 'failed') => ({
  id,
  status,
});

test('tagihan lunas dan dibebaskan tidak bisa dibayar lagi', () => {
  const paid = finePaymentState(
    { ...unpaid, status: 'paid' },
    tx('o1', 'success'),
  );
  const waived = finePaymentState(
    { ...unpaid, status: 'waived' },
    tx('o1', 'pending'),
  );
  assert.equal(paid, 'paid');
  assert.equal(waived, 'waived');
  assert.equal(canOpenCheckout(paid), false);
  assert.equal(canOpenCheckout(waived), false);
});

test('tagihan tanpa transaksi siap dibayar', () => {
  assert.equal(finePaymentState(unpaid, null), 'payable');
});

test('transaksi aktif yang menunggu dilanjutkan, bukan dibuat ulang', () => {
  assert.equal(
    finePaymentState({ ...unpaid, paymentOrderId: 'o1' }, tx('o1', 'pending')),
    'awaiting',
  );
  assert.equal(
    finePaymentState({ ...unpaid, paymentOrderId: null }, tx('o1', 'pending')),
    'payable',
  );
});

test('sukses yang belum melunasi tagihan masih menunggu worker', () => {
  assert.equal(finePaymentState(unpaid, tx('o1', 'success')), 'awaiting');
});

test('transaksi gagal boleh dibayar ulang', () => {
  const state = finePaymentState(unpaid, tx('o1', 'failed'));
  assert.equal(state, 'retry');
  assert.equal(canOpenCheckout(state), true);
});
