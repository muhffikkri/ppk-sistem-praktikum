import React from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { isFinishedSession } from '../../domain/sessionRules';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import { openDockTab } from '../../app/openDockTab';
import { hasUnreadNotification } from '../../domain/notificationTypes';
import { colors, radius, shadow, spacing } from '../../theme/tokens';
import {
  Avatar,
  Banner,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  ListRow,
  NotificationDot,
  Screen,
  SectionHeader,
  SkeletonList,
  StatusBadge,
  Text,
  type BadgeTone,
  type IconName,
} from '../../shared/ui';
import {
  useAuth,
  useNotificationInbox,
  useStudentAttendanceViewModel,
} from '../../state';
import { formatClock, formatSessionDate, formatTimeRange } from './formatters';
import { RootTopBar } from '../shell/RootTopBar';

type Nav = NativeStackNavigationProp<RootStackParamList, 'DockTabs'>;

const STATUS_LABEL: Record<string, string> = {
  open: 'Terbuka',
  scheduled: 'Terjadwal',
  closed: 'Tertutup',
};

const STATUS_TONE: Record<string, BadgeTone> = {
  open: 'violet',
  scheduled: 'lime',
  closed: 'neutral',
};

const WEEK_ROWS = 4;
const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

type QuickTone = 'violet' | 'lime' | 'pink' | 'blue';

const QUICK_TONE: Record<
  QuickTone,
  { bg: string; border: string; fg: string }
> = {
  pink: {
    bg: colors.pinkSoft,
    border: colors.pinkBorder,
    fg: colors.pinkInk,
  },
  blue: {
    bg: colors.blueSoft,
    border: colors.blueBorder,
    fg: colors.blue,
  },
  violet: {
    bg: colors.lavenderSubtle,
    border: colors.lavender,
    fg: colors.violet,
  },
  lime: {
    bg: colors.limeSoft,
    border: colors.limeBorder,
    fg: colors.limeInk,
  },
};

const LEAVE_DOT_TYPES = ['leave_decided'] as const;
const FINE_DOT_TYPES = [
  'fine_issued',
  'payment_success',
  'payment_failed',
] as const;

function isSameDay(a: string, b: Date) {
  const d = new Date(a);
  return (
    d.getFullYear() === b.getFullYear() &&
    d.getMonth() === b.getMonth() &&
    d.getDate() === b.getDate()
  );
}

function dayParts(iso: string) {
  const d = new Date(iso);
  return {
    day: DAY_SHORT[d.getDay()],
    date: String(d.getDate()).padStart(2, '0'),
  };
}

function QuickAction({
  icon,
  label,
  tone,
  dot,
  onPress,
}: {
  icon: IconName;
  label: string;
  tone: QuickTone;
  dot?: boolean;
  onPress: () => void;
}) {
  const t = QUICK_TONE[tone];
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={dot ? `${label}, ada notifikasi belum dibaca` : label}
      style={[
        styles.quickAction,
        { backgroundColor: t.bg, borderColor: t.border },
      ]}
    >
      <View style={styles.quickIconContainer}>
        <Ionicons name={icon} size={28} color={t.fg} />
        {dot ? <NotificationDot /> : null}
      </View>
      <Text
        variant="captionStrong"
        numberOfLines={1}
        style={[styles.quickLabel, { color: t.fg }]}
      >
        {label}
      </Text>
    </Card>
  );
}

