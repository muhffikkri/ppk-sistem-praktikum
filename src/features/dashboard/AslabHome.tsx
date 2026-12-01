import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { openDockTab } from '../../app/openDockTab';
import type { RootStackParamList } from '../../app/navigation';
import type {
  DashboardPeriod,
  LabDashboardAttentionKey,
} from '../../domain/labDashboardRules';
import type { PracticalClass } from '../../domain/types';
import { formatWeekdayDayMonth } from '../../shared/format/date';
import {
  Avatar,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  QuickActionGrid,
  Screen,
  SectionHeader,
  Skeleton,
  SkeletonList,
  StatCard,
  StatRow,
  StatusBadge,
  Text,
  type BadgeTone,
  type IconName,
  type QuickAction,
} from '../../shared/ui';
import { colors, radius, shadow, spacing } from '../../theme/tokens';
import { useAuth } from '../../state';
import { RootTopBar } from '../shell/RootTopBar';
import { LabStatusRow, PeriodFilter, SessionActivityRow } from './components';
import { FinanceSection } from './FinanceSection';
import { periodLabel } from './periodLabel';
import { useAslabDashboard } from './useAslabDashboard';
import { useAslabFinance } from './useAslabFinance';

type Nav = NativeStackNavigationProp<RootStackParamList, 'DockTabs'>;

const UPCOMING_LIMIT = 4;
const HISTORY_PREVIEW = 5;
const SCOPE_PREVIEW = 2;

const ATTENTION_META: Record<
  LabDashboardAttentionKey,
  { tone: BadgeTone; icon: IconName; tileBg: string; iconColor: string }
> = {
  class_without_asprak: {
    tone: 'lavender',
    icon: 'person-add-outline',
    tileBg: colors.lavenderSubtle,
    iconColor: colors.violet,
  },
  class_without_participant: {
    tone: 'neutral',
    icon: 'people-outline',
    tileBg: colors.blueSoft,
    iconColor: colors.blue,
  },
  class_without_lab: {
    tone: 'danger',
    icon: 'business-outline',
    tileBg: colors.dangerSoft,
    iconColor: colors.dangerInk,
  },
  session_without_lab: {
    tone: 'danger',
    icon: 'location-outline',
    tileBg: colors.dangerSoft,
    iconColor: colors.dangerInk,
  },
  expired_open: {
    tone: 'danger',
    icon: 'alert-circle-outline',
    tileBg: colors.dangerSoft,
    iconColor: colors.dangerInk,
  },
  missed: {
    tone: 'pink',
    icon: 'calendar-clear-outline',
    tileBg: colors.pinkSoft,
    iconColor: colors.pinkInk,
  },
  overlap: {
    tone: 'pink',
    icon: 'warning-outline',
    tileBg: colors.pinkSoft,
    iconColor: colors.pinkInk,
  },
};

/** Nama mata kuliah dari seluruh kelas: Aslab mengelola semuanya. */
function courseNamesOf(dashboardClasses: PracticalClass[]): string[] {
  return Array.from(
    new Set(
      dashboardClasses
        .map((cls) => cls.courseName.trim())
        .filter((name) => name.length > 0),
    ),
  );
}

function resolveScopeTitle(courseNames: string[]): string {
  if (courseNames.length === 0) return 'Dashboard Laboratorium';
  const preview = courseNames.slice(0, SCOPE_PREVIEW).join(' · ');
  const rest = courseNames.length - SCOPE_PREVIEW;
  return rest > 0 ? `${preview} +${rest}` : preview;
}

