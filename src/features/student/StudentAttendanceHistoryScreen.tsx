import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';

import type { RootStackParamList } from '../../app/navigation';
import { openDockTab } from '../../app/openDockTab';
import {
  Button,
  EmptyState,
  ErrorState,
  Header,
  IconButton,
  Screen,
  ScreenList,
  SkeletonList,
  SectionHeader,
  SegmentedControl,
  Stack,
  type SegmentedOption,
} from '../../shared/ui';
import { AttendanceRecordCard } from '../attendance/AttendanceRecordCard';
import { AttendanceSummary } from '../attendance/AttendanceSummary';
import {
  isCurrentMonth,
  isCurrentWeek,
  isToday,
  punctualityCounts,
  punctualityOf,
} from '../attendance/punctuality';
import { useStudentAttendanceViewModel } from '../../state';
import { RootTopBar } from '../shell/RootTopBar';
import { formatClock, formatSessionDate, formatTimeRange } from './formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'DockTabs'>;
type Filter = 'all' | 'today' | 'week' | 'month';

const FILTERS: SegmentedOption<Filter>[] = [
  { value: 'all', label: 'Semua' },
  { value: 'today', label: 'Hari ini' },
  { value: 'week', label: 'Minggu ini' },
  { value: 'month', label: 'Bulan ini' },
];

export function StudentAttendanceHistoryScreen({ navigation }: Props) {
  const { attendanceHistory, sessions, loading, error, retry, getSessionById } =
    useStudentAttendanceViewModel();
  const [filter, setFilter] = useState<Filter>('all');
  const [newestFirst, setNewestFirst] = useState(true);

  if (loading) {
    return (
      <Screen>
        <RootTopBar />
        <SkeletonList variant="row" count={5} label="Memuat riwayat…" />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen>
        <RootTopBar />
        <ErrorState
          title="Gagal memuat riwayat"
          message={error}
          onRetry={retry}
        />
      </Screen>
    );
  }

  const counts = punctualityCounts(attendanceHistory, (record) =>
    getSessionById(record.sessionId),
  );
  const total = attendanceHistory.length;
  const rate =
    sessions.length > 0 ? Math.round((total / sessions.length) * 100) : 0;
  const periodCounts: Record<Filter, number> = {
    all: total,
    today: 0,
    week: 0,
    month: 0,
  };
  for (const record of attendanceHistory) {
    if (isToday(record.checkedInAt)) periodCounts.today += 1;
    if (isCurrentWeek(record.checkedInAt)) periodCounts.week += 1;
    if (isCurrentMonth(record.checkedInAt)) periodCounts.month += 1;
  }

  const sorted = [...attendanceHistory].sort((a, b) => {
    const diff = Date.parse(b.checkedInAt) - Date.parse(a.checkedInAt);
    return newestFirst ? diff : -diff;
  });

  const options: SegmentedOption<Filter>[] = FILTERS.map((option) => ({
    ...option,
    label: `${option.label} (${periodCounts[option.value]})`,
  }));

  const visible = sorted.filter((record) => {
    if (filter === 'all') return true;
    if (filter === 'today') return isToday(record.checkedInAt);
    if (filter === 'week') return isCurrentWeek(record.checkedInAt);
    return isCurrentMonth(record.checkedInAt);
  });

  return (
    <ScreenList
      data={visible}
      keyExtractor={(record) => record.id}
      header={
        <>
          <RootTopBar />
          <Header
            title="Riwayat"
            accent="kehadiran"
            trailing={
              <IconButton
                icon="calendar-outline"
                variant="ghost"
                accessibilityLabel="Buka kalender"
                onPress={() => navigation.navigate('Calendar')}
              />
            }
          />
          <Stack gap="sm">
            <AttendanceSummary
              metrics={[
                {
                  key: 'total',
                  label: 'Total sesi',
                  value: `${total} / ${sessions.length} sesi`,
                  caption: 'Catatan presensi valid',
                },
                {
                  key: 'rate',
                  label: 'Persentase',
                  value: sessions.length > 0 ? `${rate}%` : '–',
                  caption:
                    sessions.length > 0
                      ? 'Dari seluruh sesi terdaftar'
                      : 'Belum ada sesi tercatat',
                  captionTone: 'violet',
                },
              ]}
              breakdown={[
                {
                  key: 'onTime',
                  label: 'Tepat waktu',
                  value: counts.onTime,
                },
                {
                  key: 'late',
                  label: 'Terlambat',
                  value: counts.late,
                },
                {
                  key: 'unknown',
                  label: 'Tanpa jadwal',
                  value: counts.unknown,
                },
              ]}
            />
            <Button
              label="Pengajuan Izin"
              variant="soft"
              icon="mail-outline"
              onPress={() => navigation.navigate('StudentLeaveList')}
            />
          </Stack>
          <SegmentedControl
            options={options}
            value={filter}
            onChange={setFilter}
            accessibilityLabel="Filter catatan presensi"
            scrollable
          />
        </>
      }
      sectionHeader={
        <SectionHeader
          title="Semua presensi"
          sortLabel={`Urutkan: ${newestFirst ? 'Terbaru' : 'Terlama'}`}
          sortDirection={newestFirst ? 'desc' : 'asc'}
          onSort={() => setNewestFirst((value) => !value)}
        />
      }
      empty={
        <EmptyState
          icon="time-outline"
          title="Belum ada riwayat presensi"
          description="Presensi yang kamu lakukan akan muncul di sini."
          action={
            <Button
              label="Buka jadwal"
              variant="outline"
              onPress={() => openDockTab(navigation, 'Schedule')}
            />
          }
        />
      }
      renderItem={({ item: record }) => {
        const session = getSessionById(record.sessionId);
        const punctual = punctualityOf(record, session);
        return (
          <AttendanceRecordCard
            title={session?.courseName ?? record.sessionId}
            meta={
              session
                ? `${formatSessionDate(session.startsAt)} · ${formatTimeRange(session.startsAt, session.endsAt)}`
                : 'Sesi tidak diketahui'
            }
            detail={session?.lab ?? session?.groupName}
            detailIcon="location-outline"
            status={{
              label:
                punctual === 'late'
                  ? 'Terlambat'
                  : punctual === 'onTime'
                    ? 'Tepat waktu'
                    : 'Tanpa jadwal',
              tone:
                punctual === 'late'
                  ? 'pink'
                  : punctual === 'onTime'
                    ? 'success'
                    : 'neutral',
            }}
            time={formatClock(record.checkedInAt)}
            timeLabel="Hadir"
            onPress={() =>
              navigation.navigate('StudentSessionDetail', {
                sessionId: record.sessionId,
              })
            }
          />
        );
      }}
    />
  );
}
