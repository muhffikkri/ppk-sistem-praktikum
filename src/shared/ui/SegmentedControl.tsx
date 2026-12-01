import { useEffect, useState } from 'react';
import {
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { colors, radius, spacing } from '../../theme/tokens';
import { Text } from './Text';

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
};

export type SegmentedControlProps<T extends string> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  /** Let long chips (with counts) scroll horizontally instead of truncating. */
  scrollable?: boolean;
};

const SLIDE_TIMING = {
  duration: 200,
  easing: Easing.out(Easing.cubic),
};

/** Sticker sheet Section 03 "Segmented switch": one active item on ink. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  scrollable = false,
}: SegmentedControlProps<T>) {
  const reducedMotion = useReducedMotion();
  const [containerWidth, setContainerWidth] = useState(0);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const count = Math.max(1, options.length);
  const innerWidth = Math.max(0, containerWidth - spacing.xs * 2);
  const totalGap = spacing.xs * Math.max(0, count - 1);
  const pillWidth = innerWidth > 0 ? (innerWidth - totalGap) / count : 0;
  const targetX = selectedIndex * (pillWidth + spacing.xs);

  const pillWidthSv = useSharedValue(0);
  const targetXSv = useSharedValue(0);

  useEffect(() => {
    pillWidthSv.value = pillWidth;
    targetXSv.value = reducedMotion
      ? targetX
      : withTiming(targetX, SLIDE_TIMING);
  }, [pillWidth, targetX, reducedMotion, pillWidthSv, targetXSv]);

  const indicatorStyle = useAnimatedStyle(() => {
    if (pillWidthSv.value <= 0) return { opacity: 0 };
    return {
      opacity: 1,
      width: pillWidthSv.value,
      transform: [{ translateX: targetXSv.value }],
    };
  });

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== containerWidth) {
      setContainerWidth(w);
    }
  };

  const items = options.map((option) => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={option.label}
        // 40px visual tabs; 2px slop keeps the 44px minimum without overlap
        // (the container gap already equals the slop on both sides).
        hitSlop={2}
        onPress={() => onChange(option.value)}
        style={({ pressed }) => [
          styles.item,
          scrollable ? styles.scrollItem : styles.fixedItem,
          scrollable && selected && styles.itemSelected,
          pressed && styles.itemPressed,
        ]}
      >
        <Text
          variant="bodyStrong"
          tone={selected ? 'onDark' : 'muted'}
          numberOfLines={1}
        >
          {option.label}
        </Text>
      </Pressable>
    );
  });

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel={accessibilityLabel}
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
      >
        {items}
      </ScrollView>
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={handleLayout}
      style={styles.container}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.slidingPill, indicatorStyle]}
      />
      {items}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    position: 'relative',
  },
  slidingPill: {
    position: 'absolute',
    top: spacing.xs,
    bottom: spacing.xs,
    left: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.ink,
  },
  scrollContent: {
    flexGrow: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  item: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
  },
  fixedItem: { flex: 1 },
  scrollItem: { flexGrow: 1, flexShrink: 0 },
  itemSelected: { backgroundColor: colors.ink },
  itemPressed: { opacity: 0.72 },
});
