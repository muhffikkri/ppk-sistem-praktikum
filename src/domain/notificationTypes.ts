/**
 * Inbox notifikasi (Sprint 3): `users/{uid}/notifications/{id}`.
 * Dokumen ditulis worker Node.js setiap kali push dikirim; aplikasi hanya
 * membaca dan menandai sudah dibaca.
 */

const TYPES = [
  'session_scheduled',
  'session_opened',
  'schedule_changed',
  'leave_decided',
  'fine_issued',
  'payment_success',
  'payment_failed',
  'session_cancelled',
  'leave_submitted',
  'leave_manual',
  'attendance_manual',
  'fine_waived',
] as const;

export type NotificationType = (typeof TYPES)[number];

export type InboxNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  sessionId?: string;
  leaveId?: string;
  fineId?: string;
  createdAt: string; // ISO 8601 UTC
  readAt: string | null; // ISO 8601 UTC
};

/** Tujuan navigasi saat notifikasi (inbox atau push) diketuk. */
export type NotificationRoute =
  | { screen: 'StudentCheckIn'; sessionId: string }
  | { screen: 'StudentSessionDetail'; sessionId: string }
  | { screen: 'StudentLeaveList' }
  | { screen: 'StudentFineDetail'; fineId: string }
  | { screen: 'StudentFineList' }
  | { screen: 'AssistantSessionDetail'; sessionId: string }
  | { screen: 'AssistantLeaveReviewList' };

/** Asprak dan Aslab membuka halaman staf; Praktikan halaman Praktikan. */
export type NotificationAudience = 'student' | 'staff';

export function isNotificationType(value: unknown): value is NotificationType {
  return TYPES.includes(value as NotificationType);
}

export function notificationRoute(
  notification: Pick<
    InboxNotification,
    'type' | 'sessionId' | 'leaveId' | 'fineId'
  >,
  audience: NotificationAudience = 'student',
): NotificationRoute | null {
  if (audience === 'staff') return staffRoute(notification);
  switch (notification.type) {
    case 'session_opened':
      return notification.sessionId
        ? { screen: 'StudentCheckIn', sessionId: notification.sessionId }
        : null;
    case 'session_scheduled':
    case 'schedule_changed':
    case 'session_cancelled':
    case 'attendance_manual':
      return notification.sessionId
        ? { screen: 'StudentSessionDetail', sessionId: notification.sessionId }
        : null;
    case 'leave_decided':
    case 'leave_manual':
      return notification.leaveId ? { screen: 'StudentLeaveList' } : null;
    case 'fine_issued':
    case 'fine_waived':
    case 'payment_success':
    case 'payment_failed':
      return notification.fineId
        ? { screen: 'StudentFineDetail', fineId: notification.fineId }
        : { screen: 'StudentFineList' };
    default:
      return null;
  }
}

function staffRoute(
  notification: Pick<InboxNotification, 'type' | 'sessionId' | 'leaveId'>,
): NotificationRoute | null {
  if (notification.type === 'leave_submitted') {
    return notification.leaveId ? { screen: 'AssistantLeaveReviewList' } : null;
  }
  if (
    notification.type === 'schedule_changed' ||
    notification.type === 'session_cancelled'
  ) {
    return notification.sessionId
      ? { screen: 'AssistantSessionDetail', sessionId: notification.sessionId }
      : null;
  }
  return null;
}

/** Ubah data mentah Firestore menjadi notifikasi; data rusak diabaikan. */
export function toInboxNotification(
  id: string,
  data: Record<string, unknown>,
): InboxNotification | null {
  if (!isNotificationType(data.type)) return null;
  if (typeof data.title !== 'string' || typeof data.createdAt !== 'string') {
    return null;
  }
  return {
    id,
    type: data.type,
    title: data.title,
    body: typeof data.body === 'string' ? data.body : '',
    ...(typeof data.sessionId === 'string'
      ? { sessionId: data.sessionId }
      : {}),
    ...(typeof data.leaveId === 'string' ? { leaveId: data.leaveId } : {}),
    ...(typeof data.fineId === 'string' ? { fineId: data.fineId } : {}),
    createdAt: data.createdAt,
    readAt: typeof data.readAt === 'string' ? data.readAt : null,
  };
}

export function countUnread(notifications: InboxNotification[]): number {
  return notifications.filter((n) => n.readAt === null).length;
}

/** Benar bila ada notifikasi belum dibaca dari salah satu jenis yang diminta. */
export function hasUnreadNotification(
  notifications: InboxNotification[],
  types: readonly NotificationType[],
): boolean {
  return notifications.some(
    (notification) =>
      notification.readAt === null && types.includes(notification.type),
  );
}

/** Label badge: 1–9 apa adanya, lebih dari itu "9+". */
export function unreadBadgeLabel(count: number): string | null {
  if (count <= 0) return null;
  return count > 9 ? '9+' : String(count);
}
