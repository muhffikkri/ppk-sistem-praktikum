import { StyleSheet, View } from 'react-native';

import { spacing } from '../../theme/tokens';
import { IconButton } from './IconButton';
import { Text } from './Text';

export type BackButtonProps = {
  onPress: () => void;
  /** Override for screens whose back action means "Tutup". */
  label?: string;
  /** Judul halaman yang ditampilkan di samping tombol back */
  title?: string;
};

/**
 * The standard header control on pushed screens (login, detail, forms, sub-pages).
 * Displays a bare chevron-back button or a row with back button + page title.
 */
export function BackButton({
  onPress,
  label = 'Kembali',
  title,
}: BackButtonProps) {
  if (!title) {
    return (
      <IconButton
        icon="chevron-back"
        variant="ghost"
        accessibilityLabel={label}
        onPress={onPress}
      />
    );
  }

  return (
    <View style={styles.bar}>
      <IconButton
        icon="chevron-back"
        variant="ghost"
        accessibilityLabel={label}
        onPress={onPress}
      />
      <View style={styles.titleWrap}>
        <Text
          variant="title"
          tone="ink"
          accessibilityRole="header"
          numberOfLines={1}
        >
          {title}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  titleWrap: {
    flex: 1,
    flexShrink: 1,
  },
});
