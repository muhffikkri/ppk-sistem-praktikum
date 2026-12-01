import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import { canManageLabMaster } from '../../domain/asprakScope';
import type { Session } from '../../domain/types';
import { spacing } from '../../theme/tokens';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  IconButton,
  Screen,
  SectionHeader,
  SegmentedControl,
  SkeletonList,
  StatusBadge,
  Text,
  type BadgeTone,
  type SegmentedOption,
} from '../../shared/ui';
import { useAssistantSessionsViewModel, useAuth } from '../../state';
import { useAssistantLeaveViewModel } from '../leave/useAssistantLeaveViewModel';
import { formatSessionDate, formatTimeRange } from '../student/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'DockTabs'>;
type Filter = 'all' | Exclude<Session['status'], 'cancelled'>;

const FILTERS: SegmentedOption<Filter>[] = [
  { value: 'all', label: 'Semua' },
  { value: 'open', label: 'Terbuka' },
  { value: 'scheduled', label: 'Terjadwal' },
  { value: 'closed', label: 'Tertutup' },
];

const STATUS_LABEL: Record<Session['status'], string> = {
  open: 'Terbuka',
  scheduled: 'Terjadwal',
  closed: 'Tertutup',
  cancelled: 'Dibatalkan',
  missed: 'Terlewat',
};

const STATUS_TONE: Record<Session['status'], BadgeTone> = {
  open: 'violet',
  scheduled: 'lime',
  closed: 'neutral',
  cancelled: 'danger',
  missed: 'pink',
};

const CLOSED_PREVIEW = 2;

type SessionCardProps = {
  session: Session;
  presentCount: number;
  participantCount: number;
  pendingLeaveCount: number;
  onPress: () => void;
};

function SessionCard({
  session,
  presentCount,
  participantCount,
  pendingLeaveCount,
  onPress,
}: SessionCardProps) {
  const isDone = session.status !== 'open' && session.status !== 'scheduled';
  const place = [session.groupName, session.lab ?? 'Lab belum ditentukan']
    .filter(Boolean)
    .join(' · ');

  return (
    <Card
      onPress={onPress}
      accessibilityHint="Membuka detail sesi"
      style={styles.card}
    >
      <View style={styles.cardHeaderRow}>
        <Text
          variant="bodyStrong"
          tone={isDone ? 'muted' : 'ink'}
          numberOfLines={2}
          style={styles.cardTitle}
        >
          {session.courseName}
        </Text>
        <StatusBadge
          label={STATUS_LABEL[session.status]}
          tone={STATUS_TONE[session.status]}
        />
      </View>
      {session.title ? (
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {session.title}
        </Text>
      ) : null}
      <Text variant="label" tone={isDone ? 'muted' : 'ink'} numberOfLines={1}>
        {`${formatSessionDate(session.startsAt)} · ${formatTimeRange(session.startsAt, session.endsAt)}`}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {`${place} · Hadir ${presentCount}/${participantCount}`}
      </Text>
      {!isDone && pendingLeaveCount > 0 ? (
        <Text variant="captionStrong" tone="pink" numberOfLines={1}>
          {`${pendingLeaveCount} izin menunggu diperiksa`}
        </Text>
      ) : null}
    </Card>
  );
}

