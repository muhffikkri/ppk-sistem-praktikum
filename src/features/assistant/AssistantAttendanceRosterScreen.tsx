import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';

import type { RootStackParamList } from '../../app/navigation';
import { rosterActionsFor } from '../../domain/rosterActionRules';
import {
  studentIdentityMeta,
  type SessionRosterEntry,
  type StudentAttendanceStatus,
} from '../../domain/sessionRecapRules';
import {
  Avatar,
  Banner,
  AvatarTone,
  EmptyState,
  Screen,
  ScreenList,
  SkeletonList,
  SectionHeader,
  SegmentedControl,
  BackButton,
  BadgeTone,
  SegmentedOption,
} from '../../shared/ui';
import { AttendanceRecordCard } from '../attendance/AttendanceRecordCard';
import { AttendanceSummary } from '../attendance/AttendanceSummary';
import { useAssistantSessionsViewModel } from '../../state';
import { formatClock } from './formatters';
import { RosterActionSheet } from './RosterActionSheet';
import { useSessionRosterRecap } from './useAssistantSessionDetail';
import { useRosterAction } from './useRosterAction';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'AssistantAttendanceRoster'
>;

type FilterType = 'all' | StudentAttendanceStatus;

type StatusPresentation = {
  badgeTone: BadgeTone;
  badgeLabel: string;
  avatarTone: AvatarTone;
};

const LEAVE_STATUS_LABEL: Record<
  NonNullable<SessionRosterEntry['leaveStatus']>,
  string
> = {
  pending: 'Izin menunggu',
  approved: 'Izin disetujui',
  rejected: 'Izin ditolak',
  cancelled: 'Izin dibatalkan',
  expired: 'Izin kedaluwarsa',
};

const STATUS_PRESENTATION: Record<StudentAttendanceStatus, StatusPresentation> =
  {
    present: { badgeTone: 'lime', badgeLabel: 'Hadir', avatarTone: 'lime' },
    excused: { badgeTone: 'lavender', badgeLabel: 'Izin', avatarTone: 'pink' },
    absent: {
      badgeTone: 'neutral',
      badgeLabel: 'Belum hadir',
      avatarTone: 'lavender',
    },
  };

