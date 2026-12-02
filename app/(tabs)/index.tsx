import { useThemeStyles } from '../../hooks/useAppTheme';
import type { AppTheme } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  InlineNotice,
  Metric,
  ProductButton,
  ProductCard,
  ProductHeader,
  SectionHeader,
  StatusPill,
} from '../../components/ProductUI';
import { useOrientation } from '../../hooks/useOrientation';
import { useProductCopy } from '../../lib/product-copy';
import { resolveHomeModeKey } from '../../lib/runtime-presentation';
import {
  cancelMission,
  pauseMission,
  resumeMission,
} from '../../lib/mission/api';
import { LOCALIZATION_STATE, MISSION_STATE } from '../../lib/mission/types';
import { useControlAuthorityStore } from '../../stores/useControlAuthorityStore';
import { useAutonomyRuntimeStore } from '../../stores/useAutonomyRuntimeStore';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { useMissionStore } from '../../stores/useMissionStore';
import { useRosStore } from '../../stores/useRosStore';

function robotName(url: string, demo: boolean): string {
  if (demo) return 'Omni Scout · Demo';
  try {
    return new URL(url).hostname || url;
  } catch {
    return url.replace(/^wss?:\/\//, '').split('/')[0] || 'Omni Robot';
  }
}

function formatBattery(value: number | undefined, demo: boolean): string {
  if (demo) return '86%';
  if (value === undefined || !Number.isFinite(value)) return '—';
  const normalized = value <= 1 ? value * 100 : value;
  return `${Math.round(normalized)}%`;
}

function missionStateText(state: number, language: 'en' | 'zh'): string {
  const values: Record<number, [string, string]> = {
    [MISSION_STATE.PENDING]: ['等待执行', 'Pending'],
    [MISSION_STATE.EXECUTING]: ['执行中', 'In progress'],
    [MISSION_STATE.PAUSED]: ['已暂停', 'Paused'],
    [MISSION_STATE.SUCCEEDED]: ['已完成', 'Completed'],
    [MISSION_STATE.CANCELED]: ['已取消', 'Canceled'],
    [MISSION_STATE.FAILED]: ['执行失败', 'Failed'],
    [MISSION_STATE.INTERRUPTED]: ['已中断', 'Interrupted'],
  };
  const pair = values[state] ?? ['暂无任务', 'No mission'];
  return language === 'zh' ? pair[0] : pair[1];
}

export default function HomeScreen() {
  const { theme, styles } = useThemeStyles(createStyles);
  const router = useRouter();
  const { pc, language } = useProductCopy();
  const { isLandscape, screenWidth } = useOrientation();
  const wide = isLandscape && screenWidth >= 720;
  const connection = useRosStore((s) => s.connection);
  const transport = useRosStore((s) => s.transport);
  const mission = useMissionStore((s) => s.status);
  const robot = useMissionStore((s) => s.robotStrip);
  const missionStatusStale = useMissionStore((s) => s.missionStatusStale);
  const robotStateStale = useMissionStore((s) => s.robotStateStale);
  const lastError = useMissionStore((s) => s.lastError);
  const authorityStatus = useControlAuthorityStore((s) => s.status);
  const runtime = useAutonomyRuntimeStore((s) => s.status);
  const runtimeStale = useAutonomyRuntimeStore((s) => s.stale);
  const [battery, setBattery] = useState<number | undefined>();
  const [missionBusy, setMissionBusy] = useState(false);

  const connected = connection.status === 'connected';
  const demo = connection.url.startsWith('demo://');

  useEffect(() => {
    if (!connected || !transport) return;
    const subscription = transport.subscribe(
      '/battery_state',
      'sensor_msgs/msg/BatteryState',
      (message) => {
        const value = Number(message?.percentage);
        if (Number.isFinite(value)) setBattery(value);
      },
      1000,
    );
    return () => subscription.unsubscribe();
  }, [connected, transport]);

  const freshRobot = robotStateStale ? null : robot;
  const activeMission = !missionStatusStale && !!mission &&
    ([MISSION_STATE.PENDING, MISSION_STATE.EXECUTING, MISSION_STATE.PAUSED] as number[])
      .includes(mission.state);
  const warning = lastError || (!demo && connected && (missionStatusStale || robotStateStale))
    ? (lastError || (language === 'zh' ? '机器人业务状态已过期，正在等待新心跳' : 'Robot runtime state is stale; waiting for fresh heartbeats'))
    : freshRobot?.estop_latched
      ? (language === 'zh' ? '急停当前处于锁止状态' : 'Emergency stop is latched')
    : freshRobot?.localization_state === LOCALIZATION_STATE.LOST
      ? (language === 'zh' ? '机器人定位已丢失' : 'Robot localization is lost')
      : null;

  const mode = useMemo(() => {
    return pc(resolveHomeModeKey({
      runtime,
      runtimeStale,
      demo,
      activeMission,
      appOwnsBaseControl: authorityStatus === 'acquired',
    }));
  }, [activeMission, authorityStatus, demo, pc, runtime, runtimeStale]);

  const authority = useMemo(() => {
    if (demo || authorityStatus === 'unsupported') return language === 'zh' ? '无需接管' : 'Not required';
    if (authorityStatus === 'acquired') return language === 'zh' ? '本机控制' : 'Mobile control';
    if (authorityStatus === 'override_acquired') return language === 'zh' ? '人工覆盖导航' : 'Manual override';
    if (authorityStatus === 'override_available') return language === 'zh' ? '导航可人工覆盖' : 'Override available';
    if (authorityStatus === 'stale') return language === 'zh' ? '状态已过期' : 'Status stale';
    if (authorityStatus === 'owned_by_other') return language === 'zh' ? '其他终端' : 'Other operator';
    return language === 'zh' ? '未接管' : 'Not acquired';
  }, [authorityStatus, demo, language]);

  const openWorkspace = (layoutId: string) => {
    if (!connected) {
      router.push('/(tabs)/device' as any);
      return;
    }
    const hasLayout = useLayoutStore.getState().layouts.some((layout) => layout.id === layoutId);
    if (hasLayout) useLayoutStore.getState().setActiveLayout(layoutId);
    router.push('/(tabs)/control');
  };

  const controlMission = async (action: 'pause' | 'resume' | 'cancel') => {
    if (!transport || !mission?.mission_id || missionBusy) return;
    setMissionBusy(true);
    useMissionStore.getState().setError(null);
    try {
      const response = action === 'pause'
        ? await pauseMission(transport, mission.mission_id)
        : action === 'resume'
          ? await resumeMission(transport, mission.mission_id)
          : await cancelMission(transport, mission.mission_id);
      if (!response.accepted) useMissionStore.getState().setError(response.reason_text || (language === 'zh' ? '机器人拒绝了任务操作' : 'The robot rejected the mission action'));
    } catch (error: any) {
      useMissionStore.getState().setError(error?.message || String(error));
    } finally {
      setMissionBusy(false);
    }
  };

  const confirmMissionCancel = () => Alert.alert(
    language === 'zh' ? '停止当前任务' : 'Stop current mission',
    language === 'zh' ? '机器人将在安全边界停止当前巡检，是否继续？' : 'The robot will stop the inspection at a safe boundary. Continue?',
    [
      { text: language === 'zh' ? '返回' : 'Back', style: 'cancel' },
      { text: language === 'zh' ? '停止任务' : 'Stop mission', style: 'destructive', onPress: () => void controlMission('cancel') },
    ],
  );

  return (
    <SafeAreaView style={styles.safe} edges={isLandscape ? [] : ['top']}>
      <ProductHeader title={pc('home.title')} subtitle={pc('home.subtitle')} />
      <ScrollView contentContainerStyle={[styles.content, isLandscape && styles.contentLandscape]} showsVerticalScrollIndicator={false}>
        {!connected ? (
          <ProductCard style={[styles.offlineCard, wide && styles.offlineCardWide]}>
            <View style={styles.offlineIntro}>
              <View style={styles.offlineIcon}><Ionicons name="hardware-chip-outline" size={29} color={theme.colors.accentPrimary} /></View>
              <View style={styles.offlineCopy}>
                <Text style={styles.offlineTitle}>{pc('home.noRobot')}</Text>
                <Text style={styles.offlineText}>{pc('home.noRobotHint')}</Text>
              </View>
            </View>
            <View style={styles.offlineAction}>
              <ProductButton label={pc('home.connect')} icon="add" onPress={() => router.push('/(tabs)/device' as any)} />
            </View>
          </ProductCard>
        ) : (
          <>
            <SectionHeader title={pc('home.robot')} actionLabel={pc('home.manageDevice')} onAction={() => router.push('/(tabs)/device' as any)} />
            <ProductCard style={styles.robotCard}>
              <View style={styles.robotTop}>
                <View style={styles.robotGlyph}><Ionicons name="hardware-chip-outline" size={26} color={theme.colors.accentPrimary} /></View>
                <View style={styles.robotIdentity}>
                  <Text style={styles.robotName} numberOfLines={1}>{robotName(connection.url, demo)}</Text>
                  <Text style={styles.robotMeta} numberOfLines={1}>{demo ? pc('home.demoRobot') : connection.url}</Text>
                </View>
                <StatusPill label={pc('home.online')} tone={demo ? 'warning' : 'success'} />
              </View>
              <View style={[styles.metrics, wide && styles.metricsWide]}>
                <View style={[styles.metricPair, wide && styles.metricPairWide]}>
                  <View style={styles.metricCell}><Metric icon="battery-half" label={pc('home.battery')} value={formatBattery(freshRobot?.battery_percentage ?? battery, demo)} tone="success" /></View>
                  <View style={styles.metricCell}><Metric icon="wifi" label={pc('home.network')} value={pc('home.networkStable')} tone="success" /></View>
                </View>
                <View style={[styles.metricPair, wide && styles.metricPairWide]}>
                  <View style={styles.metricCell}><Metric icon="navigate-circle-outline" label={pc('home.localization')} value={demo || freshRobot?.localization_state === LOCALIZATION_STATE.LOCALIZED ? pc('home.localized') : pc('home.localizationUnknown')} /></View>
                  <View style={styles.metricCell}><Metric icon="options-outline" label={pc('home.mode')} value={mode} /></View>
                </View>
              </View>
              <View style={styles.authorityRow}>
                <View style={styles.authorityKey}>
                  <Ionicons name="shield-checkmark-outline" size={17} color={theme.colors.textMuted} />
                  <Text style={styles.authorityLabel}>{language === 'zh' ? '控制权' : 'Control authority'}</Text>
                </View>
                <Text style={styles.authorityValue} numberOfLines={2}>{authority}</Text>
              </View>
            </ProductCard>

            <View style={styles.noticeWrap}>
              <InlineNotice
                title={warning ? pc('home.warning') : pc('home.systemHealthy')}
                message={warning || pc('home.systemHealthyHint')}
                tone={warning ? 'danger' : 'success'}
                actionLabel={warning ? pc('home.viewAlerts') : undefined}
                onAction={warning ? () => router.push('/alerts' as any) : undefined}
              />
            </View>

            <SectionHeader title={pc('home.quickActions')} />
            <View style={[styles.quickRow, wide && styles.quickRowWide]}>
              <QuickAction icon="game-controller-outline" label={pc('home.manualControl')} primary onPress={() => openWorkspace('drive-camera')} />
              <QuickAction icon="map-outline" label={pc('home.map')} onPress={() => openWorkspace('nav')} />
              <QuickAction icon="clipboard-outline" label={pc('home.startMission')} disabled={demo} onPress={() => router.push('/(tabs)/mission')} />
              <QuickAction icon="hardware-chip-outline" label={pc('home.manageDevice')} onPress={() => router.push('/(tabs)/device' as any)} />
            </View>

            <View style={[styles.dashboardColumns, wide && styles.dashboardColumnsLandscape]}>
              <View style={[styles.column, wide && styles.missionColumn]}>
                <SectionHeader title={pc('home.currentMission')} />
                <ProductCard style={styles.missionCard}>
                  {activeMission ? (
                    <>
                      <View style={styles.missionTop}>
                        <View style={styles.missionIcon}><Ionicons name="navigate" size={18} color={theme.colors.accentPrimary} /></View>
                        <View style={styles.missionCopy}>
                          <Text style={styles.missionName} numberOfLines={1}>{mission?.route_id || mission?.mission_id}</Text>
                          <Text style={styles.missionState}>{missionStateText(mission?.state ?? 0, language)}</Text>
                        </View>
                        <Text style={styles.progressValue}>{Math.round((mission?.progress ?? 0) * 100)}%</Text>
                      </View>
                      <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.max(0, Math.min(100, (mission?.progress ?? 0) * 100))}%` }]} /></View>
                      <View style={styles.missionActions}>
                        <ProductButton
                          label={mission?.state === MISSION_STATE.PAUSED ? (language === 'zh' ? '继续' : 'Resume') : (language === 'zh' ? '暂停' : 'Pause')}
                          icon={mission?.state === MISSION_STATE.PAUSED ? 'play' : 'pause'}
                          compact
                          loading={missionBusy}
                          variant="secondary"
                          onPress={() => void controlMission(mission?.state === MISSION_STATE.PAUSED ? 'resume' : 'pause')}
                        />
                        <ProductButton label={language === 'zh' ? '停止' : 'Stop'} icon="stop" compact variant="danger" disabled={missionBusy} onPress={confirmMissionCancel} />
                        <ProductButton label={pc('home.manageMission')} icon="arrow-forward" compact variant="ghost" onPress={() => router.push('/(tabs)/mission')} />
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={styles.missionTop}>
                        <View style={[styles.missionIcon, styles.noMissionIcon]}><Ionicons name="clipboard-outline" size={19} color={theme.colors.textMuted} /></View>
                        <View style={styles.missionCopy}>
                          <Text style={styles.noMissionTitle}>{pc('home.noMission')}</Text>
                          <Text style={styles.noMissionText}>{pc('home.noMissionHint')}</Text>
                        </View>
                      </View>
                      <View style={styles.noMissionAction}>
                        <ProductButton label={pc('home.startMission')} icon="play" compact disabled={demo} onPress={() => router.push('/(tabs)/mission')} />
                      </View>
                    </>
                  )}
                </ProductCard>
              </View>

              <View style={styles.column}>
                <SectionHeader title={pc('home.liveViews')} />
                <View style={styles.workspaceRow}>
                  <WorkspaceTile icon="map-outline" title={pc('home.map')} subtitle={pc('home.mapHint')} onPress={() => openWorkspace('nav')} />
                  <WorkspaceTile icon="videocam-outline" title={pc('home.video')} subtitle={pc('home.videoHint')} onPress={() => openWorkspace('camera-only')} />
                </View>
              </View>
            </View>

          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function WorkspaceTile({ icon, title, subtitle, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string; onPress: () => void }) {
  const { theme, styles } = useThemeStyles(createStyles);
  return (
    <TouchableOpacity accessibilityRole="button" style={styles.workspaceTile} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.workspaceTop}>
        <View style={styles.workspaceIcon}><Ionicons name={icon} size={23} color={theme.colors.accentPrimary} /></View>
        <Ionicons name="arrow-forward-outline" size={17} color={theme.colors.textMuted} />
      </View>
      <View style={styles.workspaceCopy}>
        <Text style={styles.workspaceTitle}>{title}</Text>
        <Text style={styles.workspaceSubtitle}>{subtitle}</Text>
      </View>
    </TouchableOpacity>
  );
}

function QuickAction({ icon, label, onPress, disabled = false, primary = false }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  const { theme, styles } = useThemeStyles(createStyles);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={[styles.quickAction, primary && styles.quickPrimary, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.72}
    >
      <View style={[styles.quickIcon, primary && styles.quickPrimaryIcon]}>
        <Ionicons name={icon} size={18} color={primary ? theme.colors.onAccent : theme.colors.textPrimary} />
      </View>
      <Text style={[styles.quickLabel, primary && styles.quickPrimaryLabel]} numberOfLines={2}>{label}</Text>
    </TouchableOpacity>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bgBase },
  content: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing['3xl'], width: '100%', maxWidth: theme.sizes.contentMax, alignSelf: 'center' },
  contentLandscape: { paddingHorizontal: theme.spacing['2xl'], maxWidth: 1120 },
  offlineCard: { marginTop: theme.spacing['2xl'], padding: theme.spacing.xl, gap: theme.spacing.xl },
  offlineCardWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  offlineIntro: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.lg, flexShrink: 1 },
  offlineIcon: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.lg, backgroundColor: theme.colors.accentPrimaryMuted },
  offlineCopy: { minWidth: 0, flexShrink: 1 },
  offlineAction: { alignSelf: 'flex-start' },
  offlineTitle: { ...theme.typography.headingLg, color: theme.colors.textPrimary },
  offlineText: { ...theme.typography.bodySm, color: theme.colors.textSecondary, marginTop: 4, maxWidth: 430 },
  robotCard: { padding: theme.spacing.lg, gap: theme.spacing.lg },
  robotTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  robotGlyph: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.lg, backgroundColor: theme.colors.accentPrimaryMuted },
  robotIdentity: { flex: 1, minWidth: 0 },
  robotName: { ...theme.typography.headingLg, color: theme.colors.textPrimary },
  robotMeta: { ...theme.typography.monoSm, color: theme.colors.textMuted, marginTop: 2 },
  metrics: { gap: theme.spacing.sm },
  metricsWide: { flexDirection: 'row' },
  metricPair: { flexDirection: 'row', gap: theme.spacing.sm },
  metricPairWide: { flex: 1, minWidth: 0 },
  metricCell: { flex: 1, minWidth: 0, backgroundColor: theme.colors.bgInset, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.sm, paddingVertical: theme.spacing.xs },
  authorityRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.spacing.sm, paddingTop: theme.spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.borderDefault },
  authorityKey: { flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' },
  authorityLabel: { ...theme.typography.bodySm, color: theme.colors.textMuted },
  authorityValue: { ...theme.typography.bodySm, color: theme.colors.textPrimary, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  noticeWrap: { marginTop: 12 },
  dashboardColumns: { flexDirection: 'column' },
  dashboardColumnsLandscape: { flexDirection: 'row', gap: 18 },
  column: { flex: 1, minWidth: 0 },
  missionColumn: { flex: 1.1 },
  missionCard: { gap: theme.spacing.md },
  missionTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  missionIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: theme.colors.accentPrimaryMuted, alignItems: 'center', justifyContent: 'center' },
  missionCopy: { flex: 1, minWidth: 0 },
  missionName: { fontSize: 15, color: theme.colors.textPrimary, fontWeight: '600' },
  missionState: { ...theme.typography.bodySm, color: theme.colors.accentPrimary, marginTop: 2 },
  progressValue: { ...theme.typography.monoLg, color: theme.colors.accentPrimary },
  progressTrack: { height: 6, backgroundColor: theme.colors.bgSurface, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: theme.colors.accentPrimary, borderRadius: 3 },
  missionActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  noMissionIcon: { backgroundColor: theme.colors.bgInset },
  noMissionAction: { alignSelf: 'flex-start' },
  noMissionTitle: { ...theme.typography.headingSm, color: theme.colors.textPrimary },
  noMissionText: { ...theme.typography.bodySm, color: theme.colors.textMuted, marginTop: 2 },
  workspaceRow: { flexDirection: 'row', gap: 10 },
  workspaceTile: { flex: 1, minWidth: 0, padding: theme.spacing.md, gap: theme.spacing.lg, borderRadius: theme.radius.lg, backgroundColor: theme.colors.bgElevated, borderWidth: 1, borderColor: theme.colors.borderSubtle },
  workspaceTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.spacing.xs },
  workspaceIcon: { width: 42, height: 42, borderRadius: theme.radius.md, backgroundColor: theme.colors.accentPrimaryMuted, alignItems: 'center', justifyContent: 'center' },
  workspaceCopy: { gap: 3 },
  workspaceTitle: { ...theme.typography.headingSm, color: theme.colors.textPrimary },
  workspaceSubtitle: { ...theme.typography.labelSm, color: theme.colors.textMuted },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  quickRowWide: { flexWrap: 'nowrap' },
  quickAction: { flexBasis: '46%', flexGrow: 1, flexShrink: 1, minHeight: 56, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, padding: theme.spacing.sm, borderRadius: theme.radius.md, backgroundColor: theme.colors.bgElevated, borderWidth: 1, borderColor: theme.colors.borderSubtle },
  quickPrimary: { backgroundColor: theme.colors.accentPrimary, borderColor: theme.colors.accentPrimary },
  quickIcon: { width: 32, height: 32, borderRadius: theme.radius.sm, backgroundColor: theme.colors.bgSurface, alignItems: 'center', justifyContent: 'center' },
  quickPrimaryIcon: { backgroundColor: theme.colors.onAccent + '20' },
  quickLabel: { flex: 1, ...theme.typography.bodySm, color: theme.colors.textPrimary, fontWeight: '700' },
  quickPrimaryLabel: { color: theme.colors.onAccent },
  disabled: { opacity: 0.4 },
});
