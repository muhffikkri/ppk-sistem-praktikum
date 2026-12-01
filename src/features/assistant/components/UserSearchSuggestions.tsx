import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import type { AssignableUser } from '../../../services/firestore/assignableUserService';
import { Avatar, Card, Text } from '../../../shared/ui';
import { colors, radius, shadow, spacing } from '../../../theme/tokens';

/** Daftar saran akun yang cocok dari database saat mengetik nama, NIM, atau email. */
export function UserSearchSuggestions({
  matches,
  selectedUser,
  onSelect,
  onClearSelection,
}: {
  matches: AssignableUser[];
  selectedUser: AssignableUser | null;
  onSelect: (user: AssignableUser) => void;
  onClearSelection: () => void;
}) {
  if (selectedUser) {
    const meta = [selectedUser.nim, selectedUser.email]
      .filter(Boolean)
      .join(' · ');
    return (
      <View style={styles.selectedChip}>
        <Avatar name={selectedUser.displayName} size={36} tone="lavender" />
        <View style={styles.flexText}>
          <Text variant="captionStrong" numberOfLines={1}>
            {selectedUser.displayName}
          </Text>
          {meta ? (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hapus akun terpilih"
          onPress={onClearSelection}
          hitSlop={8}
        >
          <Ionicons name="close-circle" size={20} color={colors.violet} />
        </Pressable>
      </View>
    );
  }

  if (matches.length === 0) return null;

  return (
    <Card variant="panel" interactive={false} style={styles.suggestionsCard}>
      <Text variant="caption" tone="muted" style={styles.suggestionsHeader}>
        Akun yang cocok di database
      </Text>
      {matches.map((person, index) => {
        const meta = [person.nim, person.email].filter(Boolean).join(' · ');
        return (
          <Pressable
            key={person.uid}
            accessibilityRole="button"
            accessibilityLabel={`Pilih ${person.displayName}`}
            onPress={() => onSelect(person)}
            style={({ pressed }) => [
              styles.suggestionRow,
              index > 0 && styles.suggestionDivider,
              pressed && styles.pressed,
            ]}
          >
            <Avatar name={person.displayName} size={36} tone="lavender" />
            <View style={styles.flexText}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {person.displayName}
              </Text>
              {meta ? (
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {meta}
                </Text>
              ) : null}
            </View>
            <Ionicons
              name="add-circle-outline"
              size={20}
              color={colors.violet}
            />
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  flexText: { flex: 1, minWidth: 0 },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.lavenderSubtle,
    borderWidth: 1,
    borderColor: colors.lavender,
  },
  suggestionsCard: {
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
    ...shadow.card,
  },
  suggestionsHeader: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestionDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  pressed: { opacity: 0.72 },
});
