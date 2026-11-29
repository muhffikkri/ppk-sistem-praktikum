import type { AsyncActionResult } from '../../domain/types';
import { auth } from '../firebase';
import {
  SessionServerError,
  sessionServerEndpoint,
  sessionServerFailure,
} from './sessionServerResult';

const SERVER_BASE_URL = process.env.EXPO_PUBLIC_NOTIFICATION_SERVER_URL ?? '';

type ServerResponse =
  | { ok: true; sessionId: string }
  | { ok: false; reason?: string; message?: string };

function failureReason(payload: ServerResponse | null, status: number): string {
  if (payload && !payload.ok && payload.reason) return payload.reason;
  if (status === 401) return 'unauthenticated';
  if (status >= 500) return 'server_error';
  return 'unknown_error';
}

/** Buka sesi lewat server Node, bukan callable Cloud Functions. */
export async function openSessionOnServer(
  sessionId: string,
): Promise<AsyncActionResult> {
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      throw new SessionServerError('Harus login.', 'unauthenticated', 401);
    }

    const response = await fetch(
      sessionServerEndpoint(SERVER_BASE_URL, '/openSession'),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ sessionId }),
      },
    );
    const payload = (await response.json().catch(() => null)) as
      | ServerResponse
      | null;

    if (!response.ok || !payload?.ok) {
      throw new SessionServerError(
        payload && !payload.ok && payload.message
          ? payload.message
          : 'Sesi tidak dapat dibuka.',
        failureReason(payload, response.status),
        response.status,
      );
    }
    return { ok: true };
  } catch (error) {
    return sessionServerFailure(error);
  }
}
