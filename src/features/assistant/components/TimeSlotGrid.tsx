import { Pressable, StyleSheet, View } from 'react-native';

import {
  formatHourLabel,
  nextHourBlockSelection,
  SESSION_LAST_HOUR,
  startHourOptions,
} from '../../../domain/sessionTimeRules';
import { Text, colors, radius, spacing } from '../../../shared/ui';

/** 07.00–19.00 bisa dipilih; 20.00 adalah batas akhir sesi. */
const GRID_HOURS = [...startHourOptions(), SESSION_LAST_HOUR];
const COLUMNS = 4;
const ROWS: number[][] = [];
for (let i = 0; i < GRID_HOURS.length; i += COLUMNS) {
  ROWS.push(GRID_HOURS.slice(i, i + COLUMNS));
}

export type TimeSlotGridProps = {
  occupiedHours: ReadonlySet<number>;
  startHour: number | null;
  endHour: number | null;
  onSelect: (startHour: number, endHour: number) => void;
};

/** Pemilih rentang jam sesi berupa blok jam 07.00–20.00. */
export function TimeSlotGrid({
  occupiedHours,
  startHour,
  endHour,
  onSelect,
}: TimeSlotGridProps) {
  const summary =
    startHour !== null && endHour !== null
      ? `${formatHourLabel(startHour)} – ${formatHourLabel(endHour)} · ${endHour - startHour} jam`
      : 'Pilih rentang waktu';

  return (
    <View>
      <View style={styles.header}>
        <Text variant="bodyStrong">Waktu Sesi</Text>
        <View style={styles.summaryPill}>
          <Text variant="captionStrong" tone="violet" numberOfLines={1}>
            {summary}
          </Text>
        </View>
      </View>

      <View
        accessibilityRole="group"
        accessibilityLabel="Pilih rentang waktu sesi"
      >
        {ROWS.map((row, index) => (
          <View key={index} style={styles.row}>
            {row.map((hour) => {
              const isBoundary = hour === SESSION_LAST_HOUR;
              const isOccupied = occupiedHours.has(hour);
              const isSelected =
                startHour !== null &&
                endHour !== null &&
                hour >= startHour &&
                hour < endHour;
              const disabled = isBoundary || isOccupied;

              return (
                <Pressable
                  key={hour}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isBoundary
                      ? `Batas akhir pukul ${formatHourLabel(hour)}`
                      : `${formatHourLabel(hour)}${isOccupied ? ' sudah terisi' : ''}`
                  }
                  accessibilityState={{ selected: isSelected, disabled }}
                  disabled={disabled}
                  onPress={() => {
                    const next = nextHourBlockSelection(
                      hour,
                      startHour,
                      endHour,
                      occupiedHours,
                    );
                    if (next) onSelect(next.startHour, next.endHour);
                  }}
                  style={[
                    styles.slot,
                    isSelected && styles.slotSelected,
                    isOccupied && styles.slotOccupied,
                    isBoundary && styles.slotBoundary,
                  ]}
                >
                  <Text
                    variant="bodyStrong"
                    tone={isSelected ? 'onDark' : isOccupied ? 'muted' : 'ink'}
                    style={(isOccupied || isBoundary) && styles.struck}
                    numberOfLines={1}
                  >
                    {formatHourLabel(hour)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.legendAvailable} />
          <Text variant="caption" tone="muted">
            Tersedia
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.legendSelected} />
          <Text variant="caption" tone="muted">
            Dipilih
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.legendOccupied} />
          <Text variant="caption" tone="muted">
            Tidak tersedia
          </Text>
        </View>
      </View>

      <Text variant="caption" tone="muted">
        Ketuk blok jam untuk memilih rentang waktu (1–4 jam).
      </Text>
      <Text variant="caption" tone="muted">
        Sesi berlangsung pada jam bulat antara 07.00 dan 20.00.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.lavenderSubtle,
    borderWidth: 1,
    borderColor: colors.lavender,
    maxWidth: '55%',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  slot: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
  },
  slotSelected: {
    backgroundColor: colors.violet,
    borderColor: colors.violet,
  },
  slotOccupied: {
    backgroundColor: colors.disabled,
    borderColor: colors.border,
  },
  slotBoundary: {
    backgroundColor: colors.lavenderSubtle,
    borderColor: colors.lavender,
  },
  struck: { textDecorationLine: 'line-through' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    marginTop: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendAvailable: {
    width: 12,
    height: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
  },
  legendSelected: {
    width: 12,
    height: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.violet,
  },
  legendOccupied: {
    width: 12,
    height: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.disabled,
  },
});
