import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import {
  BackButton,
  Banner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Screen,
  SkeletonList,
  StatusBadge,
  Text,
} from '../../shared/ui';
import { colors, radius, shadow, spacing } from '../../theme/tokens';
import { useAuth } from '../../state';
import { canManageLabMaster } from '../../domain/asprakScope';
import { LabAccessDenied } from './LabAccessDenied';
import { useLabManagement } from './useLabManagement';

type Props = NativeStackScreenProps<RootStackParamList, 'AssistantLabList'>;

const formatCoord = (value: number) =>
  Number.isFinite(value) ? value.toFixed(5) : '—';

export function AssistantLabListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const {
    labs: allLabs,
    loading,
    error,
    togglingId,
    setLabActiveStatus,
    retry,
  } = useLabManagement();
  const [actionError, setActionError] = useState<string | null>(null);
  const goBack = () => navigation.goBack();
  const isLabManager = canManageLabMaster(user?.role);
  const managedCourseIds = user?.managedCourseIds ?? [];
  const labs = allLabs.filter((lab) =>
    managedCourseIds.includes(lab.courseId ?? ''),
  );

  const handleToggleActive = async (labId: string, nextActive: boolean) => {
    setActionError(null);
    const res = await setLabActiveStatus(labId, nextActive);
    if (!res.ok) {
      setActionError(res.message || 'Gagal memperbarui status laboratorium.');
    }
  };

  if (!isLabManager) return <LabAccessDenied onBack={goBack} />;

  if (loading && labs.length === 0) {
    return (
      <Screen withDock={false}>
        <BackButton title="Master Laboratorium" onPress={goBack} />
        <SkeletonList variant="row" count={5} label="Memuat laboratorium…" />
      </Screen>
    );
  }

  if (error && labs.length === 0) {
    return (
      <Screen withDock={false}>
        <BackButton title="Master Laboratorium" onPress={goBack} />
        <ErrorState
          title="Gagal memuat laboratorium"
          message={error}
          onRetry={retry}
        />
      </Screen>
    );
  }

  return (
    <Screen withDock={false}>
      <BackButton title="Master Laboratorium" onPress={goBack} />

      {actionError ? (
        <Banner tone="danger" title="Gagal" message={actionError} />
      ) : null}

      {managedCourseIds.length === 0 ? (
        <EmptyState
          icon="location-outline"
          title="Belum ada mata kuliah"
          description="Hubungi pengelola untuk mendapatkan penugasan mata kuliah."
        />
      ) : labs.length === 0 ? (
        <EmptyState
          icon="location-outline"
          title="Belum ada laboratorium"
          description="Tambahkan lab beserta koordinat dan radius sebagai acuan presensi."
        />
      ) : (
        <View style={styles.list}>
          {labs.map((lab) => {
            const isToggling = togglingId === lab.id;
            return (
              <Card
                key={lab.id}
                variant="panel"
                interactive={false}
                style={styles.labCard}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${lab.name}, ${lab.building}`}
                  accessibilityHint="Buka form edit laboratorium"
                  onPress={() =>
                    navigation.navigate('AssistantLabForm', { labId: lab.id })
                  }
                  style={({ pressed }) => [
                    styles.labHeader,
                    pressed && styles.pressed,
                  ]}
                >
                  <View
                    style={[
                      styles.labIconTile,
                      lab.isActive
                        ? styles.labIconActive
                        : styles.labIconInactive,
                    ]}
                  >
                    <Ionicons
                      name="business-outline"
                      size={20}
                      color={lab.isActive ? colors.violet : colors.inkMuted}
                    />
                  </View>
                  <View style={styles.labInfo}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {`${lab.name} · ${lab.building}`}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {`${formatCoord(lab.location.latitude)}, ${formatCoord(lab.location.longitude)} · radius ${lab.radiusMeters} m`}
                    </Text>
                  </View>
                  <StatusBadge
                    label={lab.isActive ? 'Aktif' : 'Nonaktif'}
                    tone={lab.isActive ? 'success' : 'neutral'}
                  />
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.inkSubtle}
                  />
                </Pressable>

                <View style={styles.divider} />

                <View style={styles.toggleRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      lab.isActive
                        ? `Nonaktifkan ${lab.name}`
                        : `Aktifkan ${lab.name}`
                    }
                    disabled={isToggling}
                    onPress={() => handleToggleActive(lab.id, !lab.isActive)}
                    style={({ pressed }) => [
                      styles.toggleButton,
                      lab.isActive
                        ? styles.toggleDanger
                        : styles.toggleSuccess,
                      (pressed || isToggling) && styles.pressed,
                    ]}
                  >
                    {isToggling ? (
                      <ActivityIndicator
                        size="small"
                        color={
                          lab.isActive ? colors.dangerInk : colors.successInk
                        }
                      />
                    ) : (
                      <Ionicons
                        name={
                          lab.isActive
                            ? 'power-outline'
                            : 'checkmark-circle-outline'
                        }
                        size={16}
                        color={
                          lab.isActive ? colors.dangerInk : colors.successInk
                        }
                      />
                    )}
                    <Text
                      variant="captionStrong"
                      style={
                        lab.isActive
                          ? styles.toggleDangerText
                          : styles.toggleSuccessText
                      }
                    >
                      {lab.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {managedCourseIds.length > 0 && (
        <View style={styles.footerActions}>
          <Button
            label="Tambah lab"
            icon="add"
            onPress={() => navigation.navigate('AssistantLabForm', {})}
          />
          <Button
            label="Impor CSV"
            variant="outline"
            icon="cloud-upload-outline"
            onPress={() => navigation.navigate('AslabLabImport')}
          />
          <Button
            label="Distribusi praktikan dan Asprak"
            variant="outline"
            icon="swap-horizontal-outline"
            onPress={() => navigation.navigate('AslabLabDistribution')}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  labCard: {
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
    ...shadow.card,
  },
  labHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  labIconTile: {
    width: 40,
    height: 40,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labIconActive: { backgroundColor: colors.lavenderSubtle },
  labIconInactive: { backgroundColor: colors.surface },
  labInfo: { flex: 1, minWidth: 0, gap: spacing.xs },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginHorizontal: spacing.md,
  },
  toggleRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 38,
    minWidth: 160,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  toggleDanger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  toggleDangerText: { color: colors.dangerInk },
  toggleSuccess: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successBorder,
  },
  toggleSuccessText: { color: colors.successInk },
  pressed: { opacity: 0.72 },
  footerActions: { gap: spacing.sm },
});
