import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useRosStore } from '../stores/useRosStore';
import { useSettingsStore } from '../stores/useSettingsStore';

type IconName = keyof typeof Ionicons.glyphMap;
type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

const getToneColors = (theme: AppTheme): Record<Tone, string> => ({
  neutral: theme.colors.textSecondary,
  primary: theme.colors.accentPrimary,
  success: theme.colors.statusConnected,
  warning: theme.colors.statusConnecting,
  danger: theme.colors.statusError,
});

export function StatusPill({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: Tone;
  icon?: IconName;
}) {
  const { theme, styles } = useThemeStyles(createStyles);
  const color = getToneColors(theme)[tone];
  return (
    <View style={[styles.pill, { borderColor: color + '29', backgroundColor: color + '12' }]}>
      {icon ? <Ionicons name={icon} size={13} color={color} /> : <View style={[styles.pillDot, { backgroundColor: color }]} />}
      <Text style={[styles.pillText, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function ProductHeader({
  title,
  subtitle,
  showAlerts = true,
  trailing,
}: {
  title: string;
  subtitle?: string;
  showAlerts?: boolean;
  trailing?: React.ReactNode;
}) {
  const { theme, styles } = useThemeStyles(createStyles);
  const router = useRouter();
  const language = useSettingsStore((s) => s.language);
  const status = useRosStore((s) => s.connection.status);
  const url = useRosStore((s) => s.connection.url);
  const demo = url.startsWith('demo://');
  const connected = status === 'connected';
  const statusLabel = demo
    ? (language === 'zh' ? '演示设备' : 'Demo device')
    : status === 'connected'
      ? (language === 'zh' ? '在线' : 'Online')
      : status === 'connecting'
        ? (language === 'zh' ? '连接中' : 'Connecting')
        : status === 'error'
          ? (language === 'zh' ? '连接异常' : 'Connection issue')
          : (language === 'zh' ? '未连接' : 'Offline');

  return (
    <View style={styles.header}>
      <View style={styles.headerCopy}>
        <Text style={styles.headerTitle}>{title}</Text>
        {subtitle ? <Text style={styles.headerSubtitle} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      <View style={styles.headerActions}>
        <StatusPill
          label={statusLabel}
          tone={connected ? (demo ? 'warning' : 'success') : status === 'error' ? 'danger' : status === 'connecting' ? 'warning' : 'neutral'}
        />
        {showAlerts ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={language === 'zh' ? '查看告警' : 'View alerts'}
            style={styles.iconButton}
            activeOpacity={0.7}
            onPress={() => router.push('/alerts' as any)}
          >
            <Ionicons name="notifications-outline" size={21} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        ) : null}
        {trailing}
      </View>
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { styles } = useThemeStyles(createStyles);
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function ProductCard({
  children,
  style,
  emphasized = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  emphasized?: boolean;
}) {
  const { styles } = useThemeStyles(createStyles);
  return <View style={[styles.card, emphasized && styles.cardEmphasized, style]}>{children}</View>;
}

export function Metric({
  icon,
  label,
  value,
  tone = 'neutral',
}: {
  icon: IconName;
  label: string;
  value: string;
  tone?: Tone;
}) {
  const { theme, styles } = useThemeStyles(createStyles);
  const color = tone === 'neutral' ? theme.colors.textSecondary : getToneColors(theme)[tone];
  return (
    <View style={styles.metric}>
      <View style={[styles.metricIcon, tone !== 'neutral' && { backgroundColor: color + '14' }]}>
        <Ionicons name={icon} size={17} color={color} />
      </View>
      <View style={styles.metricCopy}>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={[styles.metricValue, tone !== 'neutral' && { color }]} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

export function ProductButton({
  label,
  icon,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  compact = false,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
}) {
  const { theme, styles } = useThemeStyles(createStyles);
  const foreground = variant === 'primary'
    ? theme.colors.onAccent
    : variant === 'danger'
      ? theme.colors.statusError
      : variant === 'ghost'
        ? theme.colors.textSecondary
        : theme.colors.textPrimary;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[
        styles.button,
        compact && styles.buttonCompact,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        variant === 'ghost' && styles.buttonGhost,
        (disabled || loading) && styles.buttonDisabled,
      ]}
      activeOpacity={0.76}
      disabled={disabled || loading}
      onPress={onPress}
    >
      {loading ? <ActivityIndicator size="small" color={foreground} /> : icon ? <Ionicons name={icon} size={18} color={foreground} /> : null}
      <Text style={[styles.buttonText, { color: foreground }]} numberOfLines={2}>{label}</Text>
    </TouchableOpacity>
  );
}

export function InlineNotice({
  title,
  message,
  tone = 'neutral',
  actionLabel,
  onAction,
}: {
  title: string;
  message?: string;
  tone?: Tone;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { theme, styles } = useThemeStyles(createStyles);
  const color = getToneColors(theme)[tone];
  const icon: IconName = tone === 'danger' ? 'alert-circle' : tone === 'warning' ? 'warning' : tone === 'success' ? 'checkmark-circle' : 'information-circle';
  return (
    <View style={[styles.notice, { borderColor: color + '2D', backgroundColor: color + '0E' }]}>
      <View style={[styles.noticeIcon, { backgroundColor: color + '17' }]}>
        <Ionicons name={icon} size={19} color={color} />
      </View>
      <View style={styles.noticeCopy}>
        <Text style={styles.noticeTitle}>{title}</Text>
        {message ? <Text style={styles.noticeMessage}>{message}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} style={styles.noticeAction}>
          <Text style={[styles.noticeActionText, { color }]}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { theme, styles } = useThemeStyles(createStyles);
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><Ionicons name={icon} size={26} color={theme.colors.accentPrimary} /></View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      {actionLabel && onAction ? <ProductButton label={actionLabel} icon="arrow-forward" compact onPress={onAction} /> : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  header: {
    minHeight: theme.sizes.appBar,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.md,
    backgroundColor: theme.colors.bgElevated,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  headerCopy: { flex: 1, minWidth: 0 },
  headerTitle: { ...theme.typography.headingLg, letterSpacing: -0.3, color: theme.colors.textPrimary },
  headerSubtitle: { ...theme.typography.bodySm, color: theme.colors.textMuted, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  iconButton: {
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.bgElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
  },
  pill: {
    minHeight: 27,
    maxWidth: 128,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: theme.radius.pill,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 11, fontWeight: '700' },
  sectionHeader: {
    minHeight: 26,
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { ...theme.typography.headingSm, fontWeight: '700', color: theme.colors.textPrimary },
  sectionAction: { ...theme.typography.bodySm, color: theme.colors.accentPrimary, fontWeight: '600' },
  card: {
    backgroundColor: theme.colors.bgElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
  },
  cardEmphasized: { backgroundColor: theme.colors.bgElevated, borderColor: theme.colors.borderFocus + '59' },
  metric: { flex: 1, minWidth: 124, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  metricIcon: { width: 33, height: 33, borderRadius: 9, backgroundColor: theme.colors.bgSurface, alignItems: 'center', justifyContent: 'center' },
  metricCopy: { flex: 1, minWidth: 0 },
  metricLabel: { ...theme.typography.labelSm, color: theme.colors.textMuted, marginBottom: 2 },
  metricValue: { fontSize: 15, color: theme.colors.textPrimary, fontWeight: '700', fontVariant: ['tabular-nums'] },
  button: {
    minHeight: theme.sizes.touchTarget,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: theme.radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
  },
  buttonCompact: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 42, paddingHorizontal: 12 },
  buttonPrimary: { backgroundColor: theme.colors.accentPrimary, borderColor: theme.colors.accentPrimary },
  buttonSecondary: { backgroundColor: theme.colors.bgInset, borderColor: theme.colors.borderDefault },
  buttonDanger: { backgroundColor: theme.colors.statusErrorGlow, borderColor: theme.colors.statusError + '46' },
  buttonGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  buttonDisabled: { opacity: 0.46 },
  buttonText: { fontSize: 14, fontWeight: '700', lineHeight: 18, flexShrink: 1, textAlign: 'center' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
  },
  noticeIcon: { width: 33, height: 33, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  noticeCopy: { flex: 1, minWidth: 0 },
  noticeTitle: { fontSize: 14, color: theme.colors.textPrimary, fontWeight: '600' },
  noticeMessage: { ...theme.typography.bodySm, color: theme.colors.textMuted, marginTop: 2 },
  noticeAction: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 6 },
  noticeActionText: { fontSize: 13, fontWeight: '700' },
  empty: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 42 },
  emptyIcon: { width: 56, height: 56, borderRadius: 17, backgroundColor: theme.colors.accentPrimaryMuted, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { ...theme.typography.headingMd, color: theme.colors.textPrimary, textAlign: 'center' },
  emptyMessage: { ...theme.typography.body, color: theme.colors.textMuted, textAlign: 'center', maxWidth: 360, marginTop: 6, marginBottom: 18 },
});
