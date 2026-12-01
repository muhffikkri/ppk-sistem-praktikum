import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  COHORT_INVALID,
  STUDENT_CLASS_INVALID,
  normalizeCohort,
  normalizeStudentClass,
  splitIdentifierList,
} from '../../../domain/studentGroup';
import {
  placementMessage,
  type PlacementRequest,
} from '../../../services/sessionServer/enrollment';
import { Banner, Button, spacing, TextField } from '../../../shared/ui';
import { useAssistantSessionsViewModel } from '../../../state';

type Props = { classId: string };

type Notice = { tone: 'success' | 'danger'; message: string };

/**
 * Aslab menempatkan Praktikan lewat daftar email/NIM atau per kelas kuliah +
 * angkatan. Yang belum mendaftar menunggu dan masuk otomatis saat registrasi.
 */
export function ClassPlacementPanel({ classId }: Props) {
  const { placeStudents } = useAssistantSessionsViewModel();
  const [identifiers, setIdentifiers] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [cohort, setCohort] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const submit = async (request: PlacementRequest, reset: () => void) => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await placeStudents(classId, request);
      if (!result.ok) {
        setNotice({ tone: 'danger', message: result.message });
        return;
      }
      setNotice({ tone: 'success', message: placementMessage(result.data) });
      reset();
    } finally {
      setBusy(false);
    }
  };

  const placeList = () => {
    const list = splitIdentifierList(identifiers);
    if (!list.length || busy) return;
    void submit({ identifiers: list }, () => setIdentifiers(''));
  };

  const placeGroup = () => {
    const group = normalizeStudentClass(studentClass);
    const year = normalizeCohort(cohort);
    if (!group || !year) {
      setNotice({
        tone: 'danger',
        message: group ? COHORT_INVALID : STUDENT_CLASS_INVALID,
      });
      return;
    }
    void submit({ studentClass: group, cohort: year }, () => undefined);
  };

  return (
    <View style={styles.panel}>
      <TextField
        label="Email atau NIM Praktikan"
        value={identifiers}
        onChangeText={setIdentifiers}
        placeholder="Satu per baris, atau pisahkan dengan koma"
        autoCapitalize="none"
        autoCorrect={false}
        multiline
        editable={!busy}
      />
      <Button
        label="Tempatkan"
        variant="outline"
        disabled={!identifiers.trim() || busy}
        loading={busy}
        onPress={placeList}
      />
      <View style={styles.row}>
        <View style={styles.cell}>
          <TextField
            label="Kelas kuliah"
            value={studentClass}
            onChangeText={setStudentClass}
            placeholder="A"
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!busy}
          />
        </View>
        <View style={styles.cell}>
          <TextField
            label="Angkatan"
            value={cohort}
            onChangeText={setCohort}
            placeholder="2023"
            keyboardType="number-pad"
            maxLength={4}
            editable={!busy}
          />
        </View>
      </View>
      <Button
        label="Tempatkan satu angkatan"
        variant="outline"
        disabled={!studentClass.trim() || !cohort.trim() || busy}
        onPress={placeGroup}
      />
      {notice ? (
        <Banner
          tone={notice.tone}
          title={notice.tone === 'success' ? 'Penempatan' : 'Gagal'}
          message={notice.message}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
});
