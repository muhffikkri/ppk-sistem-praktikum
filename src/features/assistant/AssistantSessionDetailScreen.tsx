import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import {
  Banner,
  Button,
  ConfirmSheet,
  EmptyState,
  InfoRow,
  Screen,
  spacing,
  StatCard,
  StatRow,
  Text,
  BackButton,
  TextField,
} from '../../shared/ui';
import { formatClock, formatSessionDate, formatTimeRange } from './formatters';
import { useAssistantSessionDetail } from './useAssistantSessionDetail';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'AssistantSessionDetail'
>;

export function AssistantSessionDetailScreen({ route, navigation }: Props) {
  const { sessionId } = route.params;
  const {
    session,
    recap,
    toleranceMinutes,
    canOperate,
    canOpen,
    canClose,
    canEdit,
    canCancel,
    canReplace,
    statusHint,
    feedback,
    openSession,
    closeSession,
    cancelSession,
    dismissFeedback,
  } = useAssistantSessionDetail(sessionId);
  const [sheet, setSheet] = useState<'open' | 'close' | 'cancel' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  if (!session) {
    return (
      <Screen withDock={false}>
        <BackButton title="Detail sesi" onPress={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle-outline"
          title="Sesi tidak ditemukan"
          description="Sesi ini tidak tersedia atau sudah dihapus"
          action={
            <Button
              label="Kembali ke jadwal"
              variant="outline"
              onPress={() => navigation.goBack()}
            />
          }
        />
      </Screen>
    );
  }

  const confirmAction = async () => {
    if (!sheet) return;
    // Alasan pembatalan wajib (asumsi 18); sheet tetap terbuka sampai diisi.
    if (sheet === 'cancel' && !cancelReason.trim()) return;
    setSubmitting(true);
    try {
      if (sheet === 'open') {
        await openSession();
      } else if (sheet === 'close') {
        await closeSession();
      } else if (sheet === 'cancel') {
        await cancelSession(cancelReason);
      }
    } finally {
      setSubmitting(false);
      setSheet(null);
    }
  };

  return (
    <Screen withDock={false}>
      <BackButton title="Detail sesi" onPress={() => navigation.goBack()} />

      {feedback ? (
        <Banner
          title={feedback.kind === 'success' ? 'Berhasil' : 'Aksi sesi gagal'}
          message={feedback.message}
          tone={feedback.kind === 'success' ? 'success' : 'danger'}
          onDismiss={dismissFeedback}
        />
      ) : null}

      <StatRow>
        <StatCard
          variant="panel"
          value={recap.summary.presentCount}
          label="Hadir"
        />
        <StatCard
          variant="panel"
          value={recap.summary.excusedCount}
          label="Izin"
        />
        <StatCard
          variant="panel"
          value={recap.summary.absentCount}
          label="Belum hadir"
        />
      </StatRow>

      <View style={styles.info}>
        <InfoRow
          label="Kelas"
          value={`${session.courseName}\n${session.groupName}`}
        />
        <InfoRow label="Judul" value={session.title ?? '-'} />
        <InfoRow
          label="Tanggal"
          value={formatSessionDate(session.startsAt)}
        />
        <InfoRow
          label="Waktu"
          value={formatTimeRange(session.startsAt, session.endsAt)}
        />
        <InfoRow
          label="Toleransi"
          value={`${toleranceMinutes} menit`}
        />
        {session.openedAt ? (
          <InfoRow label="Dibuka" value={formatClock(session.openedAt)} />
        ) : null}
        {session.closedAt ? (
          <InfoRow label="Ditutup" value={formatClock(session.closedAt)} />
        ) : null}
        {session.cancelledAt ? (
          <InfoRow
            label="Dibatalkan"
            value={formatClock(session.cancelledAt)}
          />
        ) : null}
      </View>

      <View style={styles.actions}>
        <Text variant="caption" tone="muted">
          {statusHint}
        </Text>
        {canOperate && session.status === 'scheduled' ? (
          <Button
            label="Buka sesi"
            disabled={!canOpen}
            onPress={() => setSheet('open')}
          />
        ) : null}
        {canOperate && session.status === 'open' ? (
          <Button
            label="Tampilkan kode presensi"
            onPress={() =>
              navigation.navigate('AssistantSessionQr', { sessionId })
            }
          />
        ) : null}
        {canClose ? (
          <Button
            label="Tutup sesi"
            variant="outline"
            onPress={() => setSheet('close')}
          />
        ) : null}
        <Button
          label={`Lihat kehadiran (${recap.summary.presentCount}/${recap.summary.total})`}
          variant="soft"
          onPress={() =>
            navigation.navigate('AssistantAttendanceRoster', { sessionId })
          }
        />
        {canEdit ? (
          <Button
            label="Geser sesi"
            variant="outline"
            onPress={() =>
              navigation.navigate('AssistantSessionForm', { sessionId })
            }
          />
        ) : null}
        {canReplace ? (
          <Button
            label="Buat sesi pengganti"
            variant="outline"
            onPress={() =>
              navigation.navigate('AssistantSessionForm', {
                replacesSessionId: sessionId,
              })
            }
          />
        ) : null}
        {canCancel || (canOperate && session.status === 'closed') ? (
          <Button
            label="Batalkan sesi"
            variant="destructive"
            disabled={!canCancel}
            onPress={() => setSheet('cancel')}
          />
        ) : null}
      </View>

      <ConfirmSheet
        visible={sheet !== null}
        title={
          sheet === 'open'
            ? 'Buka sesi sekarang?'
            : sheet === 'cancel'
              ? 'Batalkan sesi?'
              : 'Tutup sesi?'
        }
        description={
          sheet === 'open'
            ? `${session.courseName} · ${session.groupName} · ${formatTimeRange(session.startsAt, session.endsAt)}. Praktikan bisa langsung absen.`
            : sheet === 'cancel'
              ? 'Sesi tetap tampil di jadwal Praktikan sebagai dibatalkan dan tidak bisa dibuka.'
              : `Praktikan tidak bisa absen lagi. Tercatat ${recap.summary.presentCount} dari ${recap.summary.total} peserta.`
        }
        tone={sheet === 'close' || sheet === 'cancel' ? 'danger' : 'default'}
        confirmLabel={
          sheet === 'open'
            ? 'Buka sesi'
            : sheet === 'cancel'
              ? 'Batalkan sesi'
              : 'Tutup sesi'
        }
        loading={submitting}
        onConfirm={() => {
          void confirmAction();
        }}
        onCancel={() => setSheet(null)}
      >
        {sheet === 'cancel' ? (
          <TextField
            label="Alasan pembatalan"
            value={cancelReason}
            onChangeText={setCancelReason}
            placeholder="Mis. Asprak sakit"
          />
        ) : null}
      </ConfirmSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { gap: spacing.sm },
  actions: { gap: spacing.sm },
});
