import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';

import {
  notificationRoute,
  type InboxNotification,
} from '../domain/notificationTypes';
import { NotificationItem } from '../features/notifications/NotificationItem';
import {
  NotificationPermissionStatus,
  usePermissionContext,
} from '../features/permissions';
import {
  BackButton,
  EmptyState,
  ErrorState,
  Screen,
  SkeletonList,
  SectionHeader,
  spacing,
} from '../shared/ui';
import { useAuth, useNotificationInbox } from '../state';
import type { RootStackParamList } from './navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

export function NotificationsScreen({ navigation }: Props) {
  const permission = usePermissionContext();
  const { user } = useAuth();
  const {
    notifications,
    unreadCount,
    loading,
    error,
    markRead,
    markAllRead,
    retry,
  } = useNotificationInbox();

  const open = (notification: InboxNotification) => {
    void markRead(notification.id);
    const route = notificationRoute(
      notification,
      user?.role === 'student' ? 'student' : 'staff',
    );
    if (!route) return;
    // Halaman yang tidak terdaftar untuk peran ini tidak bisa dibuka.
    if (!navigation.getState().routeNames.includes(route.screen)) return;
    if ('fineId' in route) {
      navigation.navigate('StudentFineDetail', { fineId: route.fineId });
    } else if ('sessionId' in route) {
      navigation.navigate(route.screen, { sessionId: route.sessionId });
    } else {
      navigation.navigate(route.screen);
    }
  };

  return (
    <Screen withDock={false}>
      <BackButton
        label="Tutup"
        title="Notifikasi"
        onPress={() => navigation.goBack()}
      />

      {/* Status izin hanya muncul bila perangkat belum siap menerima push. */}
      {permission.registration !== 'registered' ? (
        <NotificationPermissionStatus />
      ) : null}

      {error ? <ErrorState message={error} onRetry={retry} /> : null}

      {loading ? (
        <SkeletonList variant="row" count={4} label="Memuat notifikasi…" />
      ) : notifications.length === 0 ? (
        error ? null : (
          <EmptyState
            icon="notifications-off-outline"
            title="Belum ada notifikasi"
            description="Jadwal, keputusan izin, dan tagihan denda akan muncul di sini."
          />
        )
      ) : (
        <View style={styles.list}>
          <SectionHeader
            title={unreadCount > 0 ? `${unreadCount} belum dibaca` : 'Terbaru'}
            actionLabel={unreadCount > 0 ? 'Tandai semua dibaca' : undefined}
            onAction={unreadCount > 0 ? () => void markAllRead() : undefined}
          />
          {notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onPress={() => open(notification)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
