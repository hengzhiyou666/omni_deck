import { useThemeStyles } from '../../hooks/useAppTheme';
import type { AppTheme } from '../../constants/theme';
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Switch,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { usePairingStore, normalizePairingHost } from '../../stores/usePairingStore';
import { useRosStore } from '../../stores/useRosStore';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { usePresetsStore } from '../../stores/usePresetsStore';
import { useOnboardingStore } from '../../stores/useOnboardingStore';
import { SetupGuide } from '../../components/SetupGuide';
import { useOrientation } from '../../hooks/useOrientation';
import { useTranslation } from '../../lib/i18n';
import { ProductHeader } from '../../components/ProductUI';

const PUBLISH_RATE_OPTIONS = [5, 10, 20, 30];
const DEPTH_OPTIONS = [4, 6, 8, 12];
const ARRAY_LIMIT_OPTIONS = [8, 16, 32, 64];
const DEADZONE_OPTIONS = [0.05, 0.1, 0.15, 0.2, 0.3];

export default function SettingsScreen() {
  const themeMode = useSettingsStore(s => s.themeMode);
  const setThemeMode = useSettingsStore(s => s.setThemeMode);
  const { theme, styles } = useThemeStyles(createStyles);
  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const { t, language: activeLanguage } = useTranslation();
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const keepAwake = useSettingsStore((s) => s.keepAwake);
  const publishRateHz = useSettingsStore((s) => s.publishRateHz);
  const autoDetectTopics = useSettingsStore((s) => s.autoDetectTopics);
  const fieldPickerDepth = useSettingsStore((s) => s.fieldPickerDepth);
  const fieldPickerArrayLimit = useSettingsStore((s) => s.fieldPickerArrayLimit);
  const setHapticsEnabled = useSettingsStore((s) => s.setHapticsEnabled);
  const setKeepAwake = useSettingsStore((s) => s.setKeepAwake);
  const setPublishRateHz = useSettingsStore((s) => s.setPublishRateHz);
  const setAutoDetectTopics = useSettingsStore((s) => s.setAutoDetectTopics);
  const setFieldPickerDepth = useSettingsStore((s) => s.setFieldPickerDepth);
  const setFieldPickerArrayLimit = useSettingsStore((s) => s.setFieldPickerArrayLimit);
  const tabRailSide = useSettingsStore((s) => s.tabRailSide);
  const setTabRailSide = useSettingsStore((s) => s.setTabRailSide);
  const gamepadDeadzone = useSettingsStore((s) => s.gamepadDeadzone);
  const setGamepadDeadzone = useSettingsStore((s) => s.setGamepadDeadzone);

  const robotUrl = useLayoutStore((s) => s.robotUrl);
  const [showGuide, setShowGuide] = React.useState(false);

  const pairing = usePairingStore((s) => s.pairing);
  const savePairing = usePairingStore((s) => s.save);
  const clearPairing = usePairingStore((s) => s.clear);
  const [pairHost, setPairHost] = React.useState('');
  const [pairUser, setPairUser] = React.useState('');
  const [pairToken, setPairToken] = React.useState('');
  const [pairPin, setPairPin] = React.useState('');

  React.useEffect(() => {
    usePairingStore.getState().load();
  }, []);
  React.useEffect(() => {
    if (!pairing) return;
    setPairHost(pairing.host);
    setPairUser(pairing.user);
    setPairToken(pairing.token);
    setPairPin(pairing.pin ?? '');
  }, [pairing]);

  const handleSavePairing = () => {
    const host = normalizePairingHost(pairHost);
    const user = pairUser.trim();
    const token = pairToken.trim();
    const pin = pairPin.trim();
    if (!host || !user || !token) {
      Alert.alert(t('settings.security'), t('settings.securityInvalid'));
      return;
    }
    savePairing({ host, user, token, ...(pin ? { pin } : {}) });
    const trimmed = pairHost.trim();
    const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `wss://${host}`;
    useRosStore.getState().setTransportType('foxglove');
    useRosStore.getState().connectToUrl(url);
  };

  const handleClearPairing = () => {
    Alert.alert(
      t('settings.securityClearTitle'),
      t('settings.securityClearMessage'),
      [
        { text: t('settings.cancel'), style: 'cancel' },
        { text: t('settings.clear'), style: 'destructive', onPress: clearPairing },
      ],
    );
  };

  const handleResetLayouts = () => {
    if (!robotUrl) return;
    Alert.alert(
      t('settings.resetLayoutsTitle'),
      t('settings.resetLayoutsMessage'),
      [
        { text: t('settings.cancel'), style: 'cancel' },
        {
          text: t('settings.reset'),
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem(`ros2mobile_layouts_${robotUrl}`);
            useLayoutStore.getState().reset();
          },
        },
      ],
    );
  };

  const handleClearConnections = () => {
    Alert.alert(
      t('settings.clearConnectionsTitle'),
      t('settings.clearConnectionsMessage'),
      [
        { text: t('settings.cancel'), style: 'cancel' },
        {
          text: t('settings.clear'),
          style: 'destructive',
          onPress: async () => {
            useRosStore.getState().disconnect();
            await AsyncStorage.setItem('ros2mobile_saved_connections', '[]');
            useRosStore.setState({ savedConnections: [] });
          },
        },
      ],
    );
  };

  const handleResetAll = () => {
    Alert.alert(
      t('settings.resetAllTitle'),
      t('settings.resetAllMessage'),
      [
        { text: t('settings.cancel'), style: 'cancel' },
        {
          text: t('settings.resetEverything'),
          style: 'destructive',
          onPress: async () => {
            try {
              const allKeys = await AsyncStorage.getAllKeys();
              const layoutKeys = allKeys.filter((k) =>
                k.startsWith('ros2mobile_layouts_'),
              );
              await AsyncStorage.multiRemove([
                'ros2mobile_settings',
                'ros2mobile_saved_connections',
                'ros2mobile_global_presets',
                'ros2mobile_onboarding',
                ...layoutKeys,
              ]);
            } catch {}
            useRosStore.getState().disconnect();
            useRosStore.setState({ savedConnections: [] });
            useLayoutStore.getState().reset();
            usePresetsStore.setState({ presets: [], loaded: false });
            useOnboardingStore.getState().reset();
            useSettingsStore.setState({
              language: 'en',
              hapticsEnabled: true,
              keepAwake: true,
              publishRateHz: 10,
              autoDetectTopics: true,
              themeMode: 'light',
              fieldPickerDepth: 8,
              fieldPickerArrayLimit: 32,
              tabRailSide: 'left',
              gamepadDeadzone: 0.1,
              gamepadAutoLayout: 'left-drive',
              loaded: false,
            });
          },
        },
      ],
    );
  };

  const { isLandscape, screenWidth } = useOrientation();
  const hasColumns = isLandscape && screenWidth >= 720;
  const sectionHeading = (label: string, icon: keyof typeof Ionicons.glyphMap) => (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionIcon}>
        <Ionicons name={icon} size={16} color={theme.colors.accentPrimary} />
      </View>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{label}</Text>
    </View>
  );

  const preferencesSection = (
    <>
      {sectionHeading(t('settings.preferences'), 'options-outline')}
      <View style={styles.card}>
        <Text style={styles.rowTitle}>{language === 'zh' ? '外观主题' : 'Appearance'}</Text>
        <View style={styles.segmentedRow}>
          {(['light', 'dark', 'system'] as const).map((mode, index) => <TouchableOpacity key={mode}
            accessibilityRole="button" accessibilityState={{ selected: themeMode === mode }}
            style={[styles.segmentButton, themeMode === mode && styles.segmentButtonActive]}
            onPress={() => setThemeMode(mode)} activeOpacity={0.75}>
            <Text style={[styles.segmentText, themeMode === mode && styles.segmentTextActive]}>
              {(language === 'zh' ? ['浅色', '深色', '跟随系统'] : ['Light', 'Dark', 'System'])[index]}
            </Text>
          </TouchableOpacity>)}
        </View>
        <View style={styles.divider} />
        <Text style={styles.rowTitle}>{t('settings.language')}</Text>
        <Text style={styles.rowSubtitle}>{t('settings.languageHint')}</Text>
        <View style={styles.segmentedRow}>
          {([
            { value: 'en' as const, label: t('settings.english') },
            { value: 'zh' as const, label: t('settings.chinese') },
          ]).map(({ value, label }) => (
            <TouchableOpacity
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: language === value }}
              style={[
                styles.segmentButton,
                language === value && styles.segmentButtonActive,
              ]}
              onPress={() => setLanguage(value)}
            >
              <Text
                style={[
                  styles.segmentText,
                  language === value && styles.segmentTextActive,
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.divider} />
        <View style={styles.toggleRow}>
          <View style={styles.toggleLabel}>
            <Text style={styles.rowTitle}>{t('settings.haptics')}</Text>
          </View>
          <Switch
            accessibilityLabel={t('settings.haptics')}
            value={hapticsEnabled}
            onValueChange={setHapticsEnabled}
            trackColor={{ false: theme.colors.borderSubtle, true: theme.colors.accentPrimary }}
            thumbColor={theme.colors.textPrimary}
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.toggleRow}>
          <View style={styles.toggleLabel}>
            <Text style={styles.rowTitle}>{t('settings.keepAwake')}</Text>
            <Text style={styles.rowSubtitle}>{t('settings.keepAwakeHint')}</Text>
          </View>
          <Switch
            accessibilityLabel={t('settings.keepAwake')}
            value={keepAwake}
            onValueChange={setKeepAwake}
            trackColor={{ false: theme.colors.borderSubtle, true: theme.colors.accentPrimary }}
            thumbColor={theme.colors.textPrimary}
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.toggleRow}>
          <View style={styles.toggleLabel}>
            <Text style={styles.rowTitle}>{t('settings.autoDetect')}</Text>
            <Text style={styles.rowSubtitle}>{t('settings.autoDetectHint')}</Text>
          </View>
          <Switch
            accessibilityLabel={t('settings.autoDetect')}
            value={autoDetectTopics}
            onValueChange={setAutoDetectTopics}
            trackColor={{ false: theme.colors.borderSubtle, true: theme.colors.accentPrimary }}
            thumbColor={theme.colors.textPrimary}
          />
        </View>
        <View style={styles.divider} />
        <Text style={styles.rowTitle}>{t('settings.tabSide')}</Text>
        <Text style={styles.rowSubtitle}>{t('settings.tabSideHint')}</Text>
        <View style={styles.segmentedRow}>
          {(['left', 'right'] as const).map((side) => (
            <TouchableOpacity
              key={side}
              accessibilityRole="button"
              accessibilityState={{ selected: tabRailSide === side }}
              style={[
                styles.segmentButton,
                tabRailSide === side && styles.segmentButtonActive,
              ]}
              onPress={() => setTabRailSide(side)}
            >
              <Text
                style={[
                  styles.segmentText,
                  tabRailSide === side && styles.segmentTextActive,
                ]}
              >
                {t(side === 'left' ? 'settings.left' : 'settings.right')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {sectionHeading(t('settings.control'), 'speedometer-outline')}
      <View style={styles.card}>
        <Text style={styles.rowTitle}>{t('settings.publishRate')}</Text>
        <Text style={styles.rowSubtitle}>{t('settings.publishRateHint')}</Text>
        <View style={styles.segmentedRow}>
          {PUBLISH_RATE_OPTIONS.map((rate) => (
            <TouchableOpacity
              key={rate}
              accessibilityRole="button"
              accessibilityState={{ selected: publishRateHz === rate }}
              style={[
                styles.segmentButton,
                publishRateHz === rate && styles.segmentButtonActive,
              ]}
              onPress={() => setPublishRateHz(rate)}
            >
              <Text
                style={[
                  styles.segmentText,
                  publishRateHz === rate && styles.segmentTextActive,
                ]}
              >
                {rate} Hz
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {sectionHeading(t('settings.gamepad'), 'game-controller-outline')}
      <View style={styles.card}>
        <Text style={styles.rowTitle}>{t('settings.autoStick')}</Text>
        <Text style={styles.rowSubtitle}>{t('settings.autoStickHint')}</Text>
        <View style={styles.mappingRow}>
          <View style={styles.mappingItem}>
            <Text style={styles.mappingText}>{t('settings.leftDrive')}</Text>
          </View>
          <View style={styles.mappingItem}>
            <Text style={styles.mappingText}>{t('settings.leftSteer')}</Text>
          </View>
        </View>
        <View style={styles.divider} />
        <Text style={styles.rowTitle}>{t('settings.deadzone')}</Text>
        <Text style={styles.rowSubtitle}>{t('settings.deadzoneHint')}</Text>
        <View style={styles.segmentedRow}>
          {DEADZONE_OPTIONS.map((dz) => (
            <TouchableOpacity
              key={dz}
              accessibilityRole="button"
              accessibilityState={{ selected: gamepadDeadzone === dz }}
              style={[
                styles.segmentButton,
                gamepadDeadzone === dz && styles.segmentButtonActive,
              ]}
              onPress={() => setGamepadDeadzone(dz)}
            >
              <Text
                style={[
                  styles.segmentText,
                  gamepadDeadzone === dz && styles.segmentTextActive,
                ]}
              >
                {dz}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </>
  );

  const fieldPickerSection = (
    <>
      {sectionHeading(t('settings.fieldPicker'), 'layers-outline')}
      <View style={styles.card}>
        <Text style={styles.rowTitle}>{t('settings.maxDepth')}</Text>
        <Text style={styles.rowSubtitle}>{t('settings.maxDepthHint')}</Text>
        <View style={styles.segmentedRow}>
          {DEPTH_OPTIONS.map((d) => (
            <TouchableOpacity
              key={d}
              accessibilityRole="button"
              accessibilityState={{ selected: fieldPickerDepth === d }}
              style={[
                styles.segmentButton,
                fieldPickerDepth === d && styles.segmentButtonActive,
              ]}
              onPress={() => setFieldPickerDepth(d)}
            >
              <Text
                style={[
                  styles.segmentText,
                  fieldPickerDepth === d && styles.segmentTextActive,
                ]}
              >
                {d}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.divider} />
        <Text style={styles.rowTitle}>{t('settings.arrayLimit')}</Text>
        <Text style={styles.rowSubtitle}>{t('settings.arrayLimitHint')}</Text>
        <View style={styles.segmentedRow}>
          {ARRAY_LIMIT_OPTIONS.map((n) => (
            <TouchableOpacity
              key={n}
              accessibilityRole="button"
              accessibilityState={{ selected: fieldPickerArrayLimit === n }}
              style={[
                styles.segmentButton,
                fieldPickerArrayLimit === n && styles.segmentButtonActive,
              ]}
              onPress={() => setFieldPickerArrayLimit(n)}
            >
              <Text
                style={[
                  styles.segmentText,
                  fieldPickerArrayLimit === n && styles.segmentTextActive,
                ]}
              >
                {n}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </>
  );

  const securitySection = (
    <>
      {sectionHeading(t('settings.security'), 'shield-checkmark-outline')}
      <View style={styles.card}>
        <Text style={styles.formHint}>{t('settings.securityHint')}</Text>
        <Text style={styles.rowTitle}>{t('settings.securityHost')}</Text>
        <TextInput
          accessibilityLabel={t('settings.securityHost')}
          style={styles.input}
          value={pairHost}
          onChangeText={setPairHost}
          placeholder="192.168.1.50"
          placeholderTextColor={theme.colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text style={styles.rowTitle}>{t('settings.securityUser')}</Text>
        <TextInput
          accessibilityLabel={t('settings.securityUser')}
          style={styles.input}
          value={pairUser}
          onChangeText={setPairUser}
          placeholder="alice"
          placeholderTextColor={theme.colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text style={styles.rowTitle}>{t('settings.securityToken')}</Text>
        <TextInput
          accessibilityLabel={t('settings.securityToken')}
          style={styles.input}
          value={pairToken}
          onChangeText={setPairToken}
          placeholder="omni_…"
          placeholderTextColor={theme.colors.textMuted}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text style={styles.rowTitle}>{t('settings.securityPin')}</Text>
        <TextInput
          accessibilityLabel={t('settings.securityPin')}
          style={styles.input}
          value={pairPin}
          onChangeText={setPairPin}
          placeholder="SPKI SHA-256"
          placeholderTextColor={theme.colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity accessibilityRole="button" style={styles.primaryAction} onPress={handleSavePairing}>
          <Ionicons name="key-outline" size={17} color={theme.colors.onAccent} />
          <Text style={styles.primaryActionText}>{t('settings.securitySave')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ disabled: !pairing }}
          style={[styles.actionRow, !pairing && styles.actionRowDisabled]}
          onPress={handleClearPairing}
          disabled={!pairing}
        >
          <Ionicons
            name="trash-outline"
            size={16}
            color={pairing ? theme.colors.statusError : theme.colors.textMuted}
          />
          <Text style={[styles.actionText, styles.actionTextDestructive, !pairing && styles.actionTextDisabled]}>
            {t('settings.securityClear')}
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );

  const dataSection = (
    <>
      {sectionHeading(t('settings.data'), 'archive-outline')}
      <View style={styles.card}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ disabled: !robotUrl }}
          style={[styles.actionRow, !robotUrl && styles.actionRowDisabled]}
          onPress={handleResetLayouts}
          disabled={!robotUrl}
        >
          <Ionicons
            name="refresh-outline"
            size={16}
            color={robotUrl ? theme.colors.statusError : theme.colors.textMuted}
          />
          <Text style={[styles.actionText, styles.actionTextDestructive, !robotUrl && styles.actionTextDisabled]}>
            {t('settings.resetLayouts')}
          </Text>
        </TouchableOpacity>
        <View style={styles.rowDivider} />
        <TouchableOpacity accessibilityRole="button" style={styles.actionRow} onPress={handleClearConnections}>
          <Ionicons name="wifi-outline" size={16} color={theme.colors.statusError} />
          <Text style={[styles.actionText, styles.actionTextDestructive]}>
            {t('settings.clearConnections')}
          </Text>
        </TouchableOpacity>
        <View style={styles.rowDivider} />
        <TouchableOpacity accessibilityRole="button" style={styles.actionRow} onPress={handleResetAll}>
          <Ionicons name="trash-outline" size={16} color={theme.colors.statusError} />
          <Text style={[styles.actionText, styles.actionTextDestructive]}>
            {t('settings.resetAll')}
          </Text>
        </TouchableOpacity>
      </View>

      {sectionHeading(t('settings.about'), 'information-circle-outline')}
      <View style={styles.card}>
        <View style={styles.infoRow}>
          <Text style={styles.label}>{t('settings.version')}</Text>
          <Text style={styles.value}>
            {Constants.expoConfig?.version || '1.0.0'}
            {' '}
            <Text style={styles.buildNumber}>
              ({Constants.expoConfig?.android?.versionCode ?? Constants.expoConfig?.ios?.buildNumber ?? '?'})
            </Text>
          </Text>
        </View>
        <View style={styles.rowDivider} />
        <TouchableOpacity accessibilityRole="button" style={styles.actionRow} onPress={() => setShowGuide(true)}>
          <Ionicons name="book-outline" size={16} color={theme.colors.accentPrimary} />
          <Text style={styles.actionText}>{t('settings.setupGuide')}</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  return (
    <SafeAreaView style={styles.container} edges={isLandscape ? [] : ['top']}>
      <ProductHeader
        title={activeLanguage === 'zh' ? '设置' : 'Settings'}
        subtitle={activeLanguage === 'zh' ? '应用、控制器与连接参数' : 'App, controls and connection'}
      />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, hasColumns && styles.scrollContentWide]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {hasColumns ? (
          <View style={styles.landscapeRow}>
            <View style={styles.landscapeColumn}>
              {preferencesSection}
            </View>
            <View style={styles.landscapeColumn}>
              {securitySection}
              {fieldPickerSection}
              {dataSection}
            </View>
          </View>
        ) : (
          <>
            {preferencesSection}
            {securitySection}
            {fieldPickerSection}
            {dataSection}
          </>
        )}
      </ScrollView>
      <SetupGuide visible={showGuide} onClose={() => setShowGuide(false)} />
    </SafeAreaView>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bgBase,
  },
  scrollContent: {
    width: '100%',
    maxWidth: theme.sizes.contentMax,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 40,
  },
  scrollContentWide: {
    maxWidth: 1160,
    paddingHorizontal: 24,
  },
  landscapeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  landscapeColumn: {
    flex: 1,
    minWidth: 0,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
    marginBottom: 10,
  },
  sectionIcon: {
    width: 29,
    height: 29,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.accentPrimaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    ...theme.typography.headingSm,
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  card: {
    backgroundColor: theme.colors.bgElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radius.lg,
    padding: 16,
    marginBottom: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingVertical: 3,
  },
  toggleLabel: {
    flex: 1,
    paddingRight: 12,
  },
  rowTitle: {
    ...theme.typography.headingSm,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  rowSubtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  formHint: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.bgInset,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  input: {
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.bgInset,
    borderColor: theme.colors.borderSubtle,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    minHeight: 45,
    paddingVertical: 11,
    marginTop: 6,
    marginBottom: 10,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.borderSubtle,
    marginVertical: 11,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.borderSubtle,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 4,
    padding: 3,
    marginTop: 10,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.bgInset,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  segmentButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    paddingHorizontal: 3,
    paddingVertical: 7,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentButtonActive: {
    backgroundColor: theme.colors.accentPrimaryMuted,
    borderColor: theme.colors.accentPrimary + '55',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    color: theme.colors.textSecondary,
  },
  segmentTextActive: {
    color: theme.colors.accentPrimary,
    fontWeight: '700',
  },
  mappingRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  mappingItem: {
    backgroundColor: theme.colors.bgSurface,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    flexShrink: 1,
  },
  mappingText: { ...theme.typography.labelSm, color: theme.colors.textSecondary },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingVertical: 10,
  },
  actionRowDisabled: {
    opacity: 0.4,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.accentPrimary,
    flexShrink: 1,
  },
  actionTextDestructive: {
    color: theme.colors.statusError,
  },
  actionTextDisabled: {
    color: theme.colors.textMuted,
  },
  primaryAction: {
    minHeight: 46,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accentPrimary,
  },
  primaryActionText: { color: theme.colors.onAccent, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
  },
  label: {
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  value: {
    fontSize: 14,
    color: theme.colors.textPrimary,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  buildNumber: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontWeight: '400',
  },
});
