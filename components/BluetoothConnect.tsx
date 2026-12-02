import { useSettingsStore } from '../stores/useSettingsStore';
import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ProductButton } from './ProductUI';
import { robotBle, requestBlePermission } from '../modules/expo-robot-ble/src';
import { useRosStore } from '../stores/useRosStore';

export function BluetoothConnect({ navigateOnConnect = true }: { navigateOnConnect?: boolean }) {
  const { theme, styles } = useThemeStyles(createStyles);
  const zh = useSettingsStore(s => s.language) === 'zh';
  const router = useRouter();
  const [devices, setDevices] = useState<Record<string, { id: string; name: string; rssi: number }>>({});
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const found = robotBle?.addListener('device', (device: { id: string; name: string; rssi: number }) =>
      setDevices((old) => ({ ...old, [device.id]: device })));
    const failed = robotBle?.addListener('scanError', ({ error }: { error: string }) => { setError(error); setScanning(false); });
    return () => { found?.remove(); failed?.remove(); void robotBle?.stopScan(); };
  }, []);
  useEffect(() => {
    if (!scanning) return;
    const timer = setTimeout(() => setScanning(false), 10000);
    return () => clearTimeout(timer);
  }, [scanning]);
  const scan = async () => {
    try {
      setError(''); await requestBlePermission(); setDevices({});
      await robotBle!.scan(); setScanning(true);
    } catch (e) { setError((e as Error).message); }
  };
  const connect = async (id: string) => {
    setConnecting(true); setError('');
    try {
      useRosStore.getState().setTransportType('ble');
      await useRosStore.getState().connectToUrl(`ble://${id}`);
      const { connection } = useRosStore.getState();
      if (connection.status === 'connected') {
        if (navigateOnConnect) router.push('/(tabs)/device');
      } else setError(connection.error ?? 'Bluetooth connection failed');
    } finally { setConnecting(false); }
  };
  const discovered = Object.values(devices);
  return (
    <View style={styles.container}>
      <View style={styles.scanRow}>
        <ProductButton label={scanning ? (zh ? '扫描中…' : 'Scanning…') : (zh ? '蓝牙扫描' : 'Bluetooth scan')} icon="bluetooth" onPress={scan} loading={scanning} disabled={connecting} />
      </View>
      <Text style={styles.hint}>{zh ? '通过蓝牙发现设备和配网。连上 Wi-Fi 后，可按需开启视频和点云。' : 'Discover and configure over Bluetooth. Enable video or point clouds after connecting to Wi-Fi.'}</Text>
      {discovered.length ? (
        <View style={styles.deviceList}>
          {discovered.map((device) => (
            <TouchableOpacity
              key={device.id}
              accessibilityRole="button"
              accessibilityLabel={`${device.name} · ${device.rssi} dBm`}
              accessibilityState={{ disabled: connecting }}
              style={[styles.discovered, connecting && styles.disabled]}
              disabled={connecting}
              onPress={() => void connect(device.id)}
            >
              <View style={styles.deviceIcon}><Ionicons name="bluetooth" size={18} color={theme.colors.accentPrimary} /></View>
              <Text style={styles.deviceName} numberOfLines={1}>{device.name}</Text>
              <Text style={styles.signal}>{device.rssi} dBm</Text>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      {!!error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: { gap: theme.spacing.md },
  scanRow: { alignSelf: 'flex-start' },
  hint: { ...theme.typography.bodySm, color: theme.colors.textSecondary },
  deviceList: { gap: theme.spacing.sm },
  discovered: {
    minHeight: theme.sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.bgInset,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radius.md,
    padding: theme.spacing.sm,
  },
  deviceIcon: { width: 30, height: 30, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accentPrimaryMuted },
  deviceName: { ...theme.typography.headingSm, color: theme.colors.textPrimary, flex: 1, minWidth: 0 },
  signal: { ...theme.typography.monoXs, color: theme.colors.textSecondary },
  error: { ...theme.typography.bodySm, color: theme.colors.statusError, backgroundColor: theme.colors.statusErrorGlow, padding: theme.spacing.sm, borderRadius: theme.radius.sm },
  disabled: { opacity: 0.5 },
});
