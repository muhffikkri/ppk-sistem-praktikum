import { StyleSheet, View } from 'react-native';

import { colors, radius } from '../../theme/tokens';

/** Titik merah di pojok ikon pintasan saat ada notifikasi belum dibaca. */
export function NotificationDot() {
  return (
    <View
      accessible={false}
      importantForAccessibility="no"
      pointerEvents="none"
      style={styles.dot}
    />
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.panel,
    backgroundColor: colors.danger,
  },
});
