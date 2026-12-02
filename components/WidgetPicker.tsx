import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
// components/WidgetPicker.tsx
import React from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WIDGET_REGISTRY, WIDGET_CATEGORIES } from '../widgets/registry';
import { useOrientation } from '../hooks/useOrientation';

interface Props {
  visible: boolean;
  onSelect: (widgetType: string) => void;
  onClose: () => void;
}

export function WidgetPicker({ visible, onSelect, onClose }: Props) {
  const { theme, styles } = useThemeStyles(createStyles);
  const widgets = Object.values(WIDGET_REGISTRY);
  const { isLandscape } = useOrientation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, isLandscape && styles.overlayLandscape]}>
        <View style={[styles.container, isLandscape && styles.containerLandscape]}>
          <View style={styles.header}>
            <View style={styles.titleGroup}>
              <View style={styles.headingIcon}>
                <Ionicons name="apps-outline" size={19} color={theme.colors.accentPrimary} />
              </View>
              <Text accessibilityRole="header" style={styles.title}>Add widget</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} contentContainerStyle={[styles.contentBody, isLandscape && styles.contentLandscape]}>
            {WIDGET_CATEGORIES.map((category) => {
              const categoryWidgets = widgets.filter((w) => w.category === category);
              if (categoryWidgets.length === 0) return null;
              return (
                <View key={category} style={[styles.categorySection, isLandscape && styles.categorySectionLandscape]}>
                  <Text accessibilityRole="header" style={styles.categoryLabel}>{category}</Text>
                  <View style={styles.widgetList}>
                    {categoryWidgets.map((widget) => (
                      <TouchableOpacity
                        key={widget.type}
                        accessibilityRole="button"
                        style={styles.widgetItem}
                        onPress={() => onSelect(widget.type)}
                      >
                        <View style={styles.widgetIcon}>
                          <Ionicons name={widget.icon as any} size={18} color={theme.colors.accentPrimary} />
                        </View>
                        <Text style={styles.widgetName}>{widget.name}</Text>
                        <Ionicons name="chevron-forward" size={14} color={theme.colors.textMuted} />
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#071422A6',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  overlayLandscape: {
    padding: 12,
  },
  container: {
    backgroundColor: theme.colors.bgElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    borderRadius: theme.radius.xl,
    width: '100%',
    maxWidth: 470,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  containerLandscape: {
    maxWidth: 704,
    maxHeight: '95%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  titleGroup: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11 },
  headingIcon: { width: 36, height: 36, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accentPrimaryMuted },
  closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.md, backgroundColor: theme.colors.bgInset },
  title: {
    ...theme.typography.headingMd,
    color: theme.colors.textPrimary,
  },
  content: {
    flexShrink: 1,
  },
  contentBody: { paddingHorizontal: 12, paddingTop: 16, paddingBottom: 4 },
  contentLandscape: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  categorySection: {
    marginBottom: 16,
    paddingHorizontal: 6,
  },
  categorySectionLandscape: {
    width: '50%',
  },
  categoryLabel: {
    ...theme.typography.labelSm,
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  widgetList: {
    gap: 6,
  },
  widgetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 10,
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.bgInset,
  },
  widgetIcon: { width: 32, height: 32, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accentPrimaryMuted },
  widgetName: {
    ...theme.typography.bodySm,
    fontWeight: '600',
    flex: 1,
    color: theme.colors.textPrimary,
  },
});
