import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { DevicePushToken } from 'expo-notifications';
import { Platform } from 'react-native';

// Runtime lookup keeps web/Expo Go bundles working without the native module.
export const Notifications = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications');
  } catch {
    return null;
  }
})();

export const PUSH_CHANNEL = 'practicum';
export const pushSupported =
  Boolean(Notifications) &&
  (Platform.OS === 'android' || Platform.OS === 'ios') &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

export type PushTarget = (
  | {
      type:
        | 'session_opened'
        | 'session_scheduled'
        | 'schedule_changed'
        | 'session_cancelled'
        | 'attendance_manual';
      sessionId: string;
    }
  | {
      type: 'leave_decided' | 'leave_submitted' | 'leave_manual';
      leaveId: string;
    }
  | {
      type:
        'fine_issued' | 'fine_waived' | 'payment_success' | 'payment_failed';
      fineId: string;
    }
) & {
  /** ID dokumen inbox `users/{uid}/notifications/{id}`, bila ada. */
  notificationId?: string;
};

function inboxIdOf(data: Record<string, unknown>) {
  return typeof data.notificationId === 'string' &&
    /^[A-Za-z0-9_-]{1,128}$/.test(data.notificationId)
    ? { notificationId: data.notificationId }
    : {};
}

export function parsePushTarget(
  data: Record<string, unknown> | undefined,
  uid: string,
): PushTarget | null {
  if (data?.recipientUid !== uid) return null;
  switch (data.type) {
    case 'session_opened':
    case 'session_scheduled':
    case 'schedule_changed':
    case 'session_cancelled':
    case 'attendance_manual':
      return typeof data.sessionId === 'string' && data.sessionId
        ? { type: data.type, sessionId: data.sessionId, ...inboxIdOf(data) }
        : null;
    case 'leave_decided':
    case 'leave_submitted':
    case 'leave_manual':
      return typeof data.leaveId === 'string' && data.leaveId
        ? { type: data.type, leaveId: data.leaveId, ...inboxIdOf(data) }
        : null;
    case 'fine_issued':
    case 'fine_waived':
    case 'payment_success':
    case 'payment_failed':
      return typeof data.fineId === 'string' && data.fineId
        ? { type: data.type, fineId: data.fineId, ...inboxIdOf(data) }
        : null;
    default:
      return null;
  }
}

export async function preparePushChannel() {
  if (pushSupported && Notifications && Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(PUSH_CHANNEL, {
      name: 'Praktikum',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function getPushToken(devicePushToken?: DevicePushToken) {
  if (!Notifications) {
    throw new Error('Notifications module not available');
  }
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof projectId !== 'string' || !projectId) {
    throw new Error('EAS project ID is missing');
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      Notifications.getExpoPushTokenAsync({ projectId, devicePushToken }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Push registration timed out')),
          12_000,
        );
      }),
    ]);
    return result.data;
  } finally {
    clearTimeout(timer);
  }
}

export function enableForegroundNotifications() {
  if (!pushSupported || !Notifications) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}
