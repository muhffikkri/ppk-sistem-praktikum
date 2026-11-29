/**
 * Log terstruktur untuk operasi service Firestore.
 *
 * Format satu baris JSON memudahkan filter di logcat/DevTools berdasarkan
 * `service`, `operation`, `scope`, dan `code`. Logging hanya aktif di
 * development supaya tidak menambah kerja JS thread di produksi.
 */

export type ServiceLogEntry = {
  level: 'info' | 'error';
  service: string;
  operation: string;
  scope?: string;
  uid?: string;
  code?: string;
  message?: string;
};

export type ServiceLogContext = Omit<ServiceLogEntry, 'level'> & {
  level?: ServiceLogEntry['level'];
  error?: unknown;
};

export function errorDetails(error: unknown): {
  code: string;
  message: string;
} {
  if (typeof error === 'string') {
    return { code: '', message: error };
  }
  if (typeof error !== 'object' || error === null) {
    return { code: '', message: 'unknown error' };
  }

  const code =
    'code' in error && typeof error.code === 'string' ? error.code : '';
  const message =
    'message' in error && typeof error.message === 'string'
      ? error.message
      : '';

  return { code, message: message || code || 'unknown error' };
}

/** Ringkas daftar id agar satu baris log tetap pendek dan bisa dibandingkan. */
export function summarizeIds(ids: readonly string[], max = 3): string {
  if (ids.length === 0) return '-';
  const head = ids.slice(0, max).join(',');
  return ids.length > max ? `${head},+${ids.length - max}` : head;
}

export function logService(context: ServiceLogContext): void {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return;

  const detail =
    context.error === undefined ? null : errorDetails(context.error);
  const entry: ServiceLogEntry = {
    level: context.level ?? (detail ? 'error' : 'info'),
    service: context.service,
    operation: context.operation,
    ...(context.scope ? { scope: context.scope } : {}),
    ...(context.uid ? { uid: context.uid } : {}),
    ...(detail ? { code: detail.code, message: detail.message } : {}),
  };
  const line = JSON.stringify(entry);

  if (entry.level === 'error') console.warn('[service]', line);
  else console.log('[service]', line);
}

export function logServiceError(
  context: Omit<ServiceLogContext, 'error' | 'level'> & { error?: unknown },
): void {
  logService({ ...context, level: 'error' });
}

export function logServiceEvent(
  context: Omit<ServiceLogContext, 'error' | 'level'>,
): void {
  logService({ ...context, level: 'info' });
}
