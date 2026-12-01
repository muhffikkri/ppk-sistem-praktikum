import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import {
  SESSION_FIRST_HOUR,
  blockHourOf,
  defaultEndHour,
  endHourOptions,
  firstFreeHourBlock,
  occupiedHourBlocks,
  startHourOptions,
  validateSessionTimeBlock,
} from '../../domain/sessionTimeRules';
import {
  Banner,
  Button,
  DateTimeField,
  Screen,
  SelectField,
  spacing,
  Text,
  TextField,
  BackButton,
} from '../../shared/ui';
import { formatWeekdayDayMonth } from '../../shared/format/date';
import { useAssistantSessionsViewModel } from '../../state';
import { TimeSlotGrid } from './components/TimeSlotGrid';
import { useLabManagement } from '../labs/useLabManagement';

type Props = NativeStackScreenProps<RootStackParamList, 'AssistantSessionForm'>;

const START_HOURS = startHourOptions();

/** Tanggal dari `day` pada jam bulat `hour`. */
function atHour(day: Date, hour: number): Date {
  const result = new Date(day);
  result.setHours(hour, 0, 0, 0);
  return result;
}

/** Jam mulai bawaan sesi baru: jam bulat berikutnya dalam blok. */
function nextStartHour(now: Date): number {
  const hour = now.getHours() + 1;
  return START_HOURS.includes(hour) ? hour : SESSION_FIRST_HOUR;
}

