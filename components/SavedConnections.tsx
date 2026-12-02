import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRosStore } from '../stores/useRosStore';
import { useTranslation } from '../lib/i18n';
import { ProductCard, SectionHeader } from './ProductUI';

interface Props {
  onSelect: (url: string) => void;
}

export function SavedConnections({ onSelect }: Props) {
  const { theme, styles } = useThemeStyles(createStyles);
  const { t, language } = useTranslation();
  const savedConnections = useRosStore((s) => s.savedConnections);
  const removeSavedConnection = useRosStore((s) => s.removeSavedConnection);

  const sorted = [...savedConnections].sort((a, b) => b.lastUsed - a.lastUsed);

  if (sorted.length === 0) return null;

  return (
    <View>
      <SectionHeader title={t('connect.recent')} />
      <ProductCard style={styles.list}>
        {sorted.map((item, index) => (
          <View key={item.url} style={[styles.item, index > 0 && styles.itemDivider]}>
            <TouchableOpacity accessibilityRole="button" style={styles.selection} onPress={() => onSelect(item.url)}>
              <View style={styles.iconBox}>
                <Ionicons name={item.transport === 'ble' ? 'bluetooth' : 'link-outline'} size={18} color={theme.colors.accentPrimary} />
              </View>
              <View style={styles.itemText}>
                <Text style={styles.name} numberOfLines={1}>{item.name || item.url}</Text>
                {item.name && <Text style={styles.url} numberOfLines={1}>{item.url}</Text>}
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={language === 'zh' ? `移除连接 ${item.name || item.url}` : `Remove connection ${item.name || item.url}`}
              style={styles.remove}
              onPress={() => removeSavedConnection(item.url)}
            >
              <Ionicons name="close-outline" size={20} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>
        ))}
      </ProductCard>
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  list: { padding: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.sm,
  },
  itemDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.borderDefault },
  selection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    minWidth: 0,
    minHeight: 60,
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
  },
  iconBox: { width: 36, height: 36, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accentPrimaryMuted },
  itemText: { flex: 1, minWidth: 0 },
  name: { ...theme.typography.headingSm, color: theme.colors.textPrimary },
  url: { ...theme.typography.monoXs, color: theme.colors.textMuted, marginTop: 2 },
  remove: {
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
