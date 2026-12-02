import { useThemeStyles } from '../../hooks/useAppTheme';
import type { AppTheme } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NetworkSettings } from '../../components/NetworkSettings';
import { BluetoothConnect } from '../../components/BluetoothConnect';
import { ConnectionForm } from '../../components/ConnectionForm';
import { ProductButton, ProductCard, ProductHeader, SectionHeader, StatusPill } from '../../components/ProductUI';
import { SavedConnections } from '../../components/SavedConnections';
import { SetupGuide } from '../../components/SetupGuide';
import { useOrientation } from '../../hooks/useOrientation';
import { useProductCopy } from '../../lib/product-copy';
import { useOnboardingStore } from '../../stores/useOnboardingStore';
import { useRosStore } from '../../stores/useRosStore';

function displayHost(url: string): string {
  if (url.startsWith('demo://')) return 'Omni Scout · Demo';
  try { return new URL(url).hostname; } catch { return url; }
}

export default function DeviceScreen() {
  const { theme, styles } = useThemeStyles(createStyles);
  const router = useRouter();
  const { pc, language } = useProductCopy();
  const { isLandscape, screenWidth } = useOrientation();
  const wide = isLandscape && screenWidth >= 720;
  const connection = useRosStore((s) => s.connection);
  const transportType = useRosStore((s) => s.transportType);
  const disconnect = useRosStore((s) => s.disconnect);
  const [showManual, setShowManual] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showNetwork, setShowNetwork] = useState(false);
  useEffect(() => { if (connection.status === 'connected' && transportType === 'ble') setShowNetwork(true); }, [connection.status, transportType]);
  const connected = connection.status === 'connected';
  const demo = connection.url.startsWith('demo://');
  const transportLabel = transportType === 'ble' ? 'Bluetooth' : transportType === 'foxglove' ? 'Foxglove' : demo ? 'Demo' : 'Rosbridge';

  const openDemo = () => {
    useRosStore.getState().setTransportType('demo');
    useRosStore.getState().connectToUrl('demo://localhost');
    useOnboardingStore.getState().setHasUsedDemo();
    router.push('/(tabs)');
  };

  const selectSaved = (url: string) => {
    const saved = useRosStore.getState().savedConnections.find((item) => item.url === url);
    if (saved?.transport) useRosStore.getState().setTransportType(saved.transport);
    useRosStore.getState().connectToUrl(url);
    router.push('/(tabs)/control');
  };

  return (
    <SafeAreaView style={styles.safe} edges={isLandscape ? [] : ['top']}>
      <ProductHeader
        title={pc('device.title')}
        subtitle={pc('device.subtitle')}
        trailing={(
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={pc('device.guide')} style={styles.helpButton} onPress={() => setShowGuide(true)}>
            <Ionicons name="help-circle-outline" size={22} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        )}
      />
      <ScrollView contentContainerStyle={[styles.content, isLandscape && styles.landscapeContent]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {connected ? (
          <View>
            <SectionHeader title={pc('device.active')} />
            <ProductCard style={[styles.activeCard, wide && styles.activeCardWide]}>
              <View style={[styles.activeTop, wide && styles.activeTopWide]}>
                <View style={styles.deviceIcon}><Ionicons name="hardware-chip-outline" size={26} color={theme.colors.accentPrimary} /></View>
                <View style={styles.activeCopy}>
                  <View style={styles.activeNameRow}>
                    <Text style={styles.deviceName} numberOfLines={1}>{displayHost(connection.url)}</Text>
                    <StatusPill label={demo ? pc('home.demoRobot') : pc('home.online')} tone={demo ? 'warning' : 'success'} />
                  </View>
                  <Text style={styles.deviceAddress} numberOfLines={1}>{connection.url}</Text>
                </View>
              </View>
              <View style={[styles.activeFooter, wide && styles.activeFooterWide]}>
                <View style={styles.connectionDetail}>
                  <Ionicons name={transportType === 'ble' ? 'bluetooth' : 'git-network-outline'} size={17} color={theme.colors.textMuted} />
                  <Text style={styles.connectionDetailText}>{pc('device.connectedVia', { transport: transportLabel })}</Text>
                </View>
                <ProductButton label={pc('device.disconnect')} icon="power-outline" variant="danger" compact onPress={disconnect} />
              </View>
            </ProductCard>
          </View>
        ) : null}
        <View style={[styles.columns, wide && styles.columnsLandscape]}>
          <View style={[styles.column, wide && styles.connectColumn]}>
            <SectionHeader title={pc('device.add')} />
            <ProductCard style={styles.formCard}>
              <BluetoothConnect />
              <View style={styles.connectionActions}>
                <ProductButton label={language === 'zh' ? '手动输入连接地址' : 'Enter connection address'} icon={showManual ? 'chevron-up-outline' : 'chevron-down-outline'} variant="ghost" compact onPress={() => setShowManual(!showManual)} />
                <ProductButton label={language === 'zh' ? '网络与传输' : 'Network & streaming'} icon="wifi-outline" variant="secondary" compact onPress={() => setShowNetwork(true)} />
              </View>
              {showManual && (
                <View style={styles.manualPanel}>
                  <Text style={styles.sectionHint}>{pc('device.addHint')}</Text>
                  <ConnectionForm />
                </View>
              )}
            </ProductCard>
          </View>

          <View style={[styles.column, wide && styles.supportColumn]}>
            <SavedConnections onSelect={selectSaved} />
            <ProductCard style={styles.supportCard}>
              <View style={styles.demoTop}>
                <View style={styles.demoIllustration}>
                  <Ionicons name="scan-outline" size={23} color={theme.colors.accentPrimary} />
                </View>
                <View style={styles.demoCopy}>
                  <Text style={styles.demoTitle}>{pc('device.demo')}</Text>
                  <Text style={styles.demoText}>{pc('device.demoHint')}</Text>
                </View>
              </View>
              <View style={styles.secondaryActions}>
                <ProductButton label={pc('device.openDemo')} icon="play" variant="secondary" compact disabled={demo && connected} onPress={openDemo} />
              </View>
            </ProductCard>
            <ProductCard style={styles.supportCard}>
              <View style={styles.demoTop}>
                <View style={styles.helpIcon}><Ionicons name="book-outline" size={22} color={theme.colors.textSecondary} /></View>
                <View style={styles.demoCopy}>
                  <Text style={styles.demoTitle}>{pc('device.guide')}</Text>
                  <Text style={styles.demoText}>{pc('device.addHint')}</Text>
                </View>
              </View>
              <View style={styles.secondaryActions}>
                <ProductButton label={pc('device.guide')} icon="book-outline" variant="secondary" compact onPress={() => setShowGuide(true)} />
                <ProductButton label={pc('tabs.settings')} icon="shield-outline" variant="ghost" compact onPress={() => router.push('/(tabs)/settings')} />
              </View>
            </ProductCard>
          </View>
        </View>
      </ScrollView>
      <Modal visible={showNetwork} animationType="slide" onRequestClose={() => setShowNetwork(false)}>
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={[styles.content, styles.modalContent]} keyboardShouldPersistTaps="handled">
            <View style={styles.modalBack}>
              <ProductButton label={language === 'zh' ? '返回设备' : 'Back to device'} icon="arrow-back" variant="ghost" onPress={() => setShowNetwork(false)} />
            </View>
            <NetworkSettings onConnected={() => { setShowNetwork(false); router.push('/(tabs)/control'); }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
      <SetupGuide visible={showGuide} onClose={() => setShowGuide(false)} onTryDemo={openDemo} />
    </SafeAreaView>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bgBase },
  content: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing['3xl'], width: '100%', maxWidth: theme.sizes.contentMax, alignSelf: 'center' },
  landscapeContent: { maxWidth: 1120, paddingHorizontal: theme.spacing['2xl'] },
  modalContent: { paddingTop: theme.spacing.sm },
  modalBack: { alignSelf: 'flex-start', marginBottom: theme.spacing.sm },
  columns: { flexDirection: 'column' },
  columnsLandscape: { flexDirection: 'row', gap: theme.spacing.xl },
  column: { minWidth: 0 },
  connectColumn: { flex: 1.12 },
  supportColumn: { flex: 1 },
  helpButton: { width: theme.sizes.touchTarget, height: theme.sizes.touchTarget, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bgElevated, borderWidth: 1, borderColor: theme.colors.borderSubtle },
  activeCard: { gap: theme.spacing.md },
  activeCardWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  activeTop: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, flexShrink: 1, minWidth: 0 },
  activeTopWide: { flex: 1 },
  deviceIcon: { width: 52, height: 52, borderRadius: theme.radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accentPrimaryMuted },
  activeCopy: { flex: 1, minWidth: 0 },
  activeNameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: theme.spacing.sm },
  deviceName: { ...theme.typography.headingMd, color: theme.colors.textPrimary, flexShrink: 1 },
  deviceAddress: { ...theme.typography.monoSm, color: theme.colors.textMuted, marginTop: 3 },
  activeFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.sm, paddingTop: theme.spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.borderDefault },
  activeFooterWide: { paddingTop: 0, borderTopWidth: 0 },
  connectionDetail: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs, flexShrink: 1 },
  connectionDetailText: { ...theme.typography.bodySm, color: theme.colors.textSecondary, flexShrink: 1 },
  sectionHint: { ...theme.typography.bodySm, color: theme.colors.textMuted },
  formCard: { gap: theme.spacing.lg },
  connectionActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.sm, paddingTop: theme.spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.borderDefault },
  manualPanel: { gap: theme.spacing.md, padding: theme.spacing.md, borderRadius: theme.radius.md, backgroundColor: theme.colors.bgInset },
  supportCard: { gap: theme.spacing.md, marginTop: theme.spacing.lg },
  demoTop: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  demoIllustration: { width: 44, height: 44, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accentPrimaryMuted },
  helpIcon: { width: 44, height: 44, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bgSurface },
  demoCopy: { flex: 1, minWidth: 0 },
  demoTitle: { ...theme.typography.headingSm, color: theme.colors.textPrimary },
  demoText: { ...theme.typography.bodySm, color: theme.colors.textMuted, marginTop: 3 },
  secondaryActions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
});
