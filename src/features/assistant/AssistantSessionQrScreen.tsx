import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { RootStackParamList } from '../../app/navigation';
import { encodeSessionQr } from '../../domain/sessionQr';
import {
  Button,
  EmptyState,
  InfoRow,
  LoadingState,
  radius,
  Screen,
  spacing,
  StatCard,
  StatRow,
  Text,
  BackButton,
} from '../../shared/ui';
import {
  requestAttendanceQr,
  type AttendanceQr,
} from '../../services/firestore/attendanceQrService';
import { SessionQrCode } from './components/SessionQrCode';
import { formatTimeRange } from './formatters';
import { useAssistantSessionDetail } from './useAssistantSessionDetail';

type Props = NativeStackScreenProps<RootStackParamList, 'AssistantSessionQr'>;

const MAX_QR_SIZE = 320;

export function AssistantSessionQrScreen({ route, navigation }: Props) {
  const { sessionId } = route.params;
  const { session, attendees } = useAssistantSessionDetail(sessionId);
  const { width } = useWindowDimensions();
  const qrSize = Math.min(width - spacing.lg * 2, MAX_QR_SIZE);
  const [qr, setQr] = useState<AttendanceQr | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const sessionOpen = session?.status === 'open';

  useEffect(() => {
    if (!sessionOpen) return;
    let active = true;
    const load = async () => {
      setIsGenerating(true);
      const result = await requestAttendanceQr(sessionId);
      if (!active) return;
      setIsGenerating(false);
      if (result.ok) {
        setQr(result.data);
        setNow(Date.now());
        setQrError(null);
      } else {
        setQrError(result.message);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [sessionId, sessionOpen, reloadKey]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  if (!session || !sessionOpen) {
    return (
      <Screen withDock={false}>
        <BackButton title="Kode Presensi" onPress={() => navigation.goBack()} />
        <EmptyState
          icon="lock-closed-outline"
          title={session ? 'Sesi tidak sedang dibuka' : 'Sesi tidak ditemukan'}
          description={
            session
              ? 'Kode presensi hanya tersedia selama sesi berstatus dibuka.'
              : 'Sesi ini tidak tersedia atau sudah dihapus.'
          }
        />
      </Screen>
    );
  }

  const totalParticipants = Math.max(
    session.participantIds?.length ?? 0,
    attendees.length,
  );
  const expiresAtMs = qr ? Date.parse(qr.expiresAt) : 0;
  const remainingMs = Math.max(0, expiresAtMs - now);
  const qrExpired = Boolean(qr && remainingMs === 0);
  const remainingLabel = `${Math.floor(remainingMs / 60_000)
    .toString()
    .padStart(2, '0')}:${Math.floor((remainingMs % 60_000) / 1_000)
    .toString()
    .padStart(2, '0')}`;

  return (
    <Screen withDock={false}>
      <BackButton title="Kode Presensi" onPress={() => navigation.goBack()} />

      <View style={styles.qrWrap}>
        {qr && !qrExpired ? (
          <SessionQrCode value={encodeSessionQr(qr.token)} size={qrSize} />
        ) : qrExpired ? (
          <EmptyState
            icon="time-outline"
            title="QR kedaluwarsa"
            description="Buat QR baru agar praktikan dapat melakukan presensi."
          />
        ) : qrError ? (
          <EmptyState
            icon="refresh-outline"
            title="Kode belum tersedia"
            description={qrError}
            action={
              <Button
                label="Coba lagi"
                variant="outline"
                onPress={() => setReloadKey((value) => value + 1)}
              />
            }
          />
        ) : (
          <LoadingState label="Menyiapkan QR presensi…" />
        )}
      </View>

      <Text variant="caption" tone="muted" style={styles.hint}>
        {qr && !qrExpired
          ? `Berlaku sampai ${new Date(expiresAtMs).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · Sisa ${remainingLabel}`
          : 'QR berlaku selama 15 menit setelah dibuat.'}{' '}
        Presensi tetap divalidasi dari dalam area lab.
      </Text>

      <Button
        label={qrExpired || !qr ? 'Buat QR presensi' : 'Buat ulang QR'}
        variant="primary"
        loading={isGenerating}
        onPress={async () => {
          setIsGenerating(true);
          setQr(null);
          setQrError(null);
          try {
            const result = await requestAttendanceQr(sessionId);
            if (result.ok) {
              setQr(result.data);
              setNow(Date.now());
            } else {
              setQrError(result.message);
            }
          } finally {
            setIsGenerating(false);
          }
        }}
      />

      <StatRow>
        <StatCard variant="panel" value={attendees.length} label="Hadir" />
        <StatCard variant="panel" value={totalParticipants} label="Peserta" />
      </StatRow>

      <View style={styles.info}>
        <InfoRow
          label="Waktu"
          value={formatTimeRange(session.startsAt, session.endsAt)}
        />
        {session.lab ? <InfoRow label="Lab" value={session.lab} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  qrWrap: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  hint: { textAlign: 'center' },
  info: { gap: spacing.sm },
});
