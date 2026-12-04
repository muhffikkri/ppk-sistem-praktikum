import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import type { DashboardPeriod } from '../../domain/labDashboardRules';
import type {
  AslabAttendanceLab,
  AslabAttendanceSession,
} from '../../domain/aslabAnalyticsTypes';
import { formatTimeRange } from '../../shared/format/date';
import {
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  ErrorState,
  Header,
  ListRow,
  Screen,
  SectionHeader,
  SkeletonList,
  StatusBadge,
  Text,
  type BadgeTone,
} from '../../shared/ui';
import { spacing } from '../../theme/tokens';
import { AttendanceDistributionChart } from './AttendanceDistributionChart';
import { PeriodFilter } from './components';
import { useAslabAttendanceAnalytics } from './useAslabAttendanceAnalytics';

type Props = NativeStackScreenProps<RootStackParamList, 'DockTabs'>;

const SESSION_PREVIEW = 3;

const STATUS_LABEL: Record<string, string> = {
  open: 'Terbuka',
  scheduled: 'Terjadwal',
  closed: 'Tertutup',
  cancelled: 'Dibatalkan',
  missed: 'Terlewat',
};

const STATUS_TONE: Record<string, BadgeTone> = {
  open: 'violet',
  scheduled: 'lime',
  closed: 'neutral',
  cancelled: 'danger',
  missed: 'pink',
};

function LabCard({
  lab,
  onOpenSession,
}: {
  lab: AslabAttendanceLab;
  onOpenSession: (sessionId: string) => void;
}) {
  const meta = [
    lab.building || 'Lokasi belum diisi',
    `${lab.assistantIds.length} asprak`,
  ].join(' · ');

  return (
    <Card variant="panel">
      <CardContent>
        <CardHeader
          title={lab.labName}
          trailing={
            <StatusBadge label={`${lab.sessionCount} sesi`} tone="lavender" />
          }
        />
        <Text variant="caption" tone="muted" numberOfLines={2}>
          {meta}
        </Text>
        {lab.studentPreview.length > 0 ? (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {`Hadir: ${lab.studentPreview.join(', ')}`}
          </Text>
        ) : null}
        {lab.sessions.slice(0, SESSION_PREVIEW).map((session) => (
          <SessionRow
            key={session.id}
            session={session}
            onPress={() => onOpenSession(session.id)}
          />
        ))}
        {lab.sessions.length > SESSION_PREVIEW ? (
          <Text variant="caption" tone="muted">
            {`+${lab.sessions.length - SESSION_PREVIEW} sesi lainnya di lab ini`}
          </Text>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SessionRow({
  session,
  onPress,
}: {
  session: AslabAttendanceSession;
  onPress: () => void;
}) {
  return (
    <ListRow
      title={session.groupName || session.courseName}
      meta={formatTimeRange(session.startsAt, session.endsAt)}
      trailing={
        <StatusBadge
          label={STATUS_LABEL[session.status] ?? session.status}
          tone={STATUS_TONE[session.status] ?? 'neutral'}
        />
      }
      accessibilityHint="Membuka rekap peserta sesi"
      onPress={onPress}
    />
  );
}

/** Presensi Aslab: grafik ringkas dan kartu per lab dengan drill-down. */
export function AslabAttendanceScreen({ navigation }: Props) {
  const [period, setPeriod] = useState<DashboardPeriod>('week');
  const [offset, setOffset] = useState(0);
  const vm = useAslabAttendanceAnalytics(period, offset);
  const changePeriod = (next: DashboardPeriod) => {
    setPeriod(next);
    setOffset(0);
  };

  const openSession = (sessionId: string) =>
    navigation.navigate('AslabAttendanceRoster', { sessionId });

  return (
    <Screen refreshing={vm.refreshing} onRefresh={vm.refresh}>
      <View style={styles.feed}>
        <Header
          title="Presensi"
          description="Kehadiran per lab dalam periode terpilih"
        />
        <PeriodFilter
          period={period}
          offset={offset}
          range={vm.range}
          onChangePeriod={changePeriod}
          onChangeOffset={setOffset}
        />
        {vm.loading ? (
          <SkeletonList
            variant="card"
            count={3}
            label="Memuat rekap presensi…"
          />
        ) : vm.error || !vm.data ? (
          <ErrorState
            title="Gagal memuat rekap presensi"
            message={vm.error ?? 'Data rekap tidak tersedia.'}
            onRetry={vm.retry}
          />
        ) : (
          <>
            <SectionHeader
              title={`Ringkasan (${vm.data.totals.sessions} sesi)`}
            />
            <AttendanceDistributionChart
              trend={vm.data.trend}
              period={period}
              range={vm.range}
            />
            <SectionHeader title={`Laboratorium (${vm.data.labs.length})`} />
            {vm.data.labs.length > 0 ? (
              vm.data.labs.map((lab) => (
                <LabCard
                  key={lab.labId}
                  lab={lab}
                  onOpenSession={openSession}
                />
              ))
            ) : (
              <EmptyState
                icon="checkmark-done-outline"
                title="Belum ada presensi"
                description="Rekap muncul setelah sesi pada periode ini memiliki catatan kehadiran."
              />
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  feed: { gap: spacing.xl },
});
