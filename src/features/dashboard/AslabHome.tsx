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
import { useAssistantSessionsViewModel, useAuth } from '../../state';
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

/** Pola ID otomatis Firestore (20 karakter alfanumerik campuran) agar tidak bocor ke UI. */
const OPAQUE_ID_RE = /^[A-Za-z0-9]{16,}$/;

const ATTENTION_META: Record<
  LabDashboardAttentionKey,
  { tone: BadgeTone; icon: IconName; tileBg: string; iconColor: string }
> = {
  lab_without_assistant: {
    tone: 'lavender',
    icon: 'person-add-outline',
    tileBg: colors.lavenderSubtle,
    iconColor: colors.violet,
  },
  lab_without_participant: {
    tone: 'neutral',
    icon: 'people-outline',
    tileBg: colors.blueSoft,
    iconColor: colors.blue,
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
  overlap: {
    tone: 'pink',
    icon: 'warning-outline',
    tileBg: colors.pinkSoft,
    iconColor: colors.pinkInk,
  },
};

function resolveScopeTitle(
  courseIds: string[],
  dashboardClasses: PracticalClass[],
  allClasses: PracticalClass[],
): string {
  const matchedNames = new Set<string>();
  const combined = [...dashboardClasses, ...allClasses];

  for (const cls of combined) {
    if (
      cls.courseName &&
      (courseIds.includes(cls.courseCode ?? '') || courseIds.includes(cls.id))
    ) {
      matchedNames.add(cls.courseName);
    }
  }

  if (matchedNames.size > 0) {
    const names = Array.from(matchedNames);
    const preview = names.slice(0, SCOPE_PREVIEW).join(' · ');
    const rest = names.length - SCOPE_PREVIEW;
    return rest > 0 ? `${preview} +${rest}` : preview;
  }

  const readableCodes = courseIds.filter((id) => !OPAQUE_ID_RE.test(id));
  if (readableCodes.length > 0) {
    const preview = readableCodes.slice(0, SCOPE_PREVIEW).join(' · ');
    const rest = readableCodes.length - SCOPE_PREVIEW;
    return rest > 0 ? `${preview} · +${rest} MK` : preview;
  }

  return 'Dashboard Laboratorium';
}

/** Beranda Aslab: pemantauan seluruh lab dalam cakupan mata kuliah. */
export function AslabHome({ navigation }: { navigation: Nav }) {
  const { user } = useAuth();
  const assistantVm = useAssistantSessionsViewModel();
  const [period, setPeriod] = useState<DashboardPeriod>('week');
  const [offset, setOffset] = useState(0);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const vm = useAslabDashboard(period, offset);
  const { summary, now } = vm;
  const labIds = useMemo(() => vm.labs.map((lab) => lab.id), [vm.labs]);
  const finance = useAslabFinance(labIds, vm.range);

  const scopeTitle = useMemo(
    () => resolveScopeTitle(vm.courseIds, vm.classes, assistantVm.classes),
    [vm.courseIds, vm.classes, assistantVm.classes],
  );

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
        onPress: () => navigation.navigate('AssistantClassList'),
      },
      {
        key: 'distribution',
        icon: 'swap-horizontal-outline',
        label: 'Distribusi',
        tone: 'lime',
        dot: summary.attention.length > 0,
        onPress: () => navigation.navigate('AslabLabDistribution'),
      },
      {
        key: 'import',
        icon: 'cloud-upload-outline',
        label: 'Impor Data',
        tone: 'pink',
        onPress: () => navigation.navigate('AslabLabImport'),
      },
      {
        key: 'map',
        icon: 'map-outline',
        label: 'Peta Lab',
        tone: 'violet',
        onPress: () => navigation.navigate('LabMaps'),
      },
      {
        key: 'sessions',
        icon: 'time-outline',
        label: 'Semua Sesi',
        tone: 'neutral',
        onPress: () => navigation.navigate('AssistantAllSessions'),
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
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.inkSubtle}
          />
        </View>
      </CardContent>
    </Card>
  );

  if (!vm.hasScope) {
    return (
      <Screen>
        <RootTopBar />
        <View style={styles.feed}>
          {profileCard}
          <EmptyState
            icon="school-outline"
            title="Belum ada mata kuliah"
            description="Akunmu belum ditugaskan ke mata kuliah. Hubungi pengelola praktikum agar dashboard lab bisa ditampilkan."
          />
        </View>
      </Screen>
    );
  }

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
    <Screen>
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
                {`${vm.courseIds.length} mata kuliah dalam cakupan · ${summary.labCount} laboratorium`}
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
                accessibilityLabel="Lengkapi distribusi lab"
                onPress={() => navigation.navigate('AslabLabDistribution')}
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
                  {`${summary.attention.length} hal perlu perhatian · Lengkapi distribusi`}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={colors.onInkMuted}
                />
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
                  Distribusi lab dan jadwal sudah terorganisasi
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
              actionLabel="Lengkapi distribusi"
              onAction={() => navigation.navigate('AslabLabDistribution')}
            />
            <View style={styles.cardList}>
              {summary.attention.map((item) => {
                const meta = ATTENTION_META[item.key];
                const initialAction =
                  item.key === 'lab_without_assistant'
                    ? 'assistant'
                    : item.key === 'lab_without_participant'
                      ? 'participant'
                      : undefined;
                return (
                  <Card
                    key={item.key}
                    variant="panel"
                    onPress={() =>
                      navigation.navigate(
                        'AslabLabDistribution',
                        initialAction ? { initialAction } : undefined,
                      )
                    }
                    accessibilityLabel={`${item.label}, ${item.count}`}
                    accessibilityHint="Membuka layar distribusi laboratorium"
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
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.inkSubtle}
                    />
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
          <SectionHeader
            title={`Jadwal berikutnya (${summary.upcoming.length})`}
            actionLabel={summary.upcoming.length > 0 ? 'Lihat semua' : undefined}
            onAction={() => navigation.navigate('AssistantAllSessions')}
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
              description="Belum ada sesi terjadwal dalam lima minggu ke depan."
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
    flexWrap: 'wrap',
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
