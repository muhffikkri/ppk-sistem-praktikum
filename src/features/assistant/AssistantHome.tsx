import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import { openDockTab } from '../../app/openDockTab';
import { upcomingSessionsToday } from '../../domain/sessionPreviews';
import { isWithinOpenWindow } from '../../domain/sessionRules';
import type { Session } from '../../domain/types';
import { colors, radius, shadow, spacing } from '../../theme/tokens';
import {
  Avatar,
  Banner,
  Button,
  Card,
  CardContent,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  QuickActionGrid,
  Screen,
  SectionHeader,
  SkeletonList,
  StatusBadge,
  Text,
  type QuickAction,
} from '../../shared/ui';
import { formatSessionDate } from '../../shared/format/date';
import { useTransientFeedback } from '../../shared/navigation/useTransientFeedback';
import { useMinuteClock } from '../../shared/time/useMinuteClock';
import { useAssistantSessionsViewModel, useAuth } from '../../state';
import { useAssistantLeaveViewModel } from '../leave/useAssistantLeaveViewModel';
import { RootTopBar } from '../shell/RootTopBar';
import { formatTimeRange } from '../student/formatters';

type Nav = NativeStackNavigationProp<RootStackParamList, 'DockTabs'>;

const UPCOMING_PREVIEW_LIMIT = 2;
const MONTH_SHORT = new Intl.DateTimeFormat('id-ID', { month: 'short' });

/** "A" -> "Kelas A", tanpa menggandakan "Kelas" pada data yang sudah lengkap. */
function classLabel(groupName: string): string {
  const name = groupName.trim();
  if (!name) return 'Belum ditentukan';
  if (/^kelas\b/i.test(name)) return name;
  if (/^kelompok\b/i.test(name)) {
    return `Kelas ${name.replace(/^kelompok\s+/i, '')}`;
  }
  return `Kelas ${name}`;
}

