import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';

import type { RootStackParamList } from '../../app/navigation';
import type { Fine } from '../../domain/types';
import { subscribeFine } from '../../services/firestore/fineSubscriptionService';
import { useAuth } from '../../state';
import {
  Banner,
  Button,
  Card,
  CardContent,
  ErrorState,
  InfoRow,
  Screen,
  SkeletonList,
  Stack,
  StatusBadge,
  Text,
  BackButton,
} from '../../shared/ui';
import {
  fineStatusLabel,
  fineStatusTone,
  formatRupiah,
  paymentFailureLabel,
} from './fineFormat';
import { finePaymentState } from '../../domain/finePayment';
import { formatSessionDate } from '../student/formatters';
import { useFineCheckout } from './useFineCheckout';

type Props = NativeStackScreenProps<RootStackParamList, 'StudentFineDetail'>;

export function StudentFineDetailScreen({ navigation, route }: Props) {
  const { fineId } = route.params;
  const { user } = useAuth();
  const [fine, setFine] = useState<Fine | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const checkout = useFineCheckout(fineId, user?.uid);
  const payState = fine ? finePaymentState(fine, checkout.latest) : null;
  const payLabel =
    payState === 'awaiting'
      ? 'Lanjutkan pembayaran'
      : payState === 'retry'
        ? 'Bayar ulang'
        : 'Bayar sekarang';

  useEffect(() => {
    if (!user) return;
    return subscribeFine(
      fineId,
      (data) => {
        if (data && data.studentId !== user.uid) {
          setFine(null);
          setError('Tagihan tidak ditemukan.');
        } else {
          setFine(data);
          if (!data) setError('Tagihan tidak ditemukan.');
        }
        setLoading(false);
      },
      (message) => {
        setError(message);
        setLoading(false);
      },
    );
  }, [fineId, user, retry]);

  const doRetry = () => {
    setLoading(true);
    setError(null);
    setRetry((v) => v + 1);
  };

  return (
    <Screen>
      <BackButton title="Detail Tagihan" onPress={() => navigation.goBack()} />

      {loading ? (
        <SkeletonList variant="card" count={2} label="Memuat detail tagihan…" />
      ) : null}

      {!loading && error ? (
        <ErrorState
          title="Gagal memuat tagihan"
          message={error}
          onRetry={doRetry}
        />
      ) : null}

      {!loading && fine ? (
        <Stack gap="md">
          <Card>
            <CardContent>
              <Stack gap="sm">
                <StatusBadge
                  label={fineStatusLabel(fine.status)}
                  tone={fineStatusTone(fine.status)}
                />
                <Text variant="title">{formatRupiah(fine.amount)}</Text>
              </Stack>
              <InfoRow label="Sesi" value={fine.courseName ?? fine.sessionId} />
              {fine.groupName ? (
                <InfoRow label="Kelompok" value={fine.groupName} />
              ) : null}
              {fine.lab ? <InfoRow label="Lab" value={fine.lab} /> : null}
              <InfoRow
                label="Tanggal tagihan"
                value={fine.issuedAt ? formatSessionDate(fine.issuedAt) : '-'}
              />
              <InfoRow label="Status" value={fineStatusLabel(fine.status)} />
            </CardContent>
          </Card>

          {checkout.error ? (
            <Banner
              tone="danger"
              title="Pembayaran belum bisa diproses"
              message={checkout.error}
            />
          ) : null}

          {checkout.latestError ? (
            <Banner
              tone="warning"
              title="Status pembayaran belum termuat"
              message={checkout.latestError}
            />
          ) : null}

          {payState === 'awaiting' ? (
            <Banner
              tone="warning"
              title="Menunggu pembayaran"
              message="Selesaikan pembayaran di halaman Midtrans. Status diperbarui setelah pembayaran diverifikasi."
            />
          ) : null}

          {payState === 'retry' && checkout.latest ? (
            <Banner
              tone="danger"
              title="Pembayaran gagal"
              message={`${paymentFailureLabel(checkout.latest.failureReason)} Kamu bisa membayar ulang.`}
            />
          ) : null}

          {fine.status === 'unpaid' ? (
            <Button
              label={checkout.paying ? 'Menyiapkan pembayaran…' : payLabel}
              onPress={checkout.pay}
              loading={checkout.paying}
              disabled={checkout.paying || checkout.checking}
            />
          ) : null}

          {payState === 'awaiting' ? (
            <Button
              label={checkout.checking ? 'Mengecek status…' : 'Cek status'}
              variant="outline"
              onPress={checkout.checkStatus}
              loading={checkout.checking}
              disabled={checkout.paying || checkout.checking}
            />
          ) : null}

          {fine.status === 'paid' ? (
            <Banner
              tone="success"
              title="Tagihan lunas"
              message="Pembayaran sudah diverifikasi."
            />
          ) : null}

          {fine.status === 'waived' ? (
            <Banner
              tone="warning"
              title="Tagihan dibebaskan"
              message={
                fine.waiveReason ?? fine.waivedReason ?? 'Denda ini dibebaskan.'
              }
            />
          ) : null}

          <Button
            label="Lihat riwayat pembayaran"
            variant="outline"
            onPress={() => navigation.navigate('StudentPaymentHistory')}
          />
        </Stack>
      ) : null}
    </Screen>
  );
}
