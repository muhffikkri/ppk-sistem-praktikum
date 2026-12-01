import type { ComponentRef, PropsWithChildren, RefObject } from 'react';
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { colors, spacing } from '../../theme/tokens';
import { DOCK_FAB_OVERLAP } from './BottomDock';

export type ScreenScrollView = ComponentRef<typeof ScrollView>;

export type ScreenProps = PropsWithChildren<{
  /**
   * The screen sits above the BottomDock (signed-in app). The dock already
   * pads for the system navigation bar, so only the FAB overhang is reserved.
   * Set `false` for auth screens, which must clear the system bar themselves.
   */
  withDock?: boolean;
  /** Set false for fixed layouts like camera/scan screens. */
  scroll?: boolean;
  /**
   * Layout-only style for the content column. Pass
   * `{ flexGrow: 1, justifyContent: 'space-between' }` to pin the last block
   * to the bottom on tall phones while staying scrollable on short ones.
   */
  contentStyle?: StyleProp<ViewStyle>;
  /** Optional ref to programmatically scroll when inputs focus. */
  scrollRef?: RefObject<ScreenScrollView | null>;
  /** Pull-to-refresh state (hanya berlaku bila `scroll` aktif). */
  refreshing?: boolean;
  /** Dipanggil saat pengguna menarik layar ke bawah untuk memuat ulang data. */
  onRefresh?: () => void;
}>;

export function Screen({
  children,
  withDock = true,
  scroll = true,
  contentStyle,
  scrollRef,
  refreshing = false,
  onRefresh,
}: ScreenProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Responsive: single column on phones, capped comfortable reading width on
  // tablets. Use window width so it reflows when the device rotates or the
  // layout changes, rather than a fixed pixel value.
  const isNarrow = width < 600;

  const paddingTop = insets.top + spacing.lg;
  const paddingBottom = withDock
    ? DOCK_FAB_OVERLAP + spacing['2xl']
    : insets.bottom + spacing['2xl'];

  const content = (
    <View
      style={[
        styles.content,
        !scroll && styles.flex,
        !isNarrow && styles.contentWide,
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={['left', 'right']} style={styles.safeArea}>
      <StatusBar style="dark" />
      {scroll ? (
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <ScrollView
            ref={scrollRef}
            style={[styles.flex, styles.scrollSurface]}
            contentContainerStyle={[
              styles.scroll,
              { paddingTop, paddingBottom },
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={[colors.violet]}
                  tintColor={colors.violet}
                />
              ) : undefined
            }
          >
            {content}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View
          style={[
            styles.flex,
            styles.scroll,
            styles.scrollSurface,
            { paddingTop, paddingBottom },
          ]}
        >
          {content}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  scrollSurface: { backgroundColor: colors.surface },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg },
  content: { width: '100%', alignSelf: 'stretch', gap: spacing.xl },
  // On wider devices center the content column with breathing room on both
  // sides; the max width is a fraction of the window, not a hard pixel cap.
  contentWide: {
    maxWidth: '70%',
    alignSelf: 'center',
  },
});
