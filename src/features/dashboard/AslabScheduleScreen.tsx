import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import type { AslabScheduleFilter } from '../../domain/aslabScheduleRules';
import type { Session } from '../../domain/types';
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
import { RootTopBar } from '../shell/RootTopBar';
import { useAslabSchedule } from './useAslabSchedule';

type Props = NativeStackScreenProps<RootStackParamList, 'DockTabs'>;

const FILTER_OPTIONS: SegmentedOption<AslabScheduleFilter>[] = [
  { value: 'all', label: 'Semua' },
  { value: 'today', label: 'Hari ini' },
  { value: 'week', label: 'Minggu ini' },
];

const STATE: Record<
  'live' | 'scheduled' | 'empty',
  { label: string; tone: BadgeTone }
> = {
  live: { label: 'Berlangsung', tone: 'violet' },
  scheduled: { label: 'Terjadwal', tone: 'lime' },
  empty: { label: 'Kosong', tone: 'neutral' },
};

/** Batas sederhana untuk menandai lab dengan peserta banyak. */
const DENSE_PARTICIPANT_LIMIT = 20;

/** Jadwal Aslab: lab sebagai blok utama, sesi di dalamnya bisa dibuka. */
export function AslabScheduleScreen({ navigation }: Props) {
  const [filter, setFilter] = useState<AslabScheduleFilter>('today');
  const vm = useAslabSchedule(filter);
  const { summary } = vm;

  const openSession = (sessionId: string) =>
    navigation.navigate('AssistantSessionDetail', { sessionId });

  return (
    <Screen>
      <RootTopBar subtitle="Portal Aslab" />
      <View style={styles.feed}>
        <Header
          title="Jadwal"
          accent="Aslab"
          description="Sesi per laboratorium dengan konteks asprak dan peserta"
        />
        {!vm.hasScope ? (
          <EmptyState
            icon="school-outline"
            title="Belum ada mata kuliah"
            description="Akunmu belum ditugaskan ke mata kuliah. Hubungi pengelola praktikum agar jadwal lab bisa ditampilkan."
          />
        ) : (
          <>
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
                description="Tidak ada sesi pada rentang ini. Coba filter lain untuk melihat jadwal lab."
              />
            ) : (
              <>
                <SectionHeader
                  title={`${summary.sessionCount} sesi · ${summary.overlapCount} bentrok`}
                />
                {summary.groups.map((group) => {
                  const state = STATE[group.state];
                  const meta = [
                    group.building || 'Lokasi belum diisi',
                    `${group.assistantCount} asprak`,
                    `${group.participantCount} peserta`,
                  ].join(' · ');
                  return (
                    <Card key={group.labId} variant="panel">
                      <CardContent>
                        <CardHeader
                          title={group.labName}
                          trailing={
                            <StatusBadge
                              label={state.label}
                              tone={state.tone}
                            />
                          }
                        />
                        <Text variant="caption" tone="muted" numberOfLines={2}>
                          {meta}
                        </Text>
                        <View style={styles.flags}>
                          {group.overlapCount > 0 ? (
                            <StatusBadge
                              label={`${group.overlapCount} jadwal bentrok`}
                              tone="pink"
                            />
                          ) : null}
                          {group.participantCount >= DENSE_PARTICIPANT_LIMIT ? (
                            <StatusBadge label="Peserta banyak" tone="lime" />
                          ) : null}
                          {group.state === 'empty' ? (
                            <StatusBadge
                              label="Belum ada peserta"
                              tone="neutral"
                            />
                          ) : null}
                        </View>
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
                            {'Belum ada sesi pada rentang ini.'}
                          </Text>
                        ) : null}
                      </CardContent>
                    </Card>
                  );
                })}
              </>
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  feed: { gap: spacing.xl },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
