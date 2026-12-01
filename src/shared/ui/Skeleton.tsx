import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  type LayoutChangeEvent,
  StyleSheet,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { colors, radius, spacing } from '../../theme/tokens';

const SHIMMER_DURATION = 1300;

export type SkeletonProps = {
  /** Width in px or percent; defaults to the full width of the parent. */
  width?: number | `${number}%`;
  height?: number;
  /** Circle (avatar/icon) instead of a rounded line/block. */
  circle?: boolean;
  /** Stagger index for sequential animations (e.g. 0, 1, 2 for avatar dots). */
  delayIndex?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Decorative placeholder with a dynamic left-to-right shimmer wave. Shown while
 * data is loading so the final layout is visible and indicates active loading.
 * Individual blocks are not announced to screen readers — wrap a group in `SkeletonGroup`.
 */
export function Skeleton({
  width,
  height = spacing.md,
  circle = false,
  delayIndex,
  style,
}: SkeletonProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const [measuredWidth, setMeasuredWidth] = useState(240);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(
      withTiming(1, {
        duration: SHIMMER_DURATION,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [progress, reducedMotion]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== measuredWidth) {
      setMeasuredWidth(w);
    }
  };

  const circleAnimatedStyle = useAnimatedStyle(() => {
    'worklet';
    let intensity = 0;
    if (typeof delayIndex === 'number') {
      // 3-dot sequential wave across [0, 0.72], remaining [0.72, 1] is rest interval
      const start = delayIndex * 0.22;
      const peak = start + 0.14;
      const end = start + 0.28;
      const p = progress.value;

      if (p >= start && p <= peak) {
        intensity = (p - start) / (peak - start);
      } else if (p > peak && p <= end) {
        intensity = 1 - (p - peak) / (end - peak);
      } else {
        intensity = 0;
      }
    } else {
      // Smooth pulse for single standalone circles
      intensity = Math.sin(progress.value * Math.PI);
    }

    const scale = interpolate(intensity, [0, 1], [0.88, 1.12]);
    const opacity = interpolate(intensity, [0, 1], [0.45, 1]);
    const backgroundColor = interpolateColor(
      intensity,
      [0, 1],
      [colors.borderSubtle, colors.lavender],
    );

    return {
      transform: [{ scale }],
      opacity,
      backgroundColor,
    };
  });

  const blockAnimStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      backgroundColor: interpolateColor(
        progress.value,
        [0, 0.5, 1],
        [colors.borderSubtle, colors.lavenderSubtle, colors.borderSubtle],
      ),
    };
  });

  const beamAnimStyle = useAnimatedStyle(() => {
    'worklet';
    const beamWidth = Math.max(64, measuredWidth * 0.45);
    const translateX = interpolate(
      progress.value,
      [0, 1],
      [-beamWidth, measuredWidth + beamWidth],
    );

    return {
      width: beamWidth,
      transform: [{ translateX }],
    };
  });

  const sizeStyle = useMemo(
    () => ({
      width: width ?? '100%',
      height,
      borderRadius: circle ? radius.full : radius.sm,
    }),
    [circle, height, width],
  );

  if (circle) {
    return (
      <Animated.View
        accessible={false}
        style={[styles.block, sizeStyle, circleAnimatedStyle, style]}
      />
    );
  }

  return (
    <Animated.View
      accessible={false}
      onLayout={handleLayout}
      style={[styles.block, styles.lineClip, sizeStyle, blockAnimStyle, style]}
    >
      <Animated.View style={[styles.shimmerBeam, beamAnimStyle]} />
    </Animated.View>
  );
}

export type SkeletonGroupProps = {
  children: ReactNode;
  label?: string;
};

/** Loading announcement for a set of decorative skeleton blocks. */
export function SkeletonGroup({
  children,
  label = 'Memuat…',
}: SkeletonGroupProps) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessible>
      {children}
    </View>
  );
}

/** Shape of the placeholder — mirrors the real list item it replaces. */
export type SkeletonVariant = 'card' | 'row' | 'hero';

export type SkeletonItemProps = {
  variant?: SkeletonVariant;
};

export function SkeletonItem({ variant = 'row' }: SkeletonItemProps) {
  if (variant === 'hero') {
    return (
      <View style={styles.hero} accessible={false}>
        <Skeleton width="45%" height={spacing.lg} />
        <Skeleton width="80%" height={spacing.md} />
        <Skeleton width="60%" height={spacing.sm} />
        <View style={styles.avatarRow}>
          <Skeleton width={36} height={36} circle delayIndex={0} />
          <Skeleton width={36} height={36} circle delayIndex={1} />
          <Skeleton width={36} height={36} circle delayIndex={2} />
        </View>
      </View>
    );
  }

  if (variant === 'card') {
    return (
      <View style={styles.card} accessible={false}>
        <View style={styles.cardTop}>
          <Skeleton width="45%" height={spacing.sm} />
          <Skeleton width={64} height={spacing.lg} />
        </View>
        <Skeleton width="70%" height={spacing.md} />
        <Skeleton width="50%" height={spacing.sm} />
        <View style={styles.avatarRow}>
          <Skeleton width={36} height={36} circle delayIndex={0} />
          <Skeleton width={36} height={36} circle delayIndex={1} />
          <Skeleton width={36} height={36} circle delayIndex={2} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row} accessible={false}>
      <Skeleton width={36} height={36} circle />
      <View style={styles.rowLines}>
        <Skeleton width="70%" height={spacing.sm} />
        <Skeleton width="45%" height={spacing.sm} />
      </View>
    </View>
  );
}

export type SkeletonListProps = {
  count?: number;
  variant?: SkeletonVariant;
  label?: string;
};

/** Page-level placeholder: same rhythm as `ScreenList` with a loading label. */
export function SkeletonList({
  count = 5,
  variant = 'row',
  label = 'Memuat…',
}: SkeletonListProps) {
  return (
    <SkeletonGroup label={label}>
      <View style={styles.list}>
        {Array.from({ length: count }, (_, index) => (
          <SkeletonItem key={index} variant={variant} />
        ))}
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: colors.borderSubtle },
  lineClip: { overflow: 'hidden' },
  shimmerBeam: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: colors.panel,
    opacity: 0.65,
    borderRadius: radius.sm,
  },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.panel,
  },
  rowLines: { flex: 1, gap: spacing.sm },
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius['3xl'],
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.panel,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  hero: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius['4xl'],
    backgroundColor: colors.lavenderSubtle,
  },
  avatarRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
