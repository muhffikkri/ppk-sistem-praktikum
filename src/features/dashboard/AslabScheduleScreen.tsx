import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import type { AslabScheduleFilter } from '../../domain/aslabScheduleRules';
import type { Session } from '../../domain/types';
import { formatTimeRange } from '../../shared/format/date';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  ErrorState,
  Header,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
  SkeletonList,
  StatusBadge,
  Text,
  type BadgeTone,
  type SegmentedOption,
} from '../../shared/ui';
import { spacing } from '../../theme/tokens';
import {
  sessionStatusLabel,
  sessionStatusTone,
} from '../assistant/components/AssistantSessionCard';
import { useAslabSchedule } from './useAslabSchedule';

type Props = NativeStackScreenProps<RootStackParamList, 'DockTabs'>;

const FILTER_OPTIONS: SegmentedOption<AslabScheduleFilter>[] = [
  { value: 'all', label: 'Semua' },
  { value: 'today', label: 'Hari ini' },
  { value: 'week', label: 'Minggu ini' },
  { value: 'month', label: 'Bulan' },
];

const STATE: Record<
  'live' | 'scheduled' | 'empty',
  { label: string; tone: BadgeTone }
> = {
  live: { label: 'Berlangsung', tone: 'violet' },
  scheduled: { label: 'Terjadwal', tone: 'lime' },
  empty: { label: 'Kosong', tone: 'neutral' },
};

/** Jadwal Aslab: lab sebagai blok utama, sesi di dalamnya bisa dibuka. */
export function AslabScheduleScreen({ navigation }: Props) {
  const [filter, setFilter] = useState<AslabScheduleFilter>('today');
  const vm = useAslabSchedule(filter);
  const { summary } = vm;

  const openSession = (sessionId: string) =>
    navigation.navigate('AssistantSessionDetail', { sessionId });

  return (
    <Screen refreshing={vm.refreshing} onRefresh={vm.refresh}>
      <View style={styles.feed}>
        <Header
          title="Jadwal"
          description="Sesi per lab, lengkap dengan Asprak dan peserta"
        />
        <View style={styles.actionRow}>
          <View style={styles.actionButton}>
            <Button
              label="Pola jadwal"
              icon="add-outline"
              onPress={() => navigation.navigate('SchedulePattern', {})}
              accessibilityHint="Membuat sesi mingguan untuk satu kelas"
            />
          </View>
          <View style={styles.actionButton}>
            <Button
              label="Kelola kelas"
              variant="outline"
              onPress={() => navigation.navigate('AssistantClassList')}
              accessibilityHint="Mengelola kelas dan peserta praktikum"
            />
          </View>
        </View>
        <SegmentedControl
          options={FILTER_OPTIONS}
          value={filter}
          onChange={setFilter}
          accessibilityLabel="Filter jadwal Aslab"
        />
        {vm.loading ? (
          <SkeletonList variant="card" count={3} label="Memuat jadwal…" />
        ) : vm.error ? (
          <ErrorState
            title="Gagal memuat jadwal"
            message={vm.error}
            onRetry={vm.retry}
          />
        ) : summary.groups.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title="Belum ada jadwal"
            description="Tidak ada sesi pada rentang ini"
            action={
              filter !== 'all' ? (
                <Button
                  label="Tampilkan semua"
                  variant="outline"
                  onPress={() => setFilter('all')}
                />
              ) : undefined
            }
          />
        ) : (
          <>
            <SectionHeader
              title={
                summary.overlapCount > 0
                  ? `${summary.sessionCount} sesi · ${summary.overlapCount} bentrok`
                  : `${summary.sessionCount} sesi`
              }
            />
            {summary.groups.map((group) => {
              const state = STATE[group.state];
              const meta = [
                group.building || 'Lokasi belum diisi',
                `${group.assistantCount} Asprak`,
                `${group.participantCount} peserta`,
              ].join(' · ');
              return (
                <Card key={group.labId} variant="panel">
                  <CardContent>
                    <CardHeader
                      title={group.labName}
                      trailing={
                        <StatusBadge label={state.label} tone={state.tone} />
                      }
                    />
                    <Text variant="caption" tone="muted" numberOfLines={2}>
                      {meta}
                    </Text>
                    {group.overlapCount > 0 ? (
                      <Text variant="captionStrong" tone="danger">
                        {`${group.overlapCount} jadwal bentrok`}
                      </Text>
                    ) : null}
                    {group.sessions.map((session: Session) => (
                      <ListRow
                        key={session.id}
                        title={session.groupName || session.courseName}
                        meta={`${formatTimeRange(session.startsAt, session.endsAt)} · ${session.participantIds?.length ?? 0} peserta`}
                        trailing={
                          <StatusBadge
                            label={sessionStatusLabel[session.status]}
                            tone={sessionStatusTone[session.status]}
                          />
                        }
                        accessibilityHint="Membuka detail sesi"
                        onPress={() => openSession(session.id)}
                      />
                    ))}
                    {group.sessions.length === 0 ? (
                      <Text variant="caption" tone="muted">
                        Belum ada sesi pada rentang ini
                      </Text>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  feed: { gap: spacing.xl },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  actionButton: { flex: 1 },
});