export function AssistantSessionFormScreen({ route, navigation }: Props) {
  const {
    classes,
    sessions,
    getSessionById,
    getClassById,
    createSession,
    updateSession,
  } = useAssistantSessionsViewModel();
  const {
    labs,
    loading: labsLoading,
    error: labsError,
    canManage: canManageLabs,
  } = useLabManagement();
  const activeLabs = useMemo(() => labs.filter((l) => l.isActive), [labs]);

  const { classId: routeClassId, sessionId } = route.params ?? {};
  const existing = sessionId ? getSessionById(sessionId) : undefined;
  const isEditing = !!sessionId;

  const [classId, setClassId] = useState(
    routeClassId ?? existing?.classId ?? '',
  );
  const [title, setTitle] = useState(existing?.title ?? '');
  // Sesi lama hanya punya label teks; pilih lab dengan nama yang sama bila ada.
  const [pickedLabId, setPickedLabId] = useState<string | null>(
    existing?.labId ?? null,
  );
  // Sesi baru memakai lab tetap kelas (proses bisnis asumsi 8) bila belum dipilih.
  const classLabId = classId ? (getClassById(classId)?.labId ?? null) : null;
  const labId =
    pickedLabId ??
    activeLabs.find(
      (l) =>
        !!existing?.lab &&
        l.name.trim().toLowerCase() === existing.lab.trim().toLowerCase(),
    )?.id ??
    (isEditing ? null : classLabId);

  const selectableLabs = useMemo(() => {
    if (!isEditing || !labId) return activeLabs;
    const existingLab = labs.find((l) => l.id === labId);
    if (!existingLab || existingLab.isActive) return activeLabs;
    return [existingLab, ...activeLabs];
  }, [activeLabs, isEditing, labId, labs]);

  const selectedLab = selectableLabs.find((l) => l.id === labId);
  const [labError, setLabError] = useState<string>();
  const [day, setDay] = useState(
    () => new Date(existing?.startsAt ?? Date.now()),
  );
  // Sesi lama di luar blok jam (mis. 09.31) wajib dipilih ulang.
  const [startHour, setStartHour] = useState<number | null>(() =>
    existing
      ? blockHourOf(new Date(existing.startsAt), START_HOURS)
      : nextStartHour(new Date()),
  );
  const [endHour, setEndHour] = useState<number | null>(() => {
    if (!existing) return startHour === null ? null : defaultEndHour(startHour);
    if (startHour === null) return null;
    return blockHourOf(new Date(existing.endsAt), endHourOptions(startHour));
  });
  const [classError, setClassError] = useState<string>();
  const [endError, setEndError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const editable = isEditing ? existing?.status === 'scheduled' : true;

  const occupiedHours = useMemo(
    () => occupiedHourBlocks(sessions, day, selectedLab ?? null, sessionId),
    [sessions, day, selectedLab, sessionId],
  );

  // Lab/tanggal baru bisa membuat jam terpilih terisi; cari rentang bebas.
  const relocateSelection = (
    nextDay: Date,
    nextLab: { id: string; name: string } | undefined,
  ) => {
    if (startHour === null || endHour === null) return;
    const nextOccupied = occupiedHourBlocks(
      sessions,
      nextDay,
      nextLab ?? null,
      sessionId,
    );
    const free = firstFreeHourBlock(
      nextOccupied,
      startHour,
      endHour - startHour,
    );
    setStartHour(free?.startHour ?? null);
    setEndHour(free?.endHour ?? null);
    setEndError(
      free ? undefined : 'Jam yang dipilih sudah terisi. Pilih rentang lain.',
    );
  };

  const handleSubmit = async () => {
    if (!editable) return;
    setFormError(null);
    setClassError(classId ? undefined : 'Pilih kelas terlebih dahulu');
    setLabError(selectedLab ? undefined : 'Pilih lab tempat praktikum');
    if (startHour === null || endHour === null) {
      setEndError('Pilih rentang waktu sesi');
      return;
    }
    const blocked = Array.from(
      { length: endHour - startHour },
      (_, index) => startHour + index,
    ).some((hour) => occupiedHours.has(hour));
    if (blocked) {
      setEndError('Jam yang dipilih sudah terisi. Pilih rentang lain.');
      return;
    }
    const startsAt = atHour(day, startHour);
    const endsAt = atHour(day, endHour);
    const timeBlock = validateSessionTimeBlock(startsAt, endsAt);
    setEndError(timeBlock.ok ? undefined : timeBlock.message);
    if (!classId || !selectedLab || !timeBlock.ok) return;

    const input = {
      classId,
      title,
      lab: selectedLab.name,
      labId: selectedLab.id,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
    };
    setSubmitting(true);
    try {
      const result =
        isEditing && sessionId
          ? await updateSession(sessionId, input)
          : await createSession(input);
      if (!result.ok) {
        if (result.reason === 'lab_conflict') {
          setLabError(result.message);
          return;
        }
        setFormError(result.message || 'Gagal menyimpan sesi');
        return;
      }
      navigation.goBack();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Gagal menyimpan sesi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen withDock={false}>
      <BackButton
        title={isEditing ? 'Edit Sesi' : 'Buka Sesi Baru'}
        onPress={() => navigation.goBack()}
      />

      <View style={styles.form}>
        <Text variant="caption" tone="muted">
          Informasi Sesi
        </Text>

        {isEditing && !editable ? (
          <Banner
            tone="warning"
            title="Sesi tidak bisa diedit"
            message="Hanya sesi berstatus terjadwal yang bisa diubah."
          />
        ) : null}
        {classes.length === 0 ? (
          <>
            <Banner
              tone="warning"
              title="Belum ada kelas"
              message="Buat kelas dulu sebelum membuat sesi."
            />
            <Button
              label="Buat kelas"
              variant="soft"
              onPress={() => navigation.navigate('AssistantClassForm', {})}
            />
          </>
        ) : (
          <SelectField
            label="Kelas"
            placeholder="Pilih kelas"
            value={classId || null}
            options={classes.map((c) => ({
              value: c.id,
              label: `${c.courseName} · ${c.groupName}`,
              description: `${c.participantIds.length} peserta`,
            }))}
            onChange={(id) => {
              setClassId(id);
              setClassError(undefined);
            }}
            error={classError}
          />
        )}

        <TextField
          label="Judul sesi"
          value={title}
          onChangeText={setTitle}
          placeholder="Mis. Pertemuan 1"
        />

        {labsError ? (
          <Banner tone="danger" title="Gagal memuat lab" message={labsError} />
        ) : !labsLoading && selectableLabs.length === 0 ? (
          <>
            <Banner
              tone="warning"
              title="Belum ada lab"
              message={
                canManageLabs
                  ? 'Tambahkan lab beserta koordinat dan radiusnya agar presensi bisa divalidasi.'
                  : 'Lab dikelola Aslab. Minta Aslab mata kuliah ini menambahkan lab beserta koordinat dan radiusnya.'
              }
            />
            {canManageLabs ? (
              <Button
                label="Tambah lab"
                variant="soft"
                onPress={() => navigation.navigate('AssistantLabForm', {})}
              />
            ) : null}
          </>
        ) : (
          <SelectField
            label="Lokasi lab"
            placeholder={labsLoading ? 'Memuat lab…' : 'Pilih lab'}
            value={labId}
            options={selectableLabs.map((l) => ({
              value: l.id,
              label: l.isActive ? l.name : `${l.name} (Nonaktif)`,
              description: `${l.building} · radius ${l.radiusMeters} m`,
            }))}
            onChange={(id) => {
              setPickedLabId(id);
              setLabError(undefined);
              relocateSelection(
                day,
                selectableLabs.find((l) => l.id === id),
              );
            }}
            error={labError}
          />
        )}

        <DateTimeField
          label="Tanggal"
          mode="date"
          value={day}
          onChange={(value) => {
            setDay(value);
            relocateSelection(value, selectedLab);
          }}
        />

        <View style={styles.timeSection}>
          {selectedLab ? (
            <Text variant="caption" tone="muted">
              {`Ketersediaan di ${selectedLab.name} (${formatWeekdayDayMonth(day)}):`}
            </Text>
          ) : (
            <Text variant="caption" tone="muted">
              Pilih lokasi lab untuk memeriksa ketersediaan jam praktikum.
            </Text>
          )}

          <TimeSlotGrid
            occupiedHours={occupiedHours}
            startHour={startHour}
            endHour={endHour}
            onSelect={(nextStart, nextEnd) => {
              if (!selectedLab) {
                setLabError('Pilih lab tempat praktikum terlebih dahulu');
                return;
              }
              setStartHour(nextStart);
              setEndHour(nextEnd);
              setEndError(undefined);
            }}
          />
          {endError ? (
            <Text variant="caption" tone="danger">
              {endError}
            </Text>
          ) : null}
        </View>

        {formError ? (
          <Banner tone="danger" title="Gagal menyimpan" message={formError} />
        ) : null}

        <Button
          label={
            submitting
              ? isEditing
                ? 'Menyimpan…'
                : 'Membuat sesi…'
              : isEditing
                ? 'Simpan perubahan'
                : 'Buat sesi'
          }
          loading={submitting}
          disabled={submitting || !editable}
          onPress={handleSubmit}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  timeSection: { gap: spacing.xs },
});