export function AssistantScheduleScreen({ navigation }: Props) {
  const { user } = useAuth();
  const isAslab = canManageLabMaster(user?.role);
  const { sessions, classes, getAttendanceForSession, loading, error, retry } =
    useAssistantSessionsViewModel();
  const { leaveRequests } = useAssistantLeaveViewModel();
  const [filter, setFilter] = useState<Filter>('all');
  const [showAllClosed, setShowAllClosed] = useState(false);

  if (loading) {
    return (
      <Screen>
        <SkeletonList variant="card" count={4} label="Memuat jadwal…" />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen>
        <ErrorState
          title="Gagal memuat jadwal"
          message={error}
          onRetry={retry}
        />
      </Screen>
    );
  }

  const sorted = [...sessions].sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
  );

  const statuses: Session['status'][] =
    filter === 'all'
      ? ['open', 'scheduled', 'missed', 'closed', 'cancelled']
      : [filter];
  const groups = statuses
    .map((status) => ({
      status,
      items: sorted.filter((session) => session.status === status),
    }))
    .filter((group) => group.items.length > 0);

  const sessionStats = (session: Session) => {
    const presentCount = getAttendanceForSession(session.id).length;
    const participantCount =
      session.participantIds ??
      classes.find((cls) => cls.id === session.classId)?.participantIds ??
      [];
    const pendingLeaveCount = leaveRequests.filter(
      (request) =>
        request.sessionId === session.id && request.status === 'pending',
    ).length;
    return {
      presentCount,
      participantCount: participantCount.length,
      pendingLeaveCount,
    };
  };

  return (
    <Screen>
      <Header
        title="Jadwal"
        description={
          sorted.length === 0
            ? 'Belum ada sesi yang diampu'
            : `${sorted.length} sesi diampu`
        }
        trailing={
          <IconButton
            icon="calendar-outline"
            variant="ghost"
            accessibilityLabel="Buka kalender"
            onPress={() => navigation.navigate('Calendar')}
          />
        }
      />

      <View style={styles.actionRow}>
        {isAslab ? (
          <View style={styles.actionButton}>
            <Button
              label="Pola jadwal"
              icon="add-outline"
              onPress={() => navigation.navigate('SchedulePattern', {})}
              accessibilityHint="Membuat sesi mingguan untuk satu kelas"
            />
          </View>
        ) : null}
        <View style={styles.actionButton}>
          <Button
            label={isAslab ? 'Kelola kelas' : 'Daftar kelas'}
            variant="outline"
            onPress={() => navigation.navigate('AssistantClassList')}
            accessibilityHint={
              isAslab
                ? 'Mengelola kelas dan peserta praktikum'
                : 'Melihat daftar dan isi kelas praktikum'
            }
          />
        </View>
      </View>

      <SegmentedControl
        options={FILTERS}
        value={filter}
        onChange={setFilter}
        accessibilityLabel="Filter status sesi"
      />

      {groups.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title={
            filter === 'all'
              ? 'Belum ada jadwal'
              : `Tidak ada sesi ${STATUS_LABEL[filter].toLowerCase()}`
          }
          description={
            filter === 'all'
              ? isAslab
                ? 'Buat pola mingguan untuk satu kelas'
                : 'Jadwal dibuat Aslab lewat pola mingguan'
              : 'Pilih status lain'
          }
          action={
            filter === 'all' && isAslab ? (
              <Button
                label="Pola jadwal"
                onPress={() => navigation.navigate('SchedulePattern', {})}
              />
            ) : filter !== 'all' ? (
              <Button
                label="Tampilkan semua"
                variant="outline"
                onPress={() => setFilter('all')}
              />
            ) : undefined
          }
        />
      ) : (
        groups.map(({ status, items }) => {
          const visible =
            status === 'closed' && !showAllClosed
              ? items.slice(0, CLOSED_PREVIEW)
              : items;
          return (
            <View key={status} style={styles.section}>
              <SectionHeader
                title={`${STATUS_LABEL[status]} · ${items.length}`}
              />

              <View style={styles.list}>
                {visible.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    {...sessionStats(session)}
                    onPress={() =>
                      navigation.navigate('AssistantSessionDetail', {
                        sessionId: session.id,
                      })
                    }
                  />
                ))}
              </View>

              {status === 'closed' && items.length > CLOSED_PREVIEW ? (
                <Button
                  label={
                    showAllClosed
                      ? 'Tampilkan lebih sedikit'
                      : `Tampilkan ${items.length - CLOSED_PREVIEW} lainnya`
                  }
                  variant="outline"
                  size="sm"
                  onPress={() => setShowAllClosed((value) => !value)}
                />
              ) : null}
            </View>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  actionButton: { flex: 1 },
  section: { gap: spacing.sm },
  list: { gap: spacing.sm },
  // Card dasar tidak berpadding; tanpa ini teks menempel ke tepi kartu.
  card: { gap: spacing.xs, padding: spacing.md },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardTitle: { flex: 1 },
});
