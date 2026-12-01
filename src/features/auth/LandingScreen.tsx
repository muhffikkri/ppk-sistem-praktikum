import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AuthStackParamList } from '../../app/navigation';
import { isFirebaseConfigured } from '../../services/firebase';
import { Banner } from '../../shared/ui/Banner';
import { Button } from '../../shared/ui/Button';
import type { IconName } from '../../shared/ui/IconButton';
import { Text } from '../../shared/ui/Text';
import { colors, spacing, typography } from '../../theme/tokens';
import { useAuth } from '../../state';
import { GoogleLogo } from './GoogleLogo';

type Props = NativeStackScreenProps<AuthStackParamList, 'Landing'>;

// Hanya fitur yang benar-benar ada di aplikasi.
const FEATURES: { icon: IconName; label: string }[] = [
  { icon: 'calendar-outline', label: 'Jadwal sesi per kelas dan lab' },
  { icon: 'scan-outline', label: 'Absen dengan kode di lab' },
  { icon: 'document-text-outline', label: 'Izin dan denda tercatat' },
];

export function LandingScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { loginWithGoogle, error, clearError } = useAuth();

  const [googlePending, setGooglePending] = useState(false);

  // Show the pending state on the tap frame and block a second prompt.
  const handleGoogleLogin = async () => {
    if (googlePending) return;
    setGooglePending(true);
    clearError();
    try {
      await loginWithGoogle();
    } finally {
      setGooglePending(false);
    }
  };

  const insetStyle = {
    paddingTop: Math.max(insets.top, spacing['3xl']),
    paddingBottom: Math.max(insets.bottom, spacing.xl),
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, insetStyle]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.hero}>
          <Text variant="display" tone="onDark" style={styles.wordmark}>
            LabPresensi
          </Text>
          <Text variant="body" tone="onDarkMuted" style={styles.lead}>
            Jadwal, absen, dan izin praktikum untuk Praktikan, Asprak, dan
            Aslab.
          </Text>

          <View style={styles.features}>
            {FEATURES.map((feature) => (
              <View key={feature.label} style={styles.featureRow}>
                <Ionicons
                  name={feature.icon}
                  size={18}
                  color={colors.onInkMuted}
                />
                <Text variant="body" tone="onDark">
                  {feature.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          {!isFirebaseConfigured ? (
            <Banner
              tone="warning"
              title="Konfigurasi Firebase belum diisi"
              message="Salin .env.example menjadi .env sebelum masuk."
            />
          ) : null}

          {error ? (
            <Banner
              tone="danger"
              title="Gagal masuk"
              message={error}
              onDismiss={clearError}
            />
          ) : null}

          <Button
            label="Masuk"
            variant="accent"
            onPress={() => navigation.navigate('Login')}
            accessibilityHint="Masuk dengan email dan kata sandi"
          />
          <Button
            label="Masuk dengan Google"
            variant="outline"
            iconElement={<GoogleLogo size={16} />}
            loading={googlePending}
            disabled={googlePending}
            onPress={handleGoogleLogin}
          />

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Daftar akun baru"
            onPress={() => navigation.navigate('Register')}
            hitSlop={12}
            style={styles.registerRow}
          >
            <Text variant="caption" tone="onDarkMuted">
              Belum punya akun?
            </Text>
            <Text variant="captionStrong" tone="limeAccent">
              Daftar
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.violet,
  },
  scrollContent: {
    flexGrow: 1,
    // Seluruh isi dikelompokkan di tengah layar, seperti landing sebelumnya.
    justifyContent: 'center',
    paddingHorizontal: spacing['2xl'],
    gap: spacing['3xl'],
  },
  hero: { alignItems: 'center', gap: spacing.md },
  wordmark: {
    ...typography.displayLanding,
    includeFontPadding: false,
  },
  lead: { maxWidth: 300, textAlign: 'center' },
  features: { gap: spacing.md, marginTop: spacing.lg },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  actions: { gap: spacing.md },
  registerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
});
