import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Lab } from '../../domain/geoTypes';
import type { AssignableUser } from '../../services/firestore/labDistributionService';
import {
  Avatar,
  Card,
  SectionHeader,
  StatusBadge,
  Text,
} from '../../shared/ui';
import { colors, radius, shadow, spacing } from '../../theme/tokens';

export type LabDistributionStatus = {
  lab: Lab;
  assistantCount: number;
  participantCount: number;
  needsAssistant: boolean;
  needsParticipant: boolean;
};

/** Daftar lab aktif yang belum memiliki Asprak atau praktikan. */
export function AttentionLabSection({
  items,
  selectedLabId,
  onPickAction,
}: {
  items: LabDistributionStatus[];
  selectedLabId: string;
  onPickAction: (labId: string, action: 'assistant' | 'participant') => void;
}) {
  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <SectionHeader title={`Lab perlu perhatian (${items.length})`} />
      <View style={styles.list}>
        {items.map((item) => {
          const isSelected = selectedLabId === item.lab.id;
          return (
            <Card
              key={item.lab.id}
              variant="panel"
              interactive={false}
              style={[
                styles.attentionCard,
                isSelected && styles.attentionCardSelected,
              ]}
            >
              <View style={styles.attentionHeader}>
                <View style={styles.labIconTile}>
                  <Ionicons
                    name="business-outline"
                    size={18}
                    color={colors.violet}
                  />
                </View>
                <View style={styles.flexText}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {item.lab.name}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {item.lab.building || 'Lokasi lab belum diisi'}
                  </Text>
                </View>
              </View>

              <View style={styles.badgesRow}>
                {item.needsAssistant ? (
                  <StatusBadge label="Belum ada Asprak" tone="lavender" />
                ) : null}
                {item.needsParticipant ? (
                  <StatusBadge label="Belum ada Praktikan" tone="pink" />
                ) : null}
              </View>

              <View style={styles.quickPickRow}>
                {item.needsAssistant ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Tambah Asprak untuk ${item.lab.name}`}
                    onPress={() => onPickAction(item.lab.id, 'assistant')}
                    style={({ pressed }) => [
                      styles.pickPill,
                      styles.pickPillViolet,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="person-add-outline"
                      size={14}
                      color={colors.violet}
                    />
                    <Text variant="captionStrong" tone="violet">
                      Tambah Asprak
                    </Text>
                  </Pressable>
                ) : null}
                {item.needsParticipant ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Tambah Praktikan untuk ${item.lab.name}`}
                    onPress={() => onPickAction(item.lab.id, 'participant')}
                    style={({ pressed }) => [
                      styles.pickPill,
                      styles.pickPillBlue,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="people-outline"
                      size={14}
                      color={colors.blue}
                    />
                    <Text variant="captionStrong" style={styles.pickBlueText}>
                      Tambah Praktikan
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </Card>
          );
        })}
      </View>
    </View>
  );
}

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
  section: { gap: spacing.sm },
  list: { gap: spacing.sm },
  attentionCard: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadow.card,
  },
  attentionCardSelected: {
    borderColor: colors.violet,
  },
  attentionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  labIconTile: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.lavenderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexText: { flex: 1, minWidth: 0 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  quickPickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  pickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  pickPillViolet: {
    backgroundColor: colors.lavenderSubtle,
    borderColor: colors.lavender,
  },
  pickPillBlue: {
    backgroundColor: colors.blueSoft,
    borderColor: colors.blueBorder,
  },
  pickBlueText: { color: colors.blue },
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