export function StudentHome({ navigation }: { navigation: Nav }) {
  const { user } = useAuth();
  const {
    sessions,
    classes,
    attendanceHistory,
    loading,
    error,
    reportError,
    retry,
  } = useStudentAttendanceViewModel();
  const { notifications } = useNotificationInbox();
  const hasUnreadLeave = hasUnreadNotification(notifications, LEAVE_DOT_TYPES);
  const hasUnreadFine = hasUnreadNotification(notifications, FINE_DOT_TYPES);

  const topBar = <RootTopBar />;

  if (loading) {
    return (
      <Screen>
        {topBar}
        <SkeletonList variant="hero" count={2} label="Memuat jadwal…" />
      </Screen>
    );
  }

  if (error && sessions.length === 0) {
    return (
      <Screen>
        {topBar}
        <ErrorState
          title="Gagal memuat jadwal"
          message={error}
          hint="Periksa koneksi internet lalu coba lagi. Sesi yang tersimpan akan muncul kembali."
          onRetry={retry}
        />
      </Screen>
    );
  }

  const today = new Date();
  const displayName = user?.displayName?.trim() || 'Praktikan';
  const className = classes[0]?.groupName;

  const byStart = [...sessions].sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
  );

  const todaySessions = byStart.filter((s) => isSameDay(s.startsAt, today));

  const hero =
    todaySessions.find((s) => s.status === 'open') ??
    todaySessions.find((s) => s.status === 'scheduled') ??
    byStart.find((s) => s.status === 'open') ??
    byStart.find((s) => s.status === 'scheduled');
  const record = hero
    ? attendanceHistory.find((r) => r.sessionId === hero.id)
    : undefined;

  const attendedIds = new Set(attendanceHistory.map((r) => r.sessionId));
  const needsAction = byStart.filter(
    (s) => s.status === 'open' && !attendedIds.has(s.id),
  );

  const startOfDay = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const weekEnd = new Date(startOfDay);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const upcoming = byStart
    .filter((s) => {
      const date = new Date(s.startsAt);
      return (
        !isFinishedSession(s) &&
        s.id !== hero?.id &&
        date >= startOfDay &&
        date < weekEnd
      );
    })
    .slice(0, WEEK_ROWS);

  const openDetail = (sessionId: string) =>
    navigation.navigate('StudentSessionDetail', { sessionId });

  return (
    <Screen refreshing={loading} onRefresh={retry}>
      {topBar}
      <View style={styles.feed}>
        <Card
          accessibilityLabel="Buka profil praktikan"
          accessibilityHint="Membuka layar profil dan pengaturan akun"
          onPress={() => openDockTab(navigation, 'Profile')}
          style={styles.profileCard}
        >
          <CardContent>
            <View style={styles.profileRow}>
              <Avatar name={displayName} size={44} tone="lavender" />
              <View style={styles.profileText}>
                <View style={styles.profileTitleRow}>
                  <Text
                    variant="bodyStrong"
                    numberOfLines={1}
                    style={styles.profileName}
                  >
                    {displayName}
                  </Text>
                  <StatusBadge
                    label={className ?? 'Praktikan'}
                    tone="lavender"
                  />
                </View>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {[user?.nim, user?.email].filter(Boolean).join(' · ') ||
                    'Akun praktikan'}
                </Text>
              </View>
            </View>
          </CardContent>
        </Card>

        {error ? (
          <Banner
            tone="danger"
            title="Aksi presensi terkendala"
            message={error}
            onDismiss={() => reportError(null)}
          />
        ) : null}

        {hero ? (
          <Card
            variant="heroViolet"
            accessibilityLabel={`Detail sesi ${hero.courseName}`}
            accessibilityHint="Membuka detail sesi"
            onPress={() => openDetail(hero.id)}
          >
            <View style={styles.heroContent}>
              <View style={styles.heroTopRow}>
                <StatusBadge
                  label={
                    hero.status === 'open'
                      ? 'Sedang berlangsung'
                      : 'Sesi berikutnya'
                  }
                  tone="lime"
                />
                <View style={styles.heroDateTime}>
                  <Text
                    variant="caption"
                    tone="onDarkMuted"
                    numberOfLines={1}
                    style={styles.heroDate}
                  >
                    {formatSessionDate(hero.startsAt)}
                  </Text>
                  <Text
                    variant="captionStrong"
                    tone="onDark"
                    numberOfLines={1}
                    style={styles.heroTime}
                  >
                    {formatTimeRange(hero.startsAt, hero.endsAt)}
                  </Text>
                </View>
              </View>

              <View style={styles.heroTitle}>
                <View style={styles.heroTitleRow}>
                  <Text
                    variant="subtitle"
                    tone="onDark"
                    numberOfLines={2}
                    style={styles.heroCourseName}
                  >
                    {hero.courseName}
                  </Text>
                  {hero.groupName ? (
                    <StatusBadge label={hero.groupName} tone="lime" />
                  ) : null}
                </View>
                {hero.title ? (
                  <Text variant="body" tone="onDarkMuted" numberOfLines={2}>
                    {hero.title}
                  </Text>
                ) : null}
              </View>

              <View style={styles.heroLabCard}>
                <Ionicons
                  name="business-outline"
                  size={16}
                  color={colors.onPrimary}
                />
                <Text
                  variant="captionStrong"
                  tone="onDark"
                  numberOfLines={1}
                  style={styles.heroLabText}
                >
                  {hero.lab ?? 'Lokasi laboratorium belum ditentukan'}
                </Text>
              </View>

              <View style={styles.heroAction}>
                {record ? (
                  <StatusBadge
                    label={`Hadir ${formatClock(record.checkedInAt)}`}
                    tone="success"
                  />
                ) : hero.status === 'open' ? (
                  <View
                    style={styles.heroCta}
                    accessible={false}
                    importantForAccessibility="no"
                  >
                    <Ionicons
                      name="qr-code-outline"
                      size={18}
                      color={colors.ink}
                    />
                    <Text variant="bodyStrong" tone="ink">
                      Presensi sekarang
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.ink}
                    />
                  </View>
                ) : (
                  <Text variant="caption" tone="onDarkMuted">
                    Dibuka asisten saat sesi dimulai
                  </Text>
                )}
              </View>
            </View>
          </Card>
        ) : classes.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title="Kamu belum ditempatkan di kelas"
            description="Aslab menempatkan Praktikan lewat email, NIM, atau kelas kuliah dan angkatan. Hubungi Aslab bila jadwal belum muncul."
            action={
              <Button
                label="Muat ulang"
                variant="outline"
                icon="refresh-outline"
                onPress={retry}
              />
            }
          />
        ) : (
          <EmptyState
            icon="calendar-outline"
            title="Belum ada sesi mendatang"
            description="Sesi muncul setelah asisten menjadwalkannya. Cek jadwal untuk melihat semua sesi yang tersedia."
            action={
              <Button
                label="Lihat jadwal"
                variant="outline"
                icon="calendar-outline"
                onPress={() => openDockTab(navigation, 'Schedule')}
              />
            }
          />
        )}

        <View style={styles.section}>
          <View style={styles.quickRow}>
            <QuickAction
              icon="document-text-outline"
              label="Izin"
              tone="pink"
              dot={hasUnreadLeave}
              onPress={() => navigation.navigate('StudentLeaveList')}
            />
            <QuickAction
              icon="cash-outline"
              label="Denda"
              tone="lime"
              dot={hasUnreadFine}
              onPress={() => navigation.navigate('StudentFineList')}
            />
            <QuickAction
              icon="map-outline"
              label="Peta Lab"
              tone="violet"
              onPress={() => navigation.navigate('LabMaps')}
            />
          </View>
        </View>

        {needsAction.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title="Jadwal Mendatang" />
            {needsAction.map((s) => (
              <ListRow
                key={s.id}
                title={s.courseName}
                meta={`${formatTimeRange(s.startsAt, s.endsAt)}${s.lab ? ` · ${s.lab}` : ''}`}
                onPress={() => openDetail(s.id)}
                accessibilityHint="Membuka detail sesi untuk presensi"
                trailing={<StatusBadge label="Presensi" tone="violet" />}
              />
            ))}
          </View>
        ) : null}

        {upcoming.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title="Jadwal Minggu Ini"
              actionLabel="Lihat kalender"
              onAction={() => navigation.navigate('Calendar')}
            />
            {upcoming.map((s) => {
              const day = dayParts(s.startsAt);
              return (
                <Card
                  key={s.id}
                  onPress={() => openDetail(s.id)}
                  accessibilityHint="Membuka detail sesi"
                  style={styles.scheduleCard}
                >
                  <View style={styles.dateTile}>
                    <Text variant="overline" tone="muted" numberOfLines={1}>
                      {day.day}
                    </Text>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {day.date}
                    </Text>
                  </View>
                  <View style={styles.scheduleText}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {s.courseName}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {`${formatTimeRange(s.startsAt, s.endsAt)} · ${s.lab ?? s.groupName}`}
                    </Text>
                  </View>
                  <StatusBadge
                    label={STATUS_LABEL[s.status] ?? s.status}
                    tone={STATUS_TONE[s.status] ?? 'neutral'}
                  />
                </Card>
              );
            })}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  feed: { gap: spacing.xl },
  section: { gap: spacing.sm },

  profileCard: {
    backgroundColor: colors.panel,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadow.card,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  profileText: { flex: 1, gap: spacing.xs },
  profileTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  profileName: { flexShrink: 1 },

  heroContent: { padding: spacing.lg, gap: spacing.md },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroDateTime: { alignItems: 'flex-end', flexShrink: 1 },
  heroDate: { textAlign: 'right' },
  heroTime: { flexShrink: 1, textAlign: 'right' },
  heroTitle: { gap: spacing.xs },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroCourseName: { flex: 1 },
  heroLabCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.onInkRaised,
  },
  heroLabText: { flex: 1 },
  heroAction: { marginTop: spacing.xs },
  heroCta: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing['2xl'],
    borderRadius: radius['2xl'],
    backgroundColor: colors.lime,
  },

  scheduleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  dateTile: {
    width: 44,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  scheduleText: { flex: 1, gap: spacing.xs },

  quickRow: { flexDirection: 'row', gap: spacing.sm },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    minHeight: 90,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    ...shadow.card,
  },
  quickIconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    textAlign: 'center',
  },
});
