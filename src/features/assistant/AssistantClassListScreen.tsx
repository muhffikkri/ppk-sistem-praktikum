import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import { canManageLabMaster } from '../../domain/asprakScope';
import {
  Button,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  SkeletonList,
  spacing,
  BackButton,
} from '../../shared/ui';
import { useAssistantSessionsViewModel, useAuth } from '../../state';

type Props = NativeStackScreenProps<RootStackParamList, 'AssistantClassList'>;

export function AssistantClassListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const isAslab = canManageLabMaster(user?.role);
  const { classes, sessions, loading, error, retry } =
    useAssistantSessionsViewModel();

  const goBack = () => navigation.goBack();

  if (loading) {
    return (
      <Screen withDock={false}>
        <BackButton title="Daftar Kelas" onPress={goBack} />
        <SkeletonList variant="row" count={5} label="Memuat kelas…" />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen withDock={false}>
        <BackButton title="Daftar Kelas" onPress={goBack} />
        <ErrorState
          title="Gagal memuat kelas"
          message={error}
          onRetry={retry}
        />
      </Screen>
    );
  }

  return (
    <Screen withDock={false}>
      <BackButton title="Daftar Kelas" onPress={goBack} />

      {classes.length === 0 ? (
        <EmptyState
          icon="school-outline"
          title="Belum ada Kelas"
          description={
            isAslab
              ? 'Buat kelas pertama untuk mulai menjadwalkan sesi praktikum.'
              : 'Belum ada kelas praktikum yang tersedia.'
          }
        />
      ) : (
        <View style={styles.list}>
          {classes.map((cls) => {
            const sessionCount = sessions.filter(
              (s) => s.classId === cls.id,
            ).length;
            return (
              <ListRow
                key={cls.id}
                title={`${cls.courseName} · ${cls.groupName}`}
                meta={`${cls.participantIds.length} peserta · ${sessionCount} sesi`}
                onPress={
                  isAslab
                    ? () =>
                        navigation.navigate('AssistantClassForm', {
                          classId: cls.id,
                        })
                    : undefined
                }
              />
            );
          })}
        </View>
      )}

      {isAslab ? (
        <Button
          label="Tambah Kelas"
          icon="add"
          onPress={() => navigation.navigate('AssistantClassForm', {})}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
