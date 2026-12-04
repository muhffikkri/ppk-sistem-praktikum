import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import {
  BackButton,
  Banner,
  Button,
  Screen,
  spacing,
  Text,
  TextField,
} from '../../shared/ui';
import { useAssistantInvites } from './useAssistantInvites';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'AslabInviteAssistants'
>;

export function AslabInviteAssistantsScreen({ navigation }: Props) {
  const { emails, setEmails, sending, notice, send } = useAssistantInvites();

  return (
    <Screen withDock={false}>
      <BackButton title="Undang Asprak" onPress={() => navigation.goBack()} />
      <View style={styles.form}>
        <Text variant="body" tone="muted">
          Pemilik email bisa mendaftar atau beralih menjadi Asprak
        </Text>
        <TextField
          label="Email Asprak"
          value={emails}
          onChangeText={setEmails}
          placeholder="Satu per baris, atau pisahkan dengan koma"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          multiline
          editable={!sending}
        />
        <Button
          label="Kirim undangan"
          icon="mail-outline"
          loading={sending}
          disabled={!emails.trim() || sending}
          onPress={send}
        />
        {notice ? (
          <Banner
            tone={notice.tone}
            title={
              notice.tone === 'success' ? 'Undangan terkirim' : 'Undangan gagal'
            }
            message={notice.message}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
