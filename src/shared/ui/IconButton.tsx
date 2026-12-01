import type { ComponentProps } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, type PressableProps, StyleSheet, View } from 'react-native';

import { colors, fontFamily, radius, ripple, shadow } from '../../theme/tokens';
import { Text } from './Text';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export type IconButtonVariant = 'ghost' | 'soft' | 'outline' | 'circle';

export type IconButtonProps = Omit<
  PressableProps,
  'children' | 'style' | 'accessibilityLabel'
> & {
  icon: IconName;
  /** Required: an icon has no visible text for screen readers to announce. */
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  /** Label badge kecil di pojok kanan atas, mis. jumlah notifikasi belum dibaca. */
  badge?: string | null;
};

const SIZE = 40;
// Borderless so the ripple needs no overflow clip: clipping would cut off
// the badge, which sits outside the button's corner.
const RIPPLE = { color: ripple.onLight, borderless: true, radius: SIZE / 2 };
// Extends the 40px visual target to the 44px minimum touch target.
const HIT_SLOP = (44 - SIZE) / 2;

const iconColor: Record<IconButtonVariant, string> = {
  ghost: colors.ink,
  soft: colors.violet,
  outline: colors.ink,
  circle: colors.ink,
};

/** Sticker sheet Section 02 "Loading and Icon States": 40×40 icon control. */
export function IconButton({
  icon,
  variant = 'outline',
  disabled,
  badge,
  accessibilityLabel,
  ...pressableProps
}: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      accessibilityLabel={
        badge ? `${accessibilityLabel}, ${badge} baru` : accessibilityLabel
      }
      hitSlop={HIT_SLOP}
      android_ripple={RIPPLE}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !disabled && styles[`${variant}Pressed`],
        disabled && styles.disabled,
      ]}
      {...pressableProps}
    >
      <Ionicons name={icon} size={20} color={iconColor[variant]} />
      {badge ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: {},
  ghostPressed: { backgroundColor: colors.lavenderSubtle },
  soft: { backgroundColor: colors.lavender, borderColor: colors.lavender },
  softPressed: { backgroundColor: colors.lavenderSubtle },
  outline: { backgroundColor: colors.panel, borderColor: colors.border },
  outlinePressed: { backgroundColor: colors.surface },
  // Round shortcut used only by the root top bar (HTML reference: w-10 h-10
  // rounded-full bg-white border-slate-200 shadow-sm).
  circle: {
    borderRadius: radius.full,
    backgroundColor: colors.panel,
    borderColor: colors.border,
    ...shadow.card,
  },
  // Sama seperti `circle`: radius full tetap menentukan kontur shadow saat ditekan.
  circlePressed: { backgroundColor: colors.surface, ...shadow.pressed },
  disabled: { opacity: 0.5 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.panel,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 10,
    lineHeight: 12,
    color: colors.onPrimary,
  },
});