/** Beranda Aslab: pemantauan seluruh lab dalam cakupan mata kuliah. */
export function AslabHome({ navigation }: { navigation: Nav }) {
  const { user } = useAuth();
  const [period, setPeriod] = useState<DashboardPeriod>('week');
  const [offset, setOffset] = useState(0);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const vm = useAslabDashboard(period, offset);
  const { summary, now } = vm;
  const labIds = useMemo(() => vm.labs.map((lab) => lab.id), [vm.labs]);
  const finance = useAslabFinance(labIds, vm.range);

  const courseNames = useMemo(() => courseNamesOf(vm.classes), [vm.classes]);
  const scopeTitle = resolveScopeTitle(courseNames);

  const changePeriod = useCallback((next: DashboardPeriod) => {
    setPeriod(next);
    setOffset(0);
    setShowAllHistory(false);
  }, []);
  const changeOffset = useCallback((next: number) => {
    setOffset(next);
    setShowAllHistory(false);
  }, []);
  const openLab = useCallback(
    (labId: string) => navigation.navigate('AssistantLabForm', { labId }),
    [navigation],
  );
  const openSession = useCallback(
    (sessionId: string) =>
      navigation.navigate('AssistantSessionDetail', { sessionId }),
    [navigation],
  );

  const quickActions = useMemo<QuickAction[]>(
    () => [
      {
        key: 'labs',
        icon: 'business-outline',
        label: 'Kelola Lab',
        tone: 'violet',
        onPress: () => navigation.navigate('AssistantLabList'),
      },
      {
        key: 'classes',
        icon: 'school-outline',
        label: 'Kelola Kelas',
        tone: 'blue',
        dot: summary.attention.length > 0,
        onPress: () => navigation.navigate('AssistantClassList'),
      },
      {
        key: 'import',
        icon: 'cloud-upload-outline',
        label: 'Impor Data',
        tone: 'pink',
        onPress: () => navigation.navigate('AslabLabImport'),
      },
      {
        key: 'invite',
        icon: 'person-add-outline',
        label: 'Undang Asprak',
        tone: 'blue',
        onPress: () => navigation.navigate('AslabInviteAssistants'),
      },
      {
        key: 'map',
        icon: 'map-outline',
        label: 'Peta Lab',
        tone: 'violet',
        onPress: () => navigation.navigate('LabMaps'),
      },
    ],
    [navigation, summary.attention.length],
  );

  const displayName = user?.displayName?.trim() || 'Aslab';

  const profileCard = (
    <Card
      accessibilityLabel="Buka profil aslab"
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
              <StatusBadge label="Asisten Laboratorium" tone="lavender" />
            </View>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {user?.email || 'Akun aslab'}
            </Text>
          </View>
        </View>
      </CardContent>
    </Card>
  );

  if (vm.loading) {
    return (
      <Screen>
        <RootTopBar />
        <SkeletonList variant="hero" count={3} label="Memuat dashboard…" />
      </Screen>
    );
  }

  if (vm.error) {
    return (
      <Screen>
        <RootTopBar />
        <ErrorState
          title="Gagal memuat dashboard"
          message={vm.error}
          hint="Periksa koneksi internet lalu coba lagi."
          onRetry={vm.retry}
        />
      </Screen>
    );
  }

  const history = showAllHistory
    ? summary.history
    : summary.history.slice(0, HISTORY_PREVIEW);
  const upcoming = summary.upcoming.slice(0, UPCOMING_LIMIT);

  return (
    <Screen
      refreshing={vm.refreshing || finance.refreshing}
      onRefresh={() => {
        vm.refresh();
        finance.refresh();
      }}
    >
      <RootTopBar />
      <View style={styles.feed}>
        {profileCard}

        <Card variant="heroViolet" interactive={false}>
          <View style={styles.heroContent}>
            <View style={styles.heroTopRow}>
              <StatusBadge
                label={
                  summary.live.length > 0
                    ? `${summary.live.length} Sesi berlangsung`
                    : 'Ringkasan Lab'
                }
                tone="lime"
              />
              <Text
                variant="captionStrong"
                tone="onDark"
                numberOfLines={1}
                style={styles.heroDate}
              >
                {formatWeekdayDayMonth(now)}
              </Text>
            </View>

            <View style={styles.heroTitle}>
              <Text variant="subtitle" tone="onDark" numberOfLines={2}>
                {scopeTitle}
              </Text>
              <Text variant="caption" tone="onDarkMuted" numberOfLines={1}>
                {`${courseNames.length} mata kuliah · ${summary.labCount} laboratorium`}
              </Text>
            </View>

            <View style={styles.heroMetrics}>
              <View style={styles.heroMetricCell}>
                <Text variant="subtitle" tone="onDark" numberOfLines={1}>
                  {String(summary.labCount)}
                </Text>
                <Text variant="caption" tone="onDarkMuted" numberOfLines={1}>
                  Lab dikelola
                </Text>
              </View>
              <View style={styles.heroMetricDivider} />
              <View style={styles.heroMetricCell}>
                <Text variant="subtitle" tone="onDark" numberOfLines={1}>
                  {String(summary.participantCount)}
                </Text>
                <Text variant="caption" tone="onDarkMuted" numberOfLines={1}>
                  Praktikan
                </Text>
              </View>
              <View style={styles.heroMetricDivider} />
              <View style={styles.heroMetricCell}>
                <Text variant="subtitle" tone="onDark" numberOfLines={1}>
                  {String(summary.assistantCount)}
                </Text>
                <Text variant="caption" tone="onDarkMuted" numberOfLines={1}>
                  Asprak
                </Text>
              </View>
            </View>

            {summary.attention.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Lengkapi data kelas"
                onPress={() => navigation.navigate('AssistantClassList')}
                style={({ pressed }) => [
                  styles.heroPill,
                  pressed && styles.heroPillPressed,
                ]}
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={colors.lime}
                />
                <Text
                  variant="captionStrong"
                  tone="onDark"
                  numberOfLines={1}
                  style={styles.heroPillText}
                >
                  {`${summary.attention.length} hal perlu perhatian · Lengkapi data kelas`}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.heroPill}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={16}
                  color={colors.lime}
                />
                <Text
                  variant="captionStrong"
                  tone="onDark"
                  numberOfLines={1}
                  style={styles.heroPillText}
                >
                  Kelas, lab, dan jadwal sudah terorganisasi
                </Text>
              </View>
            )}
          </View>
        </Card>

        <QuickActionGrid actions={quickActions} />

        {summary.attention.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title={`Perlu perhatian (${summary.attention.length})`}
              actionLabel="Kelola kelas"
              onAction={() => navigation.navigate('AssistantClassList')}
            />
            <View style={styles.cardList}>
              {summary.attention.map((item) => {
                const meta = ATTENTION_META[item.key];
                return (
                  <Card
                    key={item.key}
                    variant="panel"
                    onPress={() => navigation.navigate('AssistantClassList')}
                    accessibilityLabel={`${item.label}, ${item.count}`}
                    accessibilityHint="Membuka daftar kelas"
                    style={styles.attentionCard}
                  >
                    <View
                      style={[
                        styles.smallIconTile,
                        { backgroundColor: meta.tileBg },
                      ]}
                    >
                      <Ionicons
                        name={meta.icon}
                        size={18}
                        color={meta.iconColor}
                      />
                    </View>
                    <Text
                      variant="bodyStrong"
                      numberOfLines={1}
                      style={styles.flexText}
                    >
                      {item.label}
                    </Text>
                    <StatusBadge label={String(item.count)} tone={meta.tone} />
                  </Card>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeader
            title={`Sedang berlangsung (${summary.live.length})`}
          />
          {summary.live.length > 0 ? (
            <View style={styles.cardList}>
              {summary.live.map((session) => (
                <SessionActivityRow
                  key={session.id}
                  session={session}
                  withDate={false}
                  nowMs={now.getTime()}
                  onPress={() => openSession(session.id)}
                />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="radio-outline"
              title="Belum ada sesi berlangsung"
              description="Tidak ada sesi praktikum yang sedang dibuka saat ini."
            />
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title={`Jadwal berikutnya (${summary.upcoming.length})`}
            actionLabel={summary.upcoming.length > 0 ? 'Lihat semua' : undefined}
            onAction={() => openDockTab(navigation, 'Schedule')}
          />
          {upcoming.length > 0 ? (
            <View style={styles.cardList}>
              {upcoming.map((session) => (
                <SessionActivityRow
                  key={session.id}
                  session={session}
                  nowMs={now.getTime()}
                  onPress={() => openSession(session.id)}
                />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="calendar-outline"
              title="Belum ada jadwal berikutnya"
              description="Belum ada sesi terjadwal"
            />
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Status laboratorium"
            actionLabel={summary.labs.length > 0 ? 'Kelola' : undefined}
            onAction={() => navigation.navigate('AssistantLabList')}
          />
          {summary.labs.length > 0 ? (
            <View style={styles.cardList}>
              {summary.labs.map((row) => (
                <LabStatusRow key={row.lab.id} row={row} onPress={openLab} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="business-outline"
              title="Belum ada laboratorium"
              description="Tambahkan lab untuk mata kuliah yang kamu kelola."
            />
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader title="Rekap periode" />
          <PeriodFilter
            period={period}
            offset={offset}
            range={vm.range}
            onChangePeriod={changePeriod}
            onChangeOffset={changeOffset}
          />
          {vm.periodLoading ? (
            <Skeleton height={88} />
          ) : (
            <StatRow>
              <StatCard
                variant="panel"
                value={summary.periodSessionCount}
                label="Sesi terlaksana & terjadwal"
              />
              <StatCard
                variant="panel"
                value={summary.periodParticipantCount}
                label="Praktikan dalam jadwal"
              />
            </StatRow>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title={`Riwayat kegiatan (${summary.history.length})`}
            actionLabel={
              summary.history.length > HISTORY_PREVIEW
                ? showAllHistory
                  ? 'Ringkas'
                  : 'Lihat semua'
                : undefined
            }
            onAction={() => setShowAllHistory((value) => !value)}
          />
          {vm.periodLoading ? (
            <SkeletonList count={2} label="Memuat riwayat…" />
          ) : history.length > 0 ? (
            <View style={styles.cardList}>
              {history.map((session) => (
                <SessionActivityRow
                  key={session.id}
                  session={session}
                  nowMs={now.getTime()}
                  onPress={() => openSession(session.id)}
                />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="time-outline"
              title="Belum ada kegiatan"
              description="Tidak ada sesi yang selesai atau dibatalkan pada periode ini."
            />
          )}
        </View>

        <FinanceSection
          finance={finance}
          periodTitle={periodLabel(period, offset, vm.range).title}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  feed: { gap: spacing.xl },
  section: { gap: spacing.sm },
  cardList: { gap: spacing.sm },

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
  profileText: { flex: 1, minWidth: 0, gap: spacing.xs },
  profileTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  profileName: { color: colors.ink, flexShrink: 1 },

  heroContent: { padding: spacing.lg, gap: spacing.md },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroDate: { flexShrink: 1 },
  heroTitle: { gap: spacing.xs },
  heroMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.onInkRaised,
  },
  heroMetricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroMetricDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.onInkSubtle,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.onInkRaised,
  },
  heroPillPressed: { opacity: 0.85 },
  heroPillText: { flex: 1 },

  attentionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadow.card,
  },
  smallIconTile: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexText: { flex: 1, minWidth: 0 },
});
