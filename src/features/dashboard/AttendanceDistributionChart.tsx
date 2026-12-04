import { StyleSheet, View } from 'react-native';

import type { AslabAttendanceTrend } from '../../domain/aslabAnalyticsTypes';
import { buildAttendanceChartBuckets } from '../../domain/aslabAttendanceTrend';
import type {
  DashboardPeriod,
  PeriodRange,
} from '../../domain/labDashboardRules';
import { Card, CardContent, CardOverline, Text } from '../../shared/ui';
import { colors, radius, spacing } from '../../theme/tokens';

const BAR_HEIGHT = 96;
const CHART_LABEL = 'Distribusi kehadiran';

const SEGMENTS = [
  { key: 'ontime', label: 'Tepat waktu', color: colors.violet },
  { key: 'late', label: 'Terlambat', color: colors.lime },
  { key: 'excused', label: 'Izin', color: colors.lavender },
  { key: 'absent', label: 'Absen', color: colors.border },
] as const;

/** Bar visualizer mengikuti pandangan design.md (lavender/violet/lime). */
export function AttendanceDistributionChart({
  trend,
  period,
  range,
}: {
  trend: AslabAttendanceTrend[];
  period: DashboardPeriod;
  range: PeriodRange;
}) {
  const buckets = buildAttendanceChartBuckets(trend, period, range);
  const peak = Math.max(
    1,
    ...buckets.map(
      (item) => item.ontime + item.late + item.excused + item.absent,
    ),
  );

  return (
    <Card variant="panel">
      <CardContent>
        <CardOverline>{CHART_LABEL}</CardOverline>
        {buckets.length > 0 ? (
          <>
            <View style={styles.legend}>
              {SEGMENTS.map((segment) => (
                <View key={segment.key} style={styles.legendItem}>
                  <View
                    style={[styles.dot, { backgroundColor: segment.color }]}
                  />
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {segment.label}
                  </Text>
                </View>
              ))}
            </View>
            <View style={styles.chart}>
              {buckets.map((item) => (
                <View key={item.key} style={styles.column}>
                  <View style={styles.stack}>
                    {SEGMENTS.map((segment) =>
                      item[segment.key] > 0 ? (
                        <View
                          key={segment.key}
                          style={[
                            styles.segment,
                            {
                              backgroundColor: segment.color,
                              height: Math.max(
                                3,
                                Math.round(
                                  (item[segment.key] / peak) * BAR_HEIGHT,
                                ),
                              ),
                            },
                          ]}
                        />
                      ) : null,
                    )}
                  </View>
                  <Text
                    variant="caption"
                    tone="muted"
                    numberOfLines={1}
                    style={styles.label}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <Text variant="caption" tone="muted">
            Belum ada catatan kehadiran pada periode ini.
          </Text>
        )}
      </CardContent>
    </Card>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  column: { flex: 1, alignItems: 'center', gap: spacing.xs, minWidth: 0 },
  stack: {
    width: '100%',
    maxWidth: 28,
    height: BAR_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'stretch',
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  segment: { width: '100%' },
  label: { textAlign: 'center' },
});
