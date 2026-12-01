import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import {
  defaultEndHour,
  endHourOptions,
  startHourOptions,
} from '../../domain/sessionTimeRules';
import {
  createSchedulePattern,
  type SchedulePatternResult,
} from '../../services/sessionServer/scheduleActions';
import {
  BackButton,
  Banner,
  Button,
  DateTimeField,
  Screen,
  SelectField,
  spacing,
  Text,
  TextField,
} from '../../shared/ui';
import { formatSessionDate } from '../../shared/format/date';
import { useAssistantSessionsViewModel } from '../../state';
import { useLabManagement } from '../labs/useLabManagement';

type Props = NativeStackScreenProps<RootStackParamList, 'SchedulePattern'>;

const START_HOURS = startHourOptions();
const DEFAULT_MEETINGS = '14';
const MAX_MEETINGS = 16;
const DAY_MS = 24 * 60 * 60 * 1000;

const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}.00`;

/** Tanggal lokal (WIB) sebagai YYYY-MM-DD; hari ini menjadi hari pola. */
function localDate(day: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** Aslab membuat pola mingguan satu kelas (asumsi 15); bentrok ditolak worker. */
export function SchedulePatternScreen({ route, navigation }: Props) {
  const { classes } = useAssistantSessionsViewModel();
  const { labs } = useLabManagement();
  const activeLabs = useMemo(() => labs.filter((l) => l.isActive), [labs]);

  const [classId, setClassId] = useState(route.params?.classId ?? '');
  const cls = classes.find((c) => c.id === classId);
  const [pickedLabId, setPickedLabId] = useState<string | null>(null);
  const labId = pickedLabId ?? cls?.labId ?? null;
  const [firstDay, setFirstDay] = useState(() => new Date(Date.now() + DAY_MS));
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(defaultEndHour(8));
  const [meetingText, setMeetingText] = useState(DEFAULT_MEETINGS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SchedulePatternResult | null>(null);

  const meetingCount = Number(meetingText);
  const meetingError =
    Number.isInteger(meetingCount) &&
    meetingCount >= 1 &&
    meetingCount <= MAX_MEETINGS
      ? undefined
      : `Isi 1–${MAX_MEETINGS} pertemuan`;

  const submit = async () => {
    if (!cls || !labId || meetingError) {
      setError(
        !cls ? 'Pilih kelas.' : !labId ? 'Pilih lab.' : (meetingError ?? null),
      );
      return;
    }
    setError(null);
    setSubmitting(true);
    const response = await createSchedulePattern({
      classId: cls.id,
      labId,
      firstDate: localDate(firstDay),
      startHour,
      endHour,
      meetingCount,
    });
    setSubmitting(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setResult(response.data);
  };

  return (
    <Screen withDock={false}>
      <BackButton title="Pola Jadwal" onPress={() => navigation.goBack()} />
      <View style={styles.form}>
        <Text variant="caption" tone="muted">
          Sistem membuat satu sesi tiap minggu pada hari dan jam yang sama.
          Pertemuan yang bentrok tidak dibuat.
        </Text>

        <SelectField
          label="Kelas"
          placeholder="Pilih kelas"
          value={classId || null}
          options={classes.map((c) => ({
            value: c.id,
            label: `${c.courseName} · ${c.groupName}`,
            description: `${c.participantIds.length} Praktikan`,
          }))}
          onChange={(id) => {
            setClassId(id);
            setPickedLabId(null);
            setResult(null);
          }}
        />
        <SelectField
          label="Lab"
          placeholder="Pilih lab"
          value={labId}
          options={activeLabs.map((l) => ({
            value: l.id,
            label: l.name,
            description: l.building,
          }))}
          onChange={setPickedLabId}
        />
        <DateTimeField
          label="Pertemuan pertama"
          mode="date"
          value={firstDay}
          onChange={setFirstDay}
        />
        <View style={styles.row}>
          <View style={styles.cell}>
            <SelectField
              label="Mulai"
              placeholder="Jam mulai"
              value={String(startHour)}
              options={START_HOURS.map((h) => ({
                value: String(h),
                label: hourLabel(h),
              }))}
              onChange={(value) => {
                const next = Number(value);
                setStartHour(next);
                setEndHour(defaultEndHour(next));
              }}
            />
          </View>
          <View style={styles.cell}>
            <SelectField
              label="Selesai"
              placeholder="Jam selesai"
              value={String(endHour)}
              options={endHourOptions(startHour).map((h) => ({
                value: String(h),
                label: hourLabel(h),
              }))}
              onChange={(value) => setEndHour(Number(value))}
            />
          </View>
        </View>
        <TextField
          label="Jumlah pertemuan"
          value={meetingText}
          onChangeText={setMeetingText}
          keyboardType="number-pad"
          error={meetingText ? meetingError : undefined}
        />

        {error ? (
          <Banner tone="danger" title="Pola belum dibuat" message={error} />
        ) : null}
        {result ? (
          <Banner
            tone={result.rejected.length ? 'warning' : 'success'}
            title={`${result.created.length} sesi dibuat`}
            message={
              result.rejected.length
                ? result.rejected
                    .map(
                      (r) =>
                        `Pertemuan ${r.meetingNumber} (${formatSessionDate(r.startsAt)}): ${r.message}`,
                    )
                    .join('\n')
                : 'Semua pertemuan masuk jadwal tanpa bentrok.'
            }
          />
        ) : null}

        <Button
          label={submitting ? 'Membuat sesi…' : 'Buat sesi mingguan'}
          loading={submitting}
          disabled={submitting}
          onPress={() => void submit()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
});
