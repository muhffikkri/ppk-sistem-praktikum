import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import type { AslabRosterEntry } from '../../domain/aslabAnalyticsTypes';
import { formatTimeRange } from '../../shared/format/date';
import {
  BackButton,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  ScreenList,
  SkeletonList,
  StatusBadge,
  Text,
  type BadgeTone,
} from '../../shared/ui';
import { spacing } from '../../theme/tokens';
import { useAslabAttendanceRoster } from './useAslabAttendanceRoster';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'AslabAttendanceRoster'
>;

const STATUS: Record<
  AslabRosterEntry['status'],
  { label: string; tone: BadgeTone }
> = {
  present: { label: 'Hadir', tone: 'lime' },
  excused: { label: 'Izin', tone: 'lavender' },
  absent: { label: 'Absen', tone: 'neutral' },
};

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.metric}>
      <Text variant="bodyStrong" numberOfLines={1}>
        {value}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Detail satu sesi untuk Aslab; data presensi tetap dibaca lewat server. */
export function AslabAttendanceRosterScreen({ route, navigation }: Props) {
  const { sessionId } = route.params;
  const vm = useAslabAttendanceRoster(sessionId);
  const { data } = vm;

  if (vm.loading && !data) {
    return (
      <Screen withDock={false}>
        <BackButton title="Rekap Sesi" onPress={() => navigation.goBack()} />
        <SkeletonList label="Memuat rekap sesi…" />
      </Screen>
    );
  }

  if (vm.error || !data) {
    return (
      <Screen withDock={false}>
        <BackButton title="Rekap Sesi" onPress={() => navigation.goBack()} />
        <ErrorState
          title="Gagal memuat rekap sesi"
          message={vm.error ?? 'Rekap sesi tidak tersedia.'}
          onRetry={vm.retry}
        />
      </Screen>
    );
  }

  const { session, entries, summary } = data;

  return (
    <ScreenList
      withDock={false}
      data={entries}
      keyExtractor={(entry: AslabRosterEntry) => entry.studentId}
      empty={
        <EmptyState
          icon="people-outline"
          title="Belum ada peserta"
          description="Sesi ini tidak memiliki daftar praktikan."
        />
      }
      header={
        <>
          <BackButton title="Rekap Sesi" onPress={() => navigation.goBack()} />
          <Text variant="bodyStrong" tone="ink">
            {`${session.groupName} · ${session.courseName}`}
          </Text>
          <Text variant="caption" tone="muted">
            {`${session.lab} · ${formatTimeRange(session.startsAt, session.endsAt)}`}
          </Text>
          <View style={styles.metrics}>
            <Metric value={summary.ontimeCount} label="Tepat" />
            <Metric value={summary.lateCount} label="Terlambat" />
            <Metric value={summary.excusedCount} label="Izin" />
            <Metric value={summary.absentCount} label="Absen" />
          </View>
        </>
      }
      renderItem={({ item }) => {
        const status = STATUS[item.status];
        const meta =
          item.punctuality === 'late'
            ? `Terlambat ${item.minutesLate} menit`
            : item.punctuality === 'ontime'
              ? 'Tepat waktu'
              : item.leaveReason || 'Belum tercatat';
        return (
          <ListRow
            title={item.studentName}
            meta={meta}
            trailing={<StatusBadge label={status.label} tone={status.tone} />}
          />
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', gap: spacing.sm },
  metric: { flex: 1, alignItems: 'center', gap: spacing.xs },
});
