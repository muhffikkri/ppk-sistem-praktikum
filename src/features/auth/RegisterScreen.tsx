import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AuthStackParamList } from '../../app/navigation';
import { normalizeNim, NIM_INVALID } from '../../domain/nim';
import {
  COHORT_INVALID,
  STUDENT_CLASS_INVALID,
  normalizeCohort,
  normalizeStudentClass,
} from '../../domain/studentGroup';
import { isFirebaseConfigured } from '../../services/firebase';
import {
  Banner,
  Button,
  IconButton,
  Screen,
  spacing,
  Text,
  TextField,
  BackButton,
} from '../../shared/ui';
import { useAuth } from '../../state';
import { AuthSwitchLink } from './AuthSwitchLink';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

const NAME_TOO_SHORT = 'Nama lengkap minimal 2 karakter.';
const EMAIL_REQUIRED = 'Email wajib diisi.';
const PASSWORD_TOO_SHORT = 'Password minimal 6 karakter.';
const FIELD_MESSAGES: string[] = [
  NAME_TOO_SHORT,
  EMAIL_REQUIRED,
  PASSWORD_TOO_SHORT,
  NIM_INVALID,
  STUDENT_CLASS_INVALID,
  COHORT_INVALID,
];

export function RegisterScreen({ navigation }: Props) {
  const { register, clearError } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nim, setNim] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [cohort, setCohort] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);

  const activeError = localError ?? registerError;
  // Validation messages render under their own field; everything else is a banner.
  const bannerError =
    localError && FIELD_MESSAGES.includes(localError) ? null : activeError;
  const nameError = localError === NAME_TOO_SHORT ? localError : undefined;
  const emailError = localError === EMAIL_REQUIRED ? localError : undefined;
  const passwordError =
    localError === PASSWORD_TOO_SHORT ? localError : undefined;
  const nimError = localError === NIM_INVALID ? localError : undefined;
  const studentClassError =
    localError === STUDENT_CLASS_INVALID ? localError : undefined;
  const cohortError = localError === COHORT_INVALID ? localError : undefined;

  const clearRegisterError = () => {
    setRegisterError(null);
    clearError();
  };

  const leaveScreen = () => {
    setLocalError(null);
    setRegisterError(null);
    clearError();
    navigation.goBack();
  };

  const handleRegister = async () => {
    setLocalError(null);
    setRegisterError(null);

    if (displayName.trim().length < 2) {
      setLocalError(NAME_TOO_SHORT);
      return;
    }
    if (!normalizeNim(nim)) {
      setLocalError(NIM_INVALID);
      return;
    }
    if (!normalizeStudentClass(studentClass)) {
      setLocalError(STUDENT_CLASS_INVALID);
      return;
    }
    if (!normalizeCohort(cohort)) {
      setLocalError(COHORT_INVALID);
      return;
    }
    if (!email.trim()) {
      setLocalError(EMAIL_REQUIRED);
      return;
    }
    if (password.length < 6) {
      setLocalError(PASSWORD_TOO_SHORT);
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        displayName,
        email,
        password,
        nim,
        studentClass,
        cohort,
      });
      if (!res.ok) {
        setRegisterError(res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen withDock={false}>
      <BackButton onPress={leaveScreen} />

      <View style={styles.titleBlock}>
        <Text variant="display">Daftar</Text>
        <Text variant="body" tone="muted">
          Kelas kuliah dan angkatan dipakai untuk menempatkan Anda ke kelas
          praktikum
        </Text>
      </View>

      {!isFirebaseConfigured ? (
        <Banner
          title="Konfigurasi Firebase belum diisi"
          message="Salin .env.example menjadi .env, lalu isi EXPO_PUBLIC_FIREBASE_*"
          tone="warning"
        />
      ) : null}

      <View style={styles.fields}>
        <TextField
          label="Nama lengkap"
          value={displayName}
          onChangeText={(val) => {
            setDisplayName(val);
            if (localError) setLocalError(null);
          }}
          placeholder="Sesuai data kampus"
          editable={!submitting}
          error={nameError}
        />

        <TextField
          label="NIM"
          value={nim}
          onChangeText={(val) => {
            setNim(val);
            if (localError) setLocalError(null);
          }}
          placeholder="Nomor induk mahasiswa"
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!submitting}
          error={nimError}
        />

        <View style={styles.row}>
          <View style={styles.cell}>
            <TextField
              label="Kelas kuliah"
              value={studentClass}
              onChangeText={(val) => {
                setStudentClass(val);
                if (localError) setLocalError(null);
              }}
              placeholder="A"
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!submitting}
              error={studentClassError}
            />
          </View>
          <View style={styles.cell}>
            <TextField
              label="Angkatan"
              value={cohort}
              onChangeText={(val) => {
                setCohort(val);
                if (localError) setLocalError(null);
              }}
              placeholder="2023"
              keyboardType="number-pad"
              maxLength={4}
              editable={!submitting}
              error={cohortError}
            />
          </View>
        </View>

        <TextField
          label="Email"
          value={email}
          onChangeText={(val) => {
            setEmail(val);
            if (localError) setLocalError(null);
          }}
          placeholder="nama@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          editable={!submitting}
          error={emailError}
        />

        <TextField
          label="Password"
          value={password}
          onChangeText={(val) => {
            setPassword(val);
            if (localError) setLocalError(null);
          }}
          placeholder="Minimal 6 karakter"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          editable={!submitting}
          error={passwordError}
          rightAccessory={
            <IconButton
              icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              variant="ghost"
              accessibilityLabel={
                showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'
              }
              onPress={() => setShowPassword((prev) => !prev)}
            />
          }
        />
      </View>

      {bannerError ? (
        <Banner
          title="Gagal mendaftar"
          message={bannerError}
          tone="danger"
          onDismiss={clearRegisterError}
        />
      ) : null}

      <View style={styles.actions}>
        <Button
          label="Buat akun"
          variant="primary"
          loading={submitting}
          onPress={handleRegister}
        />
      </View>

      <AuthSwitchLink
        prompt="Sudah punya akun?"
        linkLabel="Masuk"
        accessibilityLabel="Kembali ke halaman masuk"
        disabled={submitting}
        onPress={leaveScreen}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBlock: { gap: spacing.xs },
  fields: { gap: spacing.md },
  actions: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
});
