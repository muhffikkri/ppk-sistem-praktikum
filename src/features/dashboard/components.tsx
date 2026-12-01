import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type {
  DashboardPeriod,
  LabActivityStatus,
  LabDashboardRow,
  PeriodRange,
} from '../../domain/labDashboardRules';
import { isSessionLive } from '../../domain/sessionRules';
import type { Session } from '../../domain/types';
import { formatSessionDate, formatTimeRange } from '../../shared/format/date';
import {
  Card,
  IconButton,
  SegmentedControl,
  StatusBadge,
  Text,
  type BadgeTone,
} from '../../shared/ui';
import { colors, radius, shadow, spacing } from '../../theme/tokens';
import {
  sessionStatusLabel,
  sessionStatusTone,
} from '../assistant/components/AssistantSessionCard';
import { PERIOD_OPTIONS, periodLabel } from './periodLabel';

const LAB_STATUS: Record<
  LabActivityStatus,
  { label: string; tone: BadgeTone; tileBg: string; iconColor: string }
> = {
  live: {
    label: 'Berlangsung',
    tone: 'violet',
    tileBg: colors.lavenderSubtle,
    iconColor: colors.violet,
  },
  scheduled: {
    label: 'Terjadwal',
    tone: 'lime',
    tileBg: colors.limeSoft,
    iconColor: colors.limeInk,
  },
  idle: {
    label: 'Kosong',
    tone: 'neutral',
    tileBg: colors.surface,
    iconColor: colors.inkMuted,
  },
  inactive: {
    label: 'Nonaktif',
    tone: 'danger',
    tileBg: colors.dangerSoft,
    iconColor: colors.dangerInk,
  },
};

const shortMonthFormatter = new Intl.DateTimeFormat('id-ID', {
  month: 'short',
});

/** Batas pergeseran periode agar query tetap dalam rentang semester. */
const MAX_OFFSET = 12;

export function PeriodFilter({
  period,
  offset,
  range,
  onChangePeriod,
  onChangeOffset,
}: {
  period: DashboardPeriod;
  offset: number;
  range: PeriodRange;
  onChangePeriod: (period: DashboardPeriod) => void;
  onChangeOffset: (offset: number) => void;
}) {
  const label = periodLabel(period, offset, range);
  return (
    <View style={styles.filter}>
      <SegmentedControl
        options={PERIOD_OPTIONS}
        value={period}
        onChange={onChangePeriod}
        accessibilityLabel="Filter periode dashboard"
      />
      {period !== 'all' ? (
        <View style={styles.periodRow}>
          <IconButton
            icon="chevron-back"
            variant="outline"
            accessibilityLabel="Periode sebelumnya"
            disabled={offset <= -MAX_OFFSET}
            onPress={() => onChangeOffset(offset - 1)}
          />
          <View style={styles.periodText} accessibilityLiveRegion="polite">
            <Text variant="bodyStrong" numberOfLines={1}>
              {label.title}
            </Text>
            {label.title !== label.detail ? (
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {label.detail}
              </Text>
            ) : null}
          </View>
          <IconButton
            icon="chevron-forward"
            variant="outline"
            accessibilityLabel="Periode berikutnya"
            disabled={offset >= MAX_OFFSET}
            onPress={() => onChangeOffset(offset + 1)}
          />
        </View>
      ) : null}
    </View>
  );
}

function sessionMeta(session: Session, withDate: boolean): string {
  return [
    withDate ? formatSessionDate(session.startsAt) : null,
    formatTimeRange(session.startsAt, session.endsAt),
    session.lab,
  ]
    .filter(Boolean)
    .join(' · ');
}

export const SessionActivityRow = memo(function SessionActivityRow({
  session,
  withDate = true,
  nowMs,
  onPress,
}: {
  session: Session;
  withDate?: boolean;
  nowMs: number;
  onPress?: () => void;
}) {
  const isLive = isSessionLive(session, nowMs);
  const startDate = new Date(session.startsAt);
  const validDate = !Number.isNaN(startDate.getTime());

  return (
    <Card
      variant="panel"
      interactive={Boolean(onPress)}
      onPress={onPress}
      style={styles.rowCard}
    >
      <View
        style={[
          styles.dateTile,
          isLive ? styles.dateTileLive : styles.dateTileIdle,
        ]}
      >
        {validDate ? (
          <>
            <Text variant="captionStrong" tone={isLive ? 'violet' : 'ink'}>
              {String(startDate.getDate())}
            </Text>
            <Text variant="caption" tone="muted">
              {shortMonthFormatter.format(startDate)}
            </Text>
          </>
        ) : (
          <Ionicons
            name="calendar-outline"
            size={18}
            color={isLive ? colors.violet : colors.inkMuted}
          />
        )}
      </View>
      <View style={styles.rowText}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {`${session.courseName} · ${session.groupName}`}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {sessionMeta(session, withDate)}
        </Text>
      </View>
      <StatusBadge
        label={isLive ? 'Berlangsung' : sessionStatusLabel[session.status]}
        tone={isLive ? 'violet' : sessionStatusTone[session.status]}
      />
    </Card>
  );
});

function labMeta(row: LabDashboardRow): string {
  if (row.current) {
    return `Berlangsung: ${row.current.courseName} · ${formatTimeRange(
      row.current.startsAt,
      row.current.endsAt,
    )}`;
  }
  if (row.next) {
    return `Berikutnya: ${formatSessionDate(row.next.startsAt)} · ${formatTimeRange(
      row.next.startsAt,
      row.next.endsAt,
    )}`;
  }
  return row.lab.building || 'Belum ada jadwal';
}

export const LabStatusRow = memo(function LabStatusRow({
  row,
  onPress,
}: {
  row: LabDashboardRow;
  onPress: (labId: string) => void;
}) {
  const status = LAB_STATUS[row.status];
  return (
    <Card
      variant="panel"
      accessibilityLabel={`${row.lab.name}, ${status.label}`}
      accessibilityHint="Membuka pengaturan lab"
      onPress={() => onPress(row.lab.id)}
      style={styles.rowCard}
    >
      <View style={[styles.iconTile, { backgroundColor: status.tileBg }]}>
        <Ionicons name="business-outline" size={20} color={status.iconColor} />
      </View>
      <View style={styles.rowText}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {row.lab.name}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {labMeta(row)}
        </Text>
      </View>
      <StatusBadge label={status.label} tone={status.tone} />
    </Card>
  );
});

const styles = StyleSheet.create({
  filter: { gap: spacing.sm },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  periodText: { flex: 1, alignItems: 'center', minWidth: 0 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius['2xl'],
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadow.card,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTile: {
    width: 44,
    minHeight: 46,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dateTileLive: { backgroundColor: colors.lavenderSubtle },
  dateTileIdle: { backgroundColor: colors.surface },
  rowText: { flex: 1, minWidth: 0, gap: spacing.xs },
});
