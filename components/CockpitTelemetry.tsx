import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { OMNI_BASE_FRAME, OMNI_MAP_FRAME, OMNI_ODOM_FRAME } from '../lib/frames';
import { useRosStore } from '../stores/useRosStore';
import { useMissionStore } from '../stores/useMissionStore';
import { useControlAuthorityStore } from '../stores/useControlAuthorityStore';
import { useAutonomyRuntimeStore } from '../stores/useAutonomyRuntimeStore';

const SLAM_NAMES = [
  ['未启动定位', 'Inactive'], ['建图启动中', 'Starting mapping'],
  ['建图中', 'Mapping'], ['保存地图中', 'Saving map'],
  ['地图已保存', 'Map saved'], ['定位启动中', 'Starting localization'],
  ['重定位中', 'Relocalizing'], ['定位正常', 'Localized'],
  ['定位退化', 'Degraded'], ['定位丢失', 'Localization lost'],
  ['停止中', 'Stopping'], ['建图／定位错误', 'SLAM error'],
];
type BodyPosition = { x: number; y: number; z: number; frame: string; received: number };
type ResourceStatus = { cpu: number | null; memory: number | null; received: number };

function asPercent(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
    ? Math.round(value) : null;
}

export function CockpitTelemetry({ zh }: { zh: boolean }) {
  const { theme, styles } = useThemeStyles(createStyles);
  const transport = useRosStore((s) => s.transport);
  const connection = useRosStore((s) => s.connection.status);
  const ble = useRosStore((s) => s.transportType === 'ble');
  const battery = useMissionStore((s) => s.robotStrip?.battery_percentage);
  const robotStale = useMissionStore((s) => s.robotStateStale);
  const authority = useControlAuthorityStore((s) => s.status);
  const runtimeError = useAutonomyRuntimeStore((s) => s.lastError);
  const runtime = useAutonomyRuntimeStore((s) => s.status);
  const [slam, setSlam] = useState<{ state: number; reason: string; received: number } | null>(null);
  const [global, setGlobal] = useState<BodyPosition | null>(null);
  const [local, setLocal] = useState<BodyPosition | null>(null);
  const [now, setNow] = useState(Date.now());
  const [bleBattery, setBleBattery] = useState<{ value: number; received: number } | null>(null);
  const [resources, setResources] = useState<ResourceStatus | null>(null);
  const [slamError, setSlamError] = useState('');
  useEffect(() => {
    setSlam(null); setGlobal(null); setLocal(null); setSlamError(''); setBleBattery(null); setResources(null);
    let active = true;
    if (!transport || connection !== 'connected') return;
    const subscribePose = (topic: string, frame: string, update: (p: BodyPosition) => void) =>
      transport.subscribe(topic, 'nav_msgs/msg/Odometry', (message: any) => {
        if (!active) return;
        const p = message?.pose?.pose?.position;
        if (message?.header?.frame_id !== frame || message?.child_frame_id !== OMNI_BASE_FRAME ||
          !p || ![p.x, p.y, p.z].every(Number.isFinite)) return;
        if (frame === OMNI_MAP_FRAME && useAutonomyRuntimeStore.getState().status?.mode === 1) return;
        update({ ...p, frame, received: Date.now() });
      });
    const subscriptions = [
      transport.subscribe('/omni/robot/resources', 'std_msgs/msg/String', (message) => {
        if (!active || typeof message?.data !== 'string') return;
        try {
          const value = JSON.parse(message.data);
          if (!value || typeof value !== 'object') return;
          setResources({ cpu: asPercent(value.cpu_percent), memory: asPercent(value.memory_used_percent), received: Date.now() });
        } catch {}
      }),
      transport.subscribe('/omni/slam/mapping_body_path', 'nav_msgs/msg/Path', (message: any) => {
        if (!active || useAutonomyRuntimeStore.getState().status?.mode !== 1 || message?.header?.frame_id !== OMNI_MAP_FRAME) return;
        const poses = message.poses;
        const p = Array.isArray(poses) ? poses[poses.length - 1]?.pose?.position : null;
        if (p && [p.x, p.y, p.z].every(Number.isFinite)) setGlobal({ ...p, frame: OMNI_MAP_FRAME, received: Date.now() });
      }),
      subscribePose('/omni/tf_manager/body_odom_global', OMNI_MAP_FRAME, setGlobal),
      subscribePose('/omni/tf_manager/body_odom', OMNI_ODOM_FRAME, setLocal),
      transport.subscribe('/omni/slam/status', 'omni_tf_manager/msg/SlamStatus', (message: any) => {
        if (!active || !Number.isInteger(message?.state)) return;
        if (message.state === 2 && message.initialized === false)
          setSlamError(zh ? '建图数据未更新，请检查雷达、IMU 和定位输出' : 'Mapping data is stale; check LiDAR, IMU and odometry');
        else if ([8, 9, 11].includes(message.state))
          setSlamError(message.reason_text || (zh ? '建图／定位异常' : 'SLAM error'));
        else setSlamError('');
        setSlam({ state: message.state, reason: message.reason_text || '', received: Date.now() });
      }),
    ];
    if (ble) {
      subscriptions.push(transport.subscribe('/battery_state', 'sensor_msgs/msg/BatteryState', (msg) => {
        if (active && Number.isFinite(msg?.percentage) && msg.percentage >= 0 && msg.percentage <= 1)
          setBleBattery({ value: msg.percentage * 100, received: Date.now() });
      }));
    }
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => { active = false; subscriptions.forEach((s) => s.unsubscribe()); clearInterval(timer); };
  }, [transport, connection, ble]);

  const connected = connection === 'connected';
  const slamFresh = connected && slam && now - slam.received < 3500;
  // Local coordinates are explicitly identified; never substitute odom for map silently.
  const position = connected && global && now - global.received < 1500 ? global
    : connected && local && now - local.received < 1500 ? local : null;
  const stateText = slamFresh ? (SLAM_NAMES[slam.state]?.[zh ? 0 : 1] || (zh ? '状态未知' : 'Unknown'))
    : (zh ? '定位状态未更新' : 'SLAM status stale');
  const authorityText: Record<string, string> = zh ? {
    acquired: '手动控制', override_acquired: '人工覆盖', available: '可接管',
    override_available: '自动控制', stale: '控制权已过期', detecting: '检测中',
    owned_by_other: '其他终端控制', acquiring: '接管中', releasing: '释放中',
    cooldown: '等待释放', error: '控制权异常', disconnected: '未连接', unsupported: '不支持控制权',
  } : {};
  const faults = [...new Set([runtimeError, slamError].filter(Boolean))];
  const error = faults[0];
  const hint = runtime && [1, 3, 4].includes(runtime.phase) ? runtime.reason_text : '';
  const positioningAlert = !slamFresh || [8, 9, 11].includes(slam?.state ?? 0);
  const batteryText = connected && ble && bleBattery && now - bleBattery.received < 15000 ? `${Math.round(bleBattery.value)}%`
    : connected && !robotStale && Number.isFinite(battery) && battery! >= 0 && battery! <= 100
    ? `${Math.round(battery!)}%` : '—';
  const freshResources = connected && resources && now - resources.received < 4000 ? resources : null;
  const cpuText = freshResources?.cpu == null ? '—' : `${freshResources.cpu}%`;
  const memoryText = freshResources?.memory == null ? '—' : `${freshResources.memory}%`;
  return (
    <View style={styles.panel} pointerEvents="box-none">
      <View style={styles.summary} pointerEvents="none">
        <View style={[styles.dot, { backgroundColor: positioningAlert ? theme.colors.statusConnecting : theme.colors.accentPrimary }]} />
        <Text style={[styles.text, positioningAlert && styles.error]} numberOfLines={1}>{stateText}</Text>
        <View style={styles.divider} />
        <Text style={styles.text} numberOfLines={1}>{zh ? '电量' : 'Battery'} {batteryText}</Text>
        <View style={styles.divider} />
        <Text style={styles.text} numberOfLines={1}>{authorityText[authority] || authority}</Text>
      </View>
      <View style={styles.summary} pointerEvents="none">
        <Text style={[styles.position, styles.coordinates]} numberOfLines={1}>
          {position ? `X ${position.x.toFixed(2)}  Y ${position.y.toFixed(2)}  Z ${position.z.toFixed(2)} m (${position.frame})`
            : (zh ? 'X —  Y —  Z —（位姿未更新）' : 'X —  Y —  Z — (pose stale)')}
        </Text>
        <View style={styles.divider} />
        <Text style={styles.resources} numberOfLines={1}>
          CPU {cpuText} · {zh ? '内存' : 'RAM'} {memoryText}
        </Text>
      </View>
      {error ? (
        <Pressable accessibilityRole="button" accessibilityLabel={zh ? '查看异常详情' : 'View fault details'}
          onPress={() => Alert.alert(zh ? '机器人状态详情' : 'Robot status details', faults.join('\n\n'))}
          style={styles.fault}>
          <Text style={[styles.text, styles.error]} numberOfLines={1}>{error}</Text>
          <Text style={[styles.text, styles.error]}>{zh ? '详情 ›' : 'Details ›'}</Text>
        </Pressable>
      ) : hint ? <Text style={styles.position} numberOfLines={1}>{hint}</Text> : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  panel: { minWidth: 0, flexShrink: 1, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 11, backgroundColor: theme.colors.bgElevated + 'F5', borderWidth: 1, borderColor: theme.colors.borderDefault, gap: 4 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  divider: { width: 1, height: 10, backgroundColor: theme.colors.borderDefault },
  text: { flexShrink: 1, color: theme.colors.textPrimary, fontSize: 11, fontWeight: '600' },
  position: { color: theme.colors.textSecondary, fontSize: 10, fontVariant: ['tabular-nums'] },
  coordinates: { flexShrink: 1 },
  resources: { flexShrink: 0, color: theme.colors.textSecondary, fontSize: 10, fontWeight: '600', fontVariant: ['tabular-nums'] },
  fault: { maxWidth: 410, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 9, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 4, backgroundColor: theme.colors.statusErrorGlow },
  error: { color: theme.colors.statusError },
});
