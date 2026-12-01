import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import { canManageLabMaster } from '../../domain/asprakScope';
import {
  DEFAULT_TOLERANCE_MINUTES,
  MAX_TOLERANCE_MINUTES,
  parseToleranceInput,
} from '../../domain/lateToleranceRules';
import {
  loadAssignableUsers,
  type AssignableUser,
} from '../../services/firestore/assignableUserService';
import {
  Avatar,
  BackButton,
  Banner,
  Button,
  ConfirmSheet,
  IconButton,
  ListRow,
  Screen,
  SectionHeader,
  SelectField,
  spacing,
  Text,
  TextField,
} from '../../shared/ui';
import { useAssistantSessionsViewModel, useAuth } from '../../state';
import { useLabManagement } from '../labs/useLabManagement';
import { UserSearchSuggestions } from './components/UserSearchSuggestions';

const MAX_CLASS_ASPRAK = 2;

type Props = NativeStackScreenProps<RootStackParamList, 'AssistantClassForm'>;

export function AssistantClassFormScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const isAslab = canManageLabMaster(user?.role);
  const classId = route.params?.classId ?? null;
  const readOnly = !isAslab;

  useEffect(() => {
    if (!isAslab && !classId) {
      navigation.goBack();
    }
  }, [isAslab, classId, navigation]);

  const {
    getClassById,
    createClass,
    updateClass,
    placeStudentInClass,
    removeParticipant,
    studentsDirectory,
  } = useAssistantSessionsViewModel();

  const existing = classId ? getClassById(classId) : undefined;

  const [courseCode, setCourseCode] = useState(existing?.courseCode ?? '');
  const [courseName, setCourseName] = useState(existing?.courseName ?? '');
  const [groupName, setGroupName] = useState(existing?.groupName ?? '');
  const { labs } = useLabManagement();
  const [labId, setLabId] = useState<string | null>(existing?.labId ?? null);
  const labOptions = labs
    .filter((lab) => lab.isActive || lab.id === labId)
    .map((lab) => ({
      value: lab.id,
      label: lab.name,
      description: lab.building,
    }));
  const [tolerance, setTolerance] = useState(
    String(existing?.toleranceMinutes ?? DEFAULT_TOLERANCE_MINUTES),
  );
  const [assistantsDirectory, setAssistantsDirectory] = useState<
    AssignableUser[]
  >([]);
  const [assistantsLoaded, setAssistantsLoaded] = useState(readOnly);
  const [selectedAsprakIds, setSelectedAsprakIds] = useState<string[]>(() =>
    (existing?.assistantIds ?? [])
      .filter((uid) => {
        if (existing?.createdBy && uid === existing.createdBy) return false;
        if (isAslab && uid === user?.uid) return false;
        return true;
      })
      .slice(0, MAX_CLASS_ASPRAK),
  );
  const [asprakQuery, setAsprakQuery] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [addingParticipant, setAddingParticipant] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removingUid, setRemovingUid] = useState<string | null>(null);

  useEffect(() => {
    if (readOnly) {
      return;
    }
    let cancelled = false;
    loadAssignableUsers('assistant').then((list) => {
      if (cancelled) return;
      setAssistantsDirectory(list);
      setAssistantsLoaded(true);
      if (list.length > 0) {
        const validIds = new Set(list.map((a) => a.uid));
        setSelectedAsprakIds((prev) =>
          prev.filter((uid) => validIds.has(uid)).slice(0, MAX_CLASS_ASPRAK),
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [readOnly]);

  const missing = (value: string) =>
    showErrors && !value.trim() ? 'Wajib diisi' : undefined;
  const toleranceMinutes = parseToleranceInput(tolerance);
  const toleranceError =
    showErrors && toleranceMinutes === null
      ? `Isi 0–${MAX_TOLERANCE_MINUTES} menit`
      : undefined;

  const asprakSearchTerm = asprakQuery.trim().toLowerCase();
  const asprakMatches =
    asprakSearchTerm.length > 0 && selectedAsprakIds.length < MAX_CLASS_ASPRAK
      ? assistantsDirectory
          .filter((a) => {
            if (selectedAsprakIds.includes(a.uid)) return false;
            return (
              a.displayName.toLowerCase().includes(asprakSearchTerm) ||
              a.email.toLowerCase().includes(asprakSearchTerm) ||
              (a.nim?.toLowerCase().includes(asprakSearchTerm) ?? false)
            );
          })
          .slice(0, 5)
      : [];

  const handleSelectAsprak = (asprak: AssignableUser) => {
    setSelectedAsprakIds((prev) => {
      if (prev.includes(asprak.uid) || prev.length >= MAX_CLASS_ASPRAK) {
        return prev;
      }
      return [...prev, asprak.uid];
    });
    setAsprakQuery('');
  };

  const handleRemoveAsprak = (uid: string) => {
    setSelectedAsprakIds((prev) => prev.filter((id) => id !== uid));
  };

  const handleSubmit = async () => {
    setError(null);
    if (
      !courseCode.trim() ||
      !courseName.trim() ||
      !groupName.trim() ||
      toleranceMinutes === null
    ) {
      setShowErrors(true);
      return;
    }
    const input = {
      courseCode: courseCode.trim(),
      courseName: courseName.trim(),
      groupName: groupName.trim(),
      assistantIds: selectedAsprakIds,
      toleranceMinutes,
      labId,
    };
    setSubmitting(true);
    try {
      const result = classId
        ? await updateClass(classId, input)
        : await createClass(input);
      if (!result.ok) {
        setError(result.message || 'Gagal menyimpan kelas');
        return;
      }
      navigation.goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan kelas');
    } finally {
      setSubmitting(false);
    }
  };

  const onAddParticipant = async () => {
    const value = identifier.trim();
    if (!value || !classId || addingParticipant) return;
    setError(null);
    setAddingParticipant(true);
    try {
      const result = await placeStudentInClass(classId, value);
      if (!result.ok) {
        setError(result.message || 'Gagal menambahkan peserta');
        return;
      }
      setIdentifier('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menambahkan peserta');
    } finally {
      setAddingParticipant(false);
    }
  };

  const onConfirmRemove = async () => {
    if (!classId || !removingUid) return;
    const uid = removingUid;
    setRemovingUid(null);
    const result = await removeParticipant(classId, uid);
    if (!result.ok) setError(result.message || 'Gagal menghapus peserta');
  };

  const removing = studentsDirectory.find((s) => s.uid === removingUid);

  return (
    <Screen withDock={false}>
      <BackButton
        title={classId ? 'Detail Kelas' : 'Buat Kelas Baru'}
        onPress={() => navigation.goBack()}
      />

      <View style={styles.form}>
        <Text variant="caption" tone="muted">
          Informasi Kelas
        </Text>
        <TextField
          label="Kode mata kuliah"
          value={courseCode}
          onChangeText={setCourseCode}
          placeholder="Mis. PPK-101"
          autoCapitalize="characters"
          editable={!readOnly}
          error={missing(courseCode)}
        />
        <TextField
          label="Nama mata kuliah"
          value={courseName}
          onChangeText={setCourseName}
          placeholder="Mis. Praktikum Pemrograman"
          editable={!readOnly}
          error={missing(courseName)}
        />
        <TextField
          label="Nama kelas"
          value={groupName}
          onChangeText={setGroupName}
          placeholder="Mis. Kelas A"
          editable={!readOnly}
          error={missing(groupName)}
        />
        <TextField
          label="Toleransi keterlambatan (menit)"
          value={tolerance}
          onChangeText={setTolerance}
          keyboardType="number-pad"
          hint={`0–${MAX_TOLERANCE_MINUTES} menit setelah jadwal atau sesi dibuka, mana yang lebih akhir. Berlaku untuk sesi yang belum dibuka.`}
          editable={!readOnly}
          error={toleranceError}
        />
        {readOnly ? (
          <TextField
            label="Lab tetap"
            value={
              labs.find((lab) => lab.id === labId)?.name ?? 'Belum ditentukan'
            }
            editable={false}
          />
        ) : (
          <SelectField
            label="Lab tetap"
            value={labId}
            onChange={setLabId}
            options={labOptions}
            placeholder="Pilih lab tempat kelas ini praktikum"
          />
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title={`Asprak · ${selectedAsprakIds.length}/${MAX_CLASS_ASPRAK}`}
        />
        {selectedAsprakIds.length === 0 ? (
          <Text variant="body" tone="muted">
            {readOnly
              ? 'Belum ada Asprak yang ditugaskan.'
              : `Belum ada Asprak dipilih. Maksimal ${MAX_CLASS_ASPRAK} Asprak per kelas.`}
          </Text>
        ) : (
          selectedAsprakIds.map((uid) => {
            const profile =
              uid === user?.uid
                ? {
                    uid: user.uid,
                    displayName: user.displayName || 'Asprak',
                    email: user.email,
                  }
                : assistantsDirectory.find((a) => a.uid === uid);
            const title =
              profile?.displayName ??
              (assistantsLoaded ? 'Rekan Asprak' : 'Memuat profil Asprak...');
            return (
              <ListRow
                key={uid}
                title={title}
                meta={readOnly ? undefined : profile?.email}
                leading={
                  <Avatar name={profile?.displayName ?? 'A'} tone="lavender" />
                }
                trailing={
                  !readOnly ? (
                    <IconButton
                      icon="trash-outline"
                      variant="ghost"
                      accessibilityLabel={`Hapus Asprak ${profile?.displayName ?? ''}`}
                      onPress={() => handleRemoveAsprak(uid)}
                    />
                  ) : undefined
                }
              />
            );
          })
        )}
        {!readOnly ? (
          selectedAsprakIds.length < MAX_CLASS_ASPRAK ? (
            <>
              <TextField
                label="Tambah Asprak (maks. 2)"
                value={asprakQuery}
                onChangeText={setAsprakQuery}
                placeholder="Cari nama, NIM, atau email Asprak..."
              />
              <UserSearchSuggestions
                matches={asprakMatches}
                selectedUser={null}
                onSelect={handleSelectAsprak}
                onClearSelection={() => setAsprakQuery('')}
              />
            </>
          ) : (
            <Text variant="caption" tone="muted">
              Kuota {MAX_CLASS_ASPRAK} Asprak per kelas sudah terpenuhi.
            </Text>
          )
        ) : null}
      </View>

      {classId && existing ? (
        <View style={styles.section}>
          <SectionHeader
            title={`Peserta · ${existing.participantIds.length}`}
          />
          {existing.participantIds.length === 0 ? (
            <Text variant="body" tone="muted">
              {readOnly
                ? 'Belum ada peserta di kelas ini.'
                : 'Belum ada peserta. Tambahkan lewat email atau NIM praktikan.'}
            </Text>
          ) : (
            existing.participantIds.map((uid) => {
              const profile = studentsDirectory.find((s) => s.uid === uid);
              return (
                <ListRow
                  key={uid}
                  title={profile?.displayName ?? 'Profil belum termuat'}
                  meta={readOnly ? undefined : profile?.email}
                  leading={<Avatar name={profile?.displayName ?? '?'} />}
                  trailing={
                    !readOnly ? (
                      <IconButton
                        icon="trash-outline"
                        variant="ghost"
                        accessibilityLabel={`Hapus ${profile?.displayName ?? 'peserta'}`}
                        onPress={() => setRemovingUid(uid)}
                      />
                    ) : undefined
                  }
                />
              );
            })
          )}
          {!readOnly ? (
            <TextField
              label="Email atau NIM praktikan"
              value={identifier}
              onChangeText={(text) => {
                setIdentifier(text);
                if (error) setError(null);
              }}
              placeholder="nama@email.com atau NIM"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!addingParticipant}
              onSubmitEditing={onAddParticipant}
              rightAccessory={
                <IconButton
                  icon="person-add-outline"
                  variant="soft"
                  accessibilityLabel="Tambah peserta"
                  disabled={!identifier.trim() || addingParticipant}
                  onPress={onAddParticipant}
                />
              }
            />
          ) : null}
        </View>
      ) : null}

      {error ? <Banner tone="danger" title="Gagal" message={error} /> : null}

      {!readOnly ? (
        <Button
          label={classId ? 'Simpan perubahan' : 'Buat kelas'}
          loading={submitting}
          disabled={submitting}
          onPress={handleSubmit}
        />
      ) : null}

      <ConfirmSheet
        visible={removingUid !== null}
        title="Hapus peserta?"
        description={`${removing?.displayName ?? 'Peserta ini'} akan dikeluarkan dari kelas.`}
        confirmLabel="Hapus"
        tone="danger"
        onConfirm={onConfirmRemove}
        onCancel={() => setRemovingUid(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  section: { gap: spacing.sm },
});
