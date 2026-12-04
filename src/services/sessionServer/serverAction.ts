import { auth } from '../firebase';
import {
  SessionServerError,
  sessionServerEndpoint,
  sessionServerStatusMessage,
} from './sessionServerResult';

const SERVER_BASE_URL = process.env.EXPO_PUBLIC_NOTIFICATION_SERVER_URL ?? '';

type ServerPayload<T> =
  { ok: true; data: T } | { ok: false; reason?: string; message?: string };

/** Satu jalur HTTP untuk semua aksi yang dulu memakai Cloud Functions. */
export async function callServerAction<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const endpoint = sessionServerEndpoint(SERVER_BASE_URL, path);
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new SessionServerError('Harus login.', 'unauthenticated', 401);
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new SessionServerError(
      'Server tidak dapat dihubungi.',
      'network_error',
      0,
    );
  }

  const payload = (await response
    .json()
    .catch(() => null)) as ServerPayload<T> | null;
  if (!response.ok || !payload?.ok) {
    const reason =
      payload && !payload.ok && payload.reason
        ? payload.reason
        : response.status === 401
          ? 'unauthenticated'
          : response.status >= 500
            ? 'server_error'
            : 'unknown_error';
    const message =
      payload && !payload.ok && payload.message
        ? payload.message
        : sessionServerStatusMessage(response.status);
    throw new SessionServerError(message, reason, response.status);
  }
  return payload.data;
}
