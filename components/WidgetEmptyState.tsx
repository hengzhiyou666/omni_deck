import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SetupGuide } from "./SetupGuide";
import { useSettingsStore } from "../stores/useSettingsStore";

interface Props {
  widgetType: string;
  topicName: string;
  hint?: string;
}

const WIDGET_HELP: Record<string, {
  icon: keyof typeof Ionicons.glyphMap;
  message: [string, string];
  hint?: [string, string];
}> = {
  camera: {
    icon: "videocam-outline",
    message: ["暂无图像", "No image"],
    hint: ["检查 web_video_server 是否运行。", "Check whether web_video_server is running."],
  },
  map: {
    icon: "map-outline",
    message: ["暂无栅格地图", "No occupancy grid"],
    hint: ["检查 SLAM 节点是否运行。", "Check whether the SLAM node is running."],
  },
  laserscan: {
    icon: "radio-outline",
    message: ["暂无扫描数据", "No scan data"],
    hint: ["检查雷达节点是否运行。", "Check whether the lidar node is running."],
  },
  imu: {
    icon: "compass-outline",
    message: ["暂无 IMU 数据", "No IMU data"],
    hint: ["检查 IMU 驱动。", "Check your IMU driver."],
  },
  diagnostics: {
    icon: "pulse-outline",
    message: ["暂无诊断信息", "No diagnostics"],
    hint: ["检查 diagnostic_aggregator 是否运行。", "Check whether diagnostic_aggregator is running."],
  },
  rosout: {
    icon: "terminal-outline",
    message: ["暂无日志消息", "No log messages"],
  },
  "tf-tree": {
    icon: "git-branch-outline",
    message: ["尚未收到坐标变换", "No transforms received"],
  },
  "topic-viewer": {
    icon: "code-slash-outline",
    message: ["暂无消息", "No messages"],
  },
  battery: {
    icon: "battery-half-outline",
    message: ["暂无电池数据", "No battery data"],
    hint: ["检查电池驱动是否发布 sensor_msgs/BatteryState。", "Check whether the battery driver publishes sensor_msgs/BatteryState."],
  },
  pointcloud3d: {
    icon: "cube-outline",
    message: ["暂无配准点云", "No registered point cloud"],
    hint: ["开始 3D 建图后可查看实时预览。", "Start 3D mapping to see the live preview."],
  },
};

export function WidgetEmptyState({
  widgetType,
  topicName,
  hint: hintOverride,
}: Props) {
  const { theme, styles } = useThemeStyles(createStyles);
  const [showGuide, setShowGuide] = useState(false);
  const language = useSettingsStore((s) => s.language);
  const index = language === 'zh' ? 0 : 1;
  const help = WIDGET_HELP[widgetType] ?? {
    icon: "help-circle-outline" as const,
    message: ["暂无数据", "No data"],
    hint: undefined,
  };
  const detail = hintOverride ?? help.hint?.[index];

  return (
    <View style={styles.container}>
      <View style={styles.iconTile}>
        <Ionicons name={help.icon} size={23} color={theme.colors.accentPrimary} />
      </View>
      <Text style={styles.message}>{help.message[index]}</Text>
      {topicName && widgetType !== 'tf-tree' ? (
        <Text style={styles.topic} numberOfLines={1} ellipsizeMode="middle">{topicName}</Text>
      ) : null}
      {detail ? <Text style={styles.hint} numberOfLines={2}>{detail}</Text> : null}
      <TouchableOpacity
        style={styles.guideButton}
        onPress={() => setShowGuide(true)}
        accessibilityRole="button"
      >
        <Ionicons name="help-circle-outline" size={16} color={theme.colors.accentPrimary} />
        <Text style={styles.guideText}>{language === 'zh' ? '查看连接帮助' : 'Connection help'}</Text>
      </TouchableOpacity>
      <SetupGuide visible={showGuide} onClose={() => setShowGuide(false)} />
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 4,
    backgroundColor: theme.colors.bgInset,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.accentPrimaryMuted,
    marginBottom: 2,
  },
  message: { ...theme.typography.headingSm, color: theme.colors.textPrimary, textAlign: 'center' },
  topic: { ...theme.typography.monoXs, color: theme.colors.textSecondary, textAlign: 'center', maxWidth: '100%' },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.textMuted,
    textAlign: "center",
  },
  guideButton: {
    marginTop: 5,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.bgElevated,
  },
  guideText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.accentPrimary,
  },
});
