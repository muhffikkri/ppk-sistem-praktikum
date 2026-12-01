import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { colors, radius, shadow, spacing } from '../../theme/tokens';
import { Card } from './Card';
import type { IconName } from './IconButton';
import { NotificationDot } from './NotificationDot';
import { Text } from './Text';

export type QuickActionTone = 'violet' | 'blue' | 'lime' | 'pink' | 'neutral';

export type QuickAction = {
  key: string;
  icon: IconName;
  label: string;
  tone: QuickActionTone;
  /** Menandakan ada notifikasi belum dibaca yang terkait dengan pintasan ini. */
  dot?: boolean;
  onPress: () => void;
};

const TONE: Record<
  QuickActionTone,
  { bg: string; border: string; fg: string }
> = {
  violet: {
    bg: colors.lavenderSubtle,
    border: colors.lavender,
    fg: colors.violet,
  },
  blue: {
    bg: colors.blueSoft,
    border: colors.blueBorder,
    fg: colors.blue,
  },
  lime: {
    bg: colors.limeSoft,
    border: colors.limeBorder,
    fg: colors.limeInk,
  },
  pink: {
    bg: colors.pinkSoft,
    border: colors.pinkBorder,
    fg: colors.pinkInk,
  },
  neutral: {
    bg: colors.surface,
    border: colors.border,
    fg: colors.inkMuted,
  },
};

const DEFAULT_COLUMNS = 3;

function QuickActionItem({ icon, label, tone, dot, onPress }: QuickAction) {
  const t = TONE[tone];
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={dot ? `${label}, ada notifikasi belum dibaca` : label}
      style={[
        styles.tile,
        { backgroundColor: t.bg, borderColor: t.border },
      ]}
    >
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={26} color={t.fg} />
        {dot ? <NotificationDot /> : null}
      </View>
      <Text
        variant="captionStrong"
        numberOfLines={1}
        style={[styles.label, { color: t.fg }]}
      >
        {label}
      </Text>
    </Card>
  );
}

/** Grid pintasan beranda bergaya ubin pastel 3 kolom (selaras lintas peran). */
export function QuickActionGrid({
  actions,
  columns = DEFAULT_COLUMNS,
}: {
  actions: QuickAction[];
  columns?: number;
}) {
  const rows: QuickAction[][] = [];
  for (let i = 0; i < actions.length; i += columns) {
    rows.push(actions.slice(i, i + columns));
  }

  return (
    <View style={styles.grid}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((action) => (
            <QuickActionItem {...action} key={action.key} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    minHeight: 88,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    ...shadow.card,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});
