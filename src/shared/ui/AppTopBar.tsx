import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, shadow, spacing } from '../../theme/tokens';
import type { IconName } from './IconButton';
import { Text } from './Text';

export type AppTopBarProps = {
  /** Optional product mark glyph inside the lavender tile. Omit to use typography wordmark. */
  logoIcon?: IconName;
  /** Product / screen name shown next to the logo. */
  title: string;
  /** Optional violet overline under the title, e.g. the current portal. */
  subtitle?: string;
  /** Right-hand shortcuts. Root screens only; pushed screens use `BackButton`. */
  trailing?: ReactNode;
  /** Visual variant: 'default' | 'banner' */
  variant?: 'default' | 'banner';
};

/**
 * Root/navbar top bar. Shows either brand typography wordmark (LabPresensi)
 * or a square logo tile + title, with portal subtitle and right-hand shortcuts.
 * Supports a rich hero banner variant with ambient decorative glowing shapes.
 */
export function AppTopBar({
  logoIcon,
  title,
  subtitle,
  trailing,
  variant = 'default',
}: AppTopBarProps) {
  const insets = useSafeAreaInsets();
  const isLabPresensi = title === 'LabPresensi';
  const isBanner = variant === 'banner';

  return (
    <View
      style={[
        isBanner ? styles.bannerBar : styles.bar,
        isBanner && {
          paddingTop: Math.max(insets.top, spacing.md) + spacing.md,
        },
      ]}
    >
      {isBanner ? (
        <View style={styles.bannerDecorations} pointerEvents="none">
          <View style={styles.bannerBlobLime} />
        </View>
      ) : null}

      <View style={styles.brand}>
        {logoIcon ? (
          <View
            style={isBanner ? styles.logoBanner : styles.logo}
            accessibilityElementsHidden
          >
            <Ionicons
              name={logoIcon}
              size={20}
              color={isBanner ? colors.onPrimary : colors.violet}
            />
          </View>
        ) : null}
        <View style={styles.brandText}>
          {isLabPresensi ? (
            <View style={styles.brandTitleRow} accessibilityRole="header">
              <Text variant="brandLogo" tone={isBanner ? 'onDark' : 'ink'}>
                Lab
              </Text>
              <Text
                variant="brandLogoAccent"
                tone={isBanner ? 'limeAccent' : 'lime'}
              >
                Presensi
              </Text>
            </View>
          ) : (
            <Text
              variant="brandTitle"
              tone={isBanner ? 'onDark' : 'ink'}
              accessibilityRole="header"
              numberOfLines={1}
            >
              {title}
            </Text>
          )}
          {subtitle ? (
            <Text
              variant="brandSubtitle"
              tone={isBanner ? 'onDarkMuted' : 'violet'}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {trailing ? <View style={styles.actions}>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  bannerBar: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    backgroundColor: colors.violet,
    ...shadow.card,
  },
  bannerDecorations: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  bannerBlobLime: {
    position: 'absolute',
    top: -20,
    right: -25,
    width: 140,
    height: 140,
    borderRadius: radius.full,
    backgroundColor: colors.lime,
    opacity: 0.14,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    flexShrink: 1,
    zIndex: 1,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  // rounded-2xl tile with lavender-light fill and lavender border.
  logo: {
    width: 40,
    height: 40,
    borderRadius: radius.lg,
    backgroundColor: colors.lavenderSubtle,
    borderWidth: 1,
    borderColor: colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBanner: {
    width: 40,
    height: 40,
    borderRadius: radius.lg,
    backgroundColor: colors.onInkRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { flex: 1, flexShrink: 1, gap: 2 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    zIndex: 1,
  },
});