function UpcomingSessionCard({
  session,
  onPress,
}: {
  session: Session;
  onPress: () => void;
}) {
  return (
    <Card
      onPress={onPress}
      accessibilityHint="Membuka detail sesi"
      style={styles.scheduleCard}
    >
      <View style={styles.dateTile}>
        <Text variant="captionStrong" tone="violet">
          {new Date(session.startsAt).getDate()}
        </Text>
        <Text variant="caption" tone="muted">
          {MONTH_SHORT.format(new Date(session.startsAt))}
        </Text>
      </View>
      <View style={styles.scheduleText}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {session.courseName}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {[
            session.groupName,
            session.title,
            formatTimeRange(session.startsAt, session.endsAt),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <StatusBadge
        label={session.status === 'open' ? 'Berlangsung' : 'Terjadwal'}
        tone={session.status === 'open' ? 'violet' : 'lime'}
      />
    </Card>
  );
}

export function AssistantHome({ navigation }: { navigation: Nav }) {
  const { user } = useAuth();
  const vm = useAssistantSessionsViewModel();
  const leave = useAssistantLeaveViewModel();
  const [confirmClose, setConfirmClose] = useState(false);
  const [busy, setBusy] = useState(false);
  const { feedback, showFeedback, clearFeedback } = useTransientFeedback();
  const now = useMinuteClock();

  const topBar = <RootTopBar />;

  if (vm.loading) {
    return (
      <Screen>
        {topBar}
        <SkeletonList variant="hero" count={2} label="Memuat sesi…" />
      </Screen>
    );
  }
  if (vm.error) {
    return (
      <Screen>
        {topBar}
        <ErrorState
          title="Gagal memuat sesi"
          message={vm.error}
          hint="Periksa koneksi internet lalu coba lagi"
          onRetry={vm.retry}
        />
      </Screen>
    );
  }

  const today = now;
  const isSameDay = (iso: string) => {
    const d = new Date(iso);
    return (
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate()
    );
  };
  const todaySessions = vm.sessions.filter((s) => isSameDay(s.startsAt));

  const byStart = [...vm.sessions].sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
  );
  const active =
    todaySessions.find((s) => s.status === 'open') ??
    byStart.find((s) => s.status === 'open') ??
    byStart.find((s) => s.status === 'scheduled');
  const canOpenActive =
    active?.status === 'scheduled' && isWithinOpenWindow(active, now.getTime());

  const pending = leave.leaveRequests.filter((r) => r.status === 'pending');
  const records = active ? vm.getAttendanceForSession(active.id) : [];
  const participants = active
    ? (active.participantIds ??
      vm.getClassById(active.classId ?? '')?.participantIds ??
      [])
    : [];

  const upcomingPreview = upcomingSessionsToday(
    vm.sessions.filter((session) => session.id !== active?.id),
    today,
    UPCOMING_PREVIEW_LIMIT,
  );

  const run = async (kind: 'open' | 'close') => {
    if (!active || busy) return;
    setBusy(true);
    const result =
      kind === 'open'
        ? await vm.openSession(active.id)
        : await vm.closeSession(active.id);
    setBusy(false);
    setConfirmClose(false);
    showFeedback(
      result.ok
        ? {
            tone: 'success',
            title: kind === 'open' ? 'Sesi dibuka' : 'Sesi ditutup',
            message: active.courseName,
          }
        : {
            tone: 'danger',
            title: kind === 'open' ? 'Sesi gagal dibuka' : 'Sesi gagal ditutup',
            message: result.message,
          },
    );
  };

  const displayName = user?.displayName?.trim() || 'Asprak';

  const quickActions: QuickAction[] = [
    {
      key: 'sessions',
      icon: 'calendar-outline',
      label: 'Semua sesi',
      tone: 'lime',
      onPress: () => navigation.navigate('AssistantAllSessions'),
    },
    {
      key: 'classes',
      icon: 'school-outline',
      label: 'Daftar kelas',
      tone: 'blue',
      onPress: () => navigation.navigate('AssistantClassList'),
    },
    {
      key: 'maps',
      icon: 'map-outline',
      label: 'Peta lab',
      tone: 'violet',
      onPress: () => navigation.navigate('LabMaps'),
    },
    {
      key: 'leave',
      icon: 'document-text-outline',
      label: 'Periksa izin',
      tone: 'pink',
      dot: pending.length > 0,
      onPress: () => navigation.navigate('AssistantLeaveReviewList'),
    },
  ];

  return (
    <Screen
      refreshing={vm.loading || leave.loading}
      onRefresh={() => {
        vm.retry();
        leave.retry();
      }}
    >
      {topBar}
      <View style={styles.feed}>
        <Card
          accessibilityLabel="Buka profil"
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
                  <StatusBadge label="Asprak" tone="lavender" />
                </View>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {user?.email || 'Akun Asprak'}
                </Text>
              </View>
            </View>
          </CardContent>
        </Card>

        {feedback ? (
          <Banner
            tone={feedback.tone}
            title={feedback.title}
            message={feedback.message}
            onDismiss={clearFeedback}
          />
        ) : null}

        {active ? (
          <Card
            variant="heroViolet"
            accessibilityLabel={`Detail sesi ${active.courseName}`}
            accessibilityHint="Membuka detail sesi"
            onPress={() =>
              navigation.navigate('AssistantSessionDetail', {
                sessionId: active.id,
              })
            }
          >
            <View style={styles.heroContent}>
              <View style={styles.heroTopRow}>
                <StatusBadge
                  label={
                    active.status === 'open'
                      ? 'Sesi berlangsung'
                      : 'Sesi berikutnya'
                  }
                  tone={active.status === 'open' ? 'violet' : 'lime'}
                />
                <View style={styles.heroDateTime}>
                  <Text
                    variant="caption"
                    tone="onDarkMuted"
                    numberOfLines={1}
                    style={styles.heroDate}
                  >
                    {formatSessionDate(active.startsAt)}
                  </Text>
                  <Text
                    variant="captionStrong"
                    tone="onDark"
                    numberOfLines={1}
                    style={styles.heroTime}
                  >
                    {formatTimeRange(active.startsAt, active.endsAt)}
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
                    {active.courseName}
                  </Text>
                  {active.groupName ? (
                    <StatusBadge
                      label={classLabel(active.groupName)}
                      tone="lime"
                    />
                  ) : null}
                </View>
                {active.title ? (
                  <Text variant="body" tone="onDarkMuted" numberOfLines={2}>
                    {active.title}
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
                  {active.lab ?? 'Lab belum ditentukan'}
                </Text>
              </View>

              <View style={styles.heroActionRow}>
                <View style={styles.heroStatPill}>
                  <Ionicons name="people" size={14} color={colors.lime} />
                  <Text variant="captionStrong" tone="onDark">
                    {`Hadir ${records.length}/${participants.length}`}
                  </Text>
                </View>

                {active.status === 'open' ? (
                  <Button
                    label="Tutup sesi"
                    size="sm"
                    variant="destructive"
                    onPress={() => setConfirmClose(true)}
                  />
                ) : canOpenActive ? (
                  <Button
                    label="Buka sesi"
                    size="sm"
                    variant="accent"
                    loading={busy}
                    onPress={() => run('open')}
                  />
                ) : (
                  <Text variant="caption" tone="onDarkMuted">
                    Dibuka saat sesi dimulai
                  </Text>
                )}
              </View>
            </View>
          </Card>
        ) : (
          <EmptyState
            icon="calendar-outline"
            title="Belum ada sesi"
            description="Jadwal kelasmu dibuat Aslab lewat pola mingguan"
            action={
              <Button
                label="Lihat kelas"
                variant="primary"
                onPress={() => navigation.navigate('AssistantClassList')}
              />
            }
          />
        )}

        <QuickActionGrid actions={quickActions} columns={2} />

        {upcomingPreview.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title="Sesi selanjutnya hari ini"
              actionLabel="Lihat semua"
              onAction={() => openDockTab(navigation, 'Schedule')}
            />
            {upcomingPreview.map((session) => (
              <UpcomingSessionCard
                key={session.id}
                session={session}
                onPress={() =>
                  navigation.navigate('AssistantSessionDetail', {
                    sessionId: session.id,
                  })
                }
              />
            ))}
          </View>
        ) : null}

        <ConfirmSheet
          visible={confirmClose}
          title="Tutup sesi?"
          description="Praktikan tidak bisa absen lagi setelah sesi ditutup"
          confirmLabel="Tutup sesi"
          tone="danger"
          loading={busy}
          onConfirm={() => run('close')}
          onCancel={() => setConfirmClose(false)}
        />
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
  heroActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  heroStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.onInkRaised,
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
});
