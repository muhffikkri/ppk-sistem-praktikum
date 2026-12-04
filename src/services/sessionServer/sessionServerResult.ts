import type { AsyncActionResult } from '../../domain/types';

export class SessionServerError extends Error {
  constructor(
    message: string,
    readonly reason: string,
    readonly status: number = 0,
  ) {
    super(message);
    this.name = 'SessionServerError';
  }
}

export function sessionServerEndpoint(baseUrl: string, path: string): string {
  let base = baseUrl.trim().replace(/\/+$/, '');
  if (!base) {
    throw new SessionServerError(
      'Server sesi belum dikonfigurasi.',
      'server_not_configured',
    );
  }
  // `.env` kadang berisi host tanpa skema; fetch() menolak URL seperti itu.
  if (!/^https?:\/\//i.test(base)) base = `https://${base}`;
  return `${base}${path}`;
}

/** Pesan cadangan per status HTTP saat server tidak mengirim `message`. */
export function sessionServerStatusMessage(status: number): string {
  if (status === 401) return 'Sesi login berakhir. Masuk lagi lalu coba ulang.';
  if (status === 403) return 'Akun ini tidak punya akses untuk aksi tersebut.';
  if (status === 404) return 'Server belum mendukung aksi ini. Hubungi Aslab.';
  if (status === 409)
    return 'Data bentrok dengan perubahan lain. Muat ulang lalu coba lagi.';
  if (status === 400 || status === 422)
    return 'Data yang dikirim belum lengkap atau tidak valid.';
  if (status >= 500)
    return 'Server sedang bermasalah. Coba lagi beberapa saat lagi.';
  return `Server menolak permintaan (kode ${status}).`;
}

export function sessionServerFailure(error: unknown): AsyncActionResult {
  if (error instanceof SessionServerError) {
    return { ok: false, reason: error.reason, message: error.message };
  }
  return {
    ok: false,
    reason: 'network_error',
    message: 'Server sesi tidak dapat dihubungi.',
  };
}
