import { Ionicons } from '@expo/vector-icons';
import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { AppTheme } from '../constants/theme';
import { useThemeStyles } from '../hooks/useAppTheme';
import { useSettingsStore } from '../stores/useSettingsStore';

export default function NotFoundScreen() {
  const { theme, styles } = useThemeStyles(createStyles);
  const zh = useSettingsStore((state) => state.language) === 'zh';
  const title = zh ? '页面未找到' : 'Page not found';
  const backLabel = zh ? '返回首页' : 'Back to home';

  return (
    <>
      <Stack.Screen options={{ title }} />
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.icon}>
            <Ionicons name="compass-outline" size={28} color={theme.colors.accentPrimary} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Link href="/" asChild>
            <TouchableOpacity accessibilityRole="button" style={styles.link} activeOpacity={0.75}>
              <Ionicons name="arrow-back-outline" size={18} color={theme.colors.onAccent} />
              <Text style={styles.linkText}>{backLabel}</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </View>
    </>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.bgBase,
  },
  card: {
    width: '100%',
    maxWidth: 450,
    alignItems: 'flex-start',
    backgroundColor: theme.colors.bgElevated,
    borderColor: theme.colors.borderSubtle,
    borderWidth: 1,
    borderRadius: theme.radius.xl,
    padding: theme.spacing['2xl'],
    gap: theme.spacing.lg,
  },
  icon: {
    width: 51,
    height: 51,
    borderRadius: theme.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.accentPrimaryMuted,
  },
  title: { ...theme.typography.headingLg, color: theme.colors.textPrimary },
  link: {
    minHeight: theme.sizes.touchTarget,
    paddingHorizontal: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accentPrimary,
  },
  linkText: { ...theme.typography.headingSm, color: theme.colors.onAccent },
});