export function AssistantAttendanceRosterScreen({ route, navigation }: Props) {
  const { sessionId } = route.params;
  const { error, loading } = useAssistantSessionsViewModel();
  const { session, recap } = useSessionRosterRecap(sessionId);

  const [filter, setFilter] = useState<FilterType>('all');
  const [newestFirst, setNewestFirst] = useState(true);
  const [target, setTarget] = useState<SessionRosterEntry | null>(null);
  const rosterAction = useRosterAction(sessionId);

  const filterOptions = useMemo<SegmentedOption<FilterType>[]>(
    () => [
      { value: 'all', label: `Semua (${recap.summary.total})` },
      { value: 'present', label: `Hadir (${recap.summary.presentCount})` },
      { value: 'excused', label: `Izin (${recap.summary.excusedCount})` },
      { value: 'absent', label: `Belum (${recap.summary.absentCount})` },
    ],
    [recap.summary],
  );

  const displayedEntries = useMemo(() => {
    const filtered =
      filter === 'all'
        ? recap.entries
        : recap.entries.filter((entry) => entry.status === filter);
    const timeOf = (entry: SessionRosterEntry) =>
      entry.checkedInAt ? Date.parse(entry.checkedInAt) : 0;
    return [...filtered].sort((a, b) =>
      newestFirst ? timeOf(b) - timeOf(a) : timeOf(a) - timeOf(b),
    );
  }, [recap.entries, filter, newestFirst]);

  if (!session) {
    return (
      <Screen withDock={false}>
        <BackButton
          title="Rekapitulasi Kehadiran"
          onPress={() => navigation.goBack()}
        />
        {loading && !error ? (
          <SkeletonList
            variant="row"
            count={5}
            label="Memuat rekap presensi…"
          />
        ) : (
          <EmptyState
            icon="alert-circle-outline"
            title="Sesi tidak ditemukan"
            description="Rekap tidak dapat ditampilkan karena sesi tidak tersedia."
          />
        )}
      </Screen>
    );
  }

  const { total, presentCount } = recap.summary;
  const targetActions = target ? rosterActionsFor(target, session) : [];
  const rate = total > 0 ? Math.round((presentCount / total) * 100) : 0;

  return (
    <>
      <ScreenList
        withDock={false}
        data={displayedEntries}
        keyExtractor={(record: SessionRosterEntry) => record.studentId}
        header={
          <>
            <BackButton
              title="Rekapitulasi Kehadiran"
              onPress={() => navigation.goBack()}
            />

            {error ? (
              <Banner
                tone="danger"
                title="Gagal memuat rekap kehadiran"
                message={error}
              />
            ) : null}
            <AttendanceSummary
              metrics={[
                {
                  key: 'total',
                  label: 'Total peserta',
                  value: total,
                  badgeTone: 'success',
                  caption: 'Peserta pada sesi',
                },
                {
                  key: 'rate',
                  label: 'Kehadiran',
                  value: `${rate}%`,
                  caption: 'Hadir dari seluruh peserta',
                  captionTone: 'violet',
                },
              ]}
            />
            <SegmentedControl
              options={filterOptions}
              value={filter}
              onChange={setFilter}
              accessibilityLabel="Filter kehadiran"
              scrollable
            />
          </>
        }
        sectionHeader={
          <SectionHeader
            title="Daftar kehadiran"
            sortLabel={`Urutkan: ${newestFirst ? 'Terbaru' : 'Terlama'}`}
            sortDirection={newestFirst ? 'desc' : 'asc'}
            onSort={() => setNewestFirst((value) => !value)}
          />
        }
        empty={
          <EmptyState
            icon="people-outline"
            title="Tidak ada data"
            description="Tidak ada peserta pada kategori kehadiran ini."
          />
        }
        renderItem={({ item: record }: { item: SessionRosterEntry }) => {
          const presentation = STATUS_PRESENTATION[record.status];
          const isLate =
            record.status === 'present' && record.punctuality === 'late';
          const badgeTone: BadgeTone = isLate ? 'pink' : presentation.badgeTone;
          const avatarTone: AvatarTone = isLate
            ? 'pink'
            : presentation.avatarTone;
          const badgeLabel = isLate
            ? record.minutesLate
              ? `Terlambat (${record.minutesLate}m)`
              : 'Terlambat'
            : record.status === 'present' && record.punctuality === 'ontime'
              ? 'Tepat waktu'
              : presentation.badgeLabel;

          const identity = studentIdentityMeta(record);
          const leaveMeta = record.leaveStatus
            ? [LEAVE_STATUS_LABEL[record.leaveStatus], record.leaveReason]
                .filter(Boolean)
                .join(' · ')
            : '';
          const manualMeta = record.manualAttendance
            ? 'Absen manual'
            : record.manualLeave
              ? 'Izin manual'
              : '';
          const meta = [identity, manualMeta, leaveMeta]
            .filter(Boolean)
            .join(' · ');
          const hasActions = rosterActionsFor(record, session).length > 0;

          return (
            <AttendanceRecordCard
              leading={<Avatar name={record.studentName} tone={avatarTone} />}
              title={record.studentName}
              meta={meta || 'Tanpa keterangan identitas'}
              status={{ label: badgeLabel, tone: badgeTone }}
              time={record.checkedInAt ? formatClock(record.checkedInAt) : '–'}
              timeLabel={record.checkedInAt ? 'Hadir' : 'Belum'}
              timeTone={record.checkedInAt ? 'ink' : 'muted'}
              onPress={hasActions ? () => setTarget(record) : undefined}
            />
          );
        }}
      />
      {target && targetActions.length > 0 ? (
        <RosterActionSheet
          key={target.studentId}
          entry={target}
          actions={targetActions}
          state={rosterAction}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </>
  );
}
