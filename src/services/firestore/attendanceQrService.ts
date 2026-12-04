/**
 * Presensi QR: token dan verifikasi geofence dibuat server Node. Klien tidak
 * menulis dokumen `attendance` langsung.
 */
import type { DeviceFix } from '../../domain/geoTypes';
import type { AsyncActionResult } from '../../domain/types';
import { callServerAction } from '../sessionServer/serverAction';
import { logServiceError } from './serviceLog';

export type AttendanceQr = {
  token: string;
  issuedAt: number;
  expiresAt: string;
};

export type QrCheckInInput = {
  sessionId: string;
  token: string;
  deviceFix: DeviceFix;
};

export type QrCheckInData = {
  attendanceId: string;
  checkedInAt: string;
  distanceMeters: number;
};

function failure(
  error: unknown,
  operation: string,
  scope: string,
  fallbackReason: string,
  fallbackMessage: string,
): Extract<AsyncActionResult, { ok: false }> {
  logServiceError({
    service: 'attendanceQrService',
    operation,
    scope,
    error,
  });

  const serverError = (error ?? {}) as { reason?: unknown; message?: unknown };
  return {
    ok: false,
    reason:
      typeof serverError.reason === 'string' && serverError.reason
        ? serverError.reason
        : fallbackReason,
    message:
      typeof serverError.message === 'string' && serverError.message
        ? serverError.message
        : fallbackMessage,
  };
}

export async function requestAttendanceQr(
  sessionId: string,
): Promise<AsyncActionResult<AttendanceQr>> {
  try {
    const data = await callServerAction<AttendanceQr>('/issueAttendanceQr', {
      sessionId,
    });
    return { ok: true, data };
  } catch (error) {
    return failure(
      error,
      'requestAttendanceQr',
      sessionId,
      'qr_unavailable',
      'Kode presensi belum bisa diambil. Coba lagi.',
    );
  }
}

export async function checkInWithQr(
  input: QrCheckInInput,
): Promise<AsyncActionResult<QrCheckInData>> {
  try {
    const data = await callServerAction<QrCheckInData>('/submitQrCheckIn', {
      sessionId: input.sessionId,
      token: input.token,
      location: {
        latitude: input.deviceFix.latitude,
        longitude: input.deviceFix.longitude,
        accuracyMeters: input.deviceFix.accuracyMeters ?? null,
      },
    });
    return { ok: true, data };
  } catch (error) {
    return failure(
      error,
      'checkInWithQr',
      input.sessionId,
      'qr_check_in_failed',
      'Presensi QR gagal. Coba lagi.',
    );
  }
}
