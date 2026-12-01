import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { RootStackParamList } from '../../app/navigation';
import { isLeaveBlockingCheckIn } from '../../domain/leaveRules';
import { parseSessionQr } from '../../domain/sessionQr';
import { getCurrentDeviceLocation } from '../../services/location/deviceLocationService';
import { useTransitionReady } from '../../shared/navigation/useTransitionReady';
import {
  Banner,
  Button,
  colors,
  EmptyState,
  LoadingState,
  radius,
  Screen,
  spacing,
  Text,
} from '../../shared/ui';
import { useStudentLeaveViewModel } from '../leave/useStudentLeaveViewModel';

type Props = NativeStackScreenProps<RootStackParamList, 'BarcodeScan'>;

const VIEWFINDER_SIZE = 260;
const CORNER_SIZE = 32;
const CORNER_BORDER = 4;

export function BarcodeScanScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const handled = useRef(false);
  const [invalid, setInvalid] = useState(false);
  const [leaveBlocked, setLeaveBlocked] = useState(false);
  const { getLeaveForSession } = useStudentLeaveViewModel();
  const cameraReady = useTransitionReady();

  // Kontrol flash dan zoom kamera (0.0 - 1.0)
  const [torch, setTorch] = useState(false);
  const [zoom, setZoom] = useState(0);

  // Koordinat GPS praktikan live
  const [locationText, setLocationText] = useState('Mencari sinyal GPS…');

  useEffect(() => {
    let mounted = true;
    getCurrentDeviceLocation({ timeoutMs: 8000 })
      .then((res) => {
        if (!mounted) return;
        if (res.ok) {
          setLocationText(
            `${res.fix.latitude.toFixed(6)}, ${res.fix.longitude.toFixed(6)}`,
          );
        } else {
          setLocationText('GPS tidak aktif');
        }
      })
      .catch(() => {
        if (mounted) setLocationText('GPS tidak aktif');
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(1, Math.round((prev + 0.25) * 100) / 100));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(0, Math.round((prev - 0.25) * 100) / 100));
  };

  const resetScanner = () => {
    handled.current = false;
    setInvalid(false);
    setLeaveBlocked(false);
    setScanned(false);
  };

  if (!permission) {
    return (
      <Screen withDock={false}>
        <LoadingState label="Memeriksa izin kamera…" />
      </Screen>
    );
  }

  if (!permission.granted) {
    return (
      <Screen withDock={false}>
        <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
          <Pressable
            accessibilityLabel="Kembali"
            accessibilityRole="button"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.iconButtonPressed,
            ]}
          >
            <Ionicons name="chevron-back" size={24} color={colors.onPrimary} />
          </Pressable>
        </View>
        <EmptyState
          title="Izin kamera belum diberikan"
          description="Izinkan akses kamera agar bisa memindai kode presensi praktikum."
          action={
            <Button
              label="Izinkan Kamera"
              variant="primary"
              onPress={requestPermission}
            />
          }
        />
      </Screen>
    );
  }

  return (
    <View style={styles.root}>
      {cameraReady ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          zoom={zoom}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={
            scanned
              ? undefined
              : ({ data }) => {
                  if (handled.current) return;
                  handled.current = true;
                  setScanned(true);
                  const parsed = parseSessionQr(data);
                  if (!parsed) {
                    setInvalid(true);
                  } else if (
                    isLeaveBlockingCheckIn(getLeaveForSession(parsed.sessionId))
                  ) {
                    setLeaveBlocked(true);
                  } else {
                    navigation.replace('StudentCheckIn', {
                      sessionId: parsed.sessionId,
                      qrToken: parsed.token,
                    });
                  }
                }
          }
        />
      ) : null}

      {/* Floating Top Bar: Back, Title, Flash */}
      <View style={[styles.topBar, { top: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityLabel="Kembali"
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.iconButtonPressed,
          ]}
        >
          <Ionicons name="chevron-back" size={24} color={colors.onPrimary} />
        </Pressable>

        <View style={styles.titlePill}>
          <Text variant="captionStrong" tone="onDark">
            Scan Presensi
          </Text>
        </View>

        <Pressable
          accessibilityLabel={torch ? 'Matikan lampu kilat' : 'Nyalakan lampu kilat'}
          accessibilityRole="button"
          onPress={() => setTorch((t) => !t)}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.iconButtonPressed,
          ]}
        >
          <Ionicons
            name={torch ? 'flash' : 'flash-outline'}
            size={20}
            color={torch ? colors.lime : colors.onPrimary}
          />
        </Pressable>
      </View>

      {/* Center Viewfinder */}
      <View style={styles.centerContainer} pointerEvents="none">
        <View style={styles.viewfinder}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>
      </View>

      {/* Bottom Floating Area: GPS, Zoom, Guidance, Alert */}
      <View
        style={[styles.bottomArea, { paddingBottom: insets.bottom + spacing.lg }]}
      >
        {invalid || leaveBlocked ? (
          <View style={styles.alertCard}>
            <Banner
              tone={invalid ? 'danger' : 'warning'}
              title={invalid ? 'Bukan kode presensi' : 'Izin sudah disetujui'}
              message={
                invalid
                  ? 'Pindai kode presensi yang ditampilkan asisten pada sesi yang sedang dibuka.'
                  : 'Izin untuk sesi ini sudah disetujui. Presensi tidak diperlukan.'
              }
            />
            <Button
              label="Scan Lagi"
              variant="primary"
              onPress={resetScanner}
            />
          </View>
        ) : (
          <View style={styles.controlsColumn}>
            {/* Koordinat GPS praktikan */}
            <View style={styles.coordPill}>
              <Ionicons
                name="location-outline"
                size={16}
                color={colors.lime}
                style={styles.coordIcon}
              />
              <Text variant="captionStrong" tone="onDark" numberOfLines={1}>
                {locationText}
              </Text>
            </View>

            {/* Baris kontrol zoom */}
            <View style={styles.zoomRow}>
              <Pressable
                accessibilityLabel="Perkecil zoom"
                accessibilityRole="button"
                onPress={handleZoomOut}
                disabled={zoom <= 0}
                style={({ pressed }) => [
                  styles.zoomButton,
                  pressed && styles.iconButtonPressed,
                ]}
              >
                <Ionicons name="remove" size={18} color={colors.onPrimary} />
              </Pressable>

              <View style={styles.zoomBadge}>
                <Text variant="captionStrong" tone="onDark">
                  {`${Math.round(zoom * 100)}%`}
                </Text>
              </View>

              <Pressable
                accessibilityLabel="Perbesar zoom"
                accessibilityRole="button"
                onPress={handleZoomIn}
                disabled={zoom >= 1}
                style={({ pressed }) => [
                  styles.zoomButton,
                  pressed && styles.iconButtonPressed,
                ]}
              >
                <Ionicons name="add" size={18} color={colors.onPrimary} />
              </Pressable>
            </View>

            {/* Teks Instruksi */}
            <View style={styles.guidanceBox}>
              <Text variant="bodyStrong" tone="onDark" style={styles.guidanceTitle}>
                Posisikan kode QR di dalam bingkai
              </Text>
              <Text variant="caption" tone="onDarkMuted" style={styles.guidanceSub}>
                Kamera akan memindai otomatis saat QR terdeteksi
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  topBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.cameraPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPressed: {
    backgroundColor: colors.cameraPillPressed,
  },
  titlePill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius['2xl'],
    backgroundColor: colors.cameraPill,
  },
  centerContainer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: colors.blue,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_BORDER,
    borderLeftWidth: CORNER_BORDER,
    borderTopLeftRadius: radius.lg,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_BORDER,
    borderRightWidth: CORNER_BORDER,
    borderTopRightRadius: radius.lg,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_BORDER,
    borderLeftWidth: CORNER_BORDER,
    borderBottomLeftRadius: radius.lg,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_BORDER,
    borderRightWidth: CORNER_BORDER,
    borderBottomRightRadius: radius.lg,
  },
  bottomArea: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  controlsColumn: {
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
  },
  coordPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cameraPill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius['2xl'],
  },
  coordIcon: {
    marginRight: spacing.xs,
  },
  zoomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  zoomButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cameraPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBadge: {
    height: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius['2xl'],
    backgroundColor: colors.cameraPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guidanceBox: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  guidanceTitle: {
    textAlign: 'center',
  },
  guidanceSub: {
    textAlign: 'center',
  },
  alertCard: {
    width: '100%',
    backgroundColor: colors.panel,
    borderRadius: radius['2xl'],
    padding: spacing.md,
    gap: spacing.sm,
  },
});
