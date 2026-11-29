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
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (!base) {
    throw new SessionServerError(
      'Server sesi belum dikonfigurasi.',
      'server_not_configured',
    );
  }
  return `${base}${path}`;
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
