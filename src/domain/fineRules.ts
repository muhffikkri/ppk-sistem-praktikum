import type { Fine, LeaveRequest } from './types';

/** Nominal denda keterlambatan standar (dalam rupiah integer) */
export const DEFAULT_FINE_AMOUNT = 10000;

/**
 * Menghasilkan ID tagihan denda yang deterministik (SRS-4.11).
 * Menggunakan format fine_{sessionId}_{studentId} agar idempoten dan mencegah duplikasi tagihan.
 */
export function generateFineId(sessionId: string, studentId: string): string {
  return `fine_${sessionId}_${studentId}`;
}

export type FineWaiverResult =
  | { ok: true; updatedFine: Fine }
  | {
      ok: false;
      reason: 'leave_not_approved' | 'already_paid' | 'already_waived';
    };

/**
 * Aturan domain pembebasan tagihan denda via permohonan izin yang disetujui (SRS-4.11 & Kontrak K6).
 * - Izin berstatus 'approved' membebaskan tagihan denda yang belum dibayar ('unpaid') menjadi 'waived'.
 * - Tagihan yang sudah dibayar ('paid') tidak diubah sembarangan tanpa alur rekonsiliasi.
 */
export function waiveFineOnApprovedLeaveRule(
  fine: Fine,
  leave: LeaveRequest,
  nowIso: string = new Date().toISOString(),
): FineWaiverResult {
  if (leave.status !== 'approved') {
    return { ok: false, reason: 'leave_not_approved' };
  }

  if (fine.status === 'waived') {
    return { ok: false, reason: 'already_waived' };
  }

  if (fine.status === 'paid') {
    return { ok: false, reason: 'already_paid' };
  }

  const updatedFine: Fine = {
    ...fine,
    status: 'waived',
    waivedAt: nowIso,
    waiveReason: `Izin disetujui: ${leave.reason}`,
  };

  return { ok: true, updatedFine };
}
