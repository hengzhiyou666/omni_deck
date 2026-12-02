import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import React, { useState } from 'react';
import { View, TouchableOpacity, Text, Modal, ScrollView, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useLayoutStore } from '../stores/useLayoutStore';
import { WidgetPicker } from './WidgetPicker';
import { WidgetSettings } from './WidgetSettings';
import { ConfirmDialog } from './ConfirmDialog';
import { getWidget } from '../widgets/registry';
import * as Haptics from '../lib/haptics';

const MIN_PANE_SIZE = 150;

interface Props {
  nodeId: string;
  widgetType?: string;
  config?: Record<string, any>;
  onConfigChange?: (config: Record<string, any>) => void;
  // Parent split context for resize/swap
  parentSplitId?: string;
  parentDirection?: 'horizontal' | 'vertical';
  paneWidth: number;
  paneHeight: number;
}

export function LayoutEditor({
  nodeId, widgetType, config, onConfigChange,
  parentSplitId, parentDirection, paneWidth, paneHeight,
}: Props) {
  const { theme, styles } = useThemeStyles(createStyles);
  const [menuVisible, setMenuVisible] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<'split-h' | 'split-v' | 'swap' | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const widgetDef = widgetType ? getWidget(widgetType) : undefined;
  const splitPane = useLayoutStore((s) => s.splitPane);
  const removePane = useLayoutStore((s) => s.removePane);
  const swapWidget = useLayoutStore((s) => s.swapWidget);

  // Check if splitting would create panes below minimum size
  const canSplitH = paneHeight / 2 >= MIN_PANE_SIZE; // horizontal split divides height
  const canSplitV = paneWidth / 2 >= MIN_PANE_SIZE; // vertical split divides width

  const hasConfig = widgetDef?.configSchema && widgetDef.configSchema.length > 0;

  const handleSplit = (direction: 'horizontal' | 'vertical') => {
    setMenuVisible(false);
    setPendingAction(direction === 'vertical' ? 'split-h' : 'split-v');
    setPickerVisible(true);
  };

  const handleSwapWidget = () => {
    setMenuVisible(false);
    setPendingAction('swap');
    setPickerVisible(true);
  };

  const handleWidgetSelect = (selectedType: string) => {
    if (pendingAction === 'split-h') {
      splitPane(nodeId, 'vertical', selectedType);
    } else if (pendingAction === 'split-v') {
      splitPane(nodeId, 'horizontal', selectedType);
    } else if (pendingAction === 'swap') {
      swapWidget(nodeId, selectedType);
    }
    setPickerVisible(false);
    setPendingAction(null);
  };

  return (
    <>
      {/* Edit mode: tap-anywhere overlay */}
      <Animated.View
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(150)}
        style={styles.overlay}
      >
        <TouchableOpacity
          style={styles.overlayTouchable}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${widgetDef?.name || 'widget'}`}
          onPress={() => { Haptics.selectionAsync(); setMenuVisible(true); }}
        >
          <View style={styles.overlayContent}>
            <View style={styles.overlayIcon}>
              <Ionicons name="pencil-outline" size={17} color={theme.colors.accentPrimary} />
            </View>
            <Text style={styles.overlayName} numberOfLines={1}>{widgetDef?.name || 'Widget'}</Text>
            <Text style={styles.overlayHint}>Tap to edit</Text>
          </View>
        </TouchableOpacity>
      </Animated.View>

      {/* Action menu */}
      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setMenuVisible(false)}
        >
          <View style={styles.menuContainer}>
            <View style={styles.menuHeader}>
              <Text accessibilityRole="header" style={styles.menuTitle}>{widgetDef?.name || 'Widget'}</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={() => setMenuVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Split options use the visible screen axes in every orientation. */}
            <ScrollView style={styles.menuItems}>
              {canSplitH ? (
                <TouchableOpacity style={styles.menuItem} onPress={() => handleSplit('vertical')}>
                  <Ionicons name="remove" size={18} color={theme.colors.textPrimary} />
                  <Text style={styles.menuText}>Split Horizontal</Text>
                </TouchableOpacity>
              ) : (
                <View style={[styles.menuItem, styles.menuItemDisabled]}>
                  <Ionicons name="remove" size={18} color={theme.colors.textMuted} />
                  <Text style={styles.menuTextDisabled}>Split Horizontal</Text>
                  <Text style={styles.menuHint}>too small</Text>
                </View>
              )}

              {canSplitV ? (
                <TouchableOpacity style={styles.menuItem} onPress={() => handleSplit('horizontal')}>
                  <View style={styles.iconRotated}>
                    <Ionicons name="remove" size={18} color={theme.colors.textPrimary} />
                  </View>
                  <Text style={styles.menuText}>Split Vertical</Text>
                </TouchableOpacity>
              ) : (
                <View style={[styles.menuItem, styles.menuItemDisabled]}>
                  <View style={styles.iconRotated}>
                    <Ionicons name="remove" size={18} color={theme.colors.textMuted} />
                  </View>
                  <Text style={styles.menuTextDisabled}>Split Vertical</Text>
                  <Text style={styles.menuHint}>too small</Text>
                </View>
              )}

              <TouchableOpacity style={styles.menuItem} onPress={handleSwapWidget}>
                <Ionicons name="apps-outline" size={18} color={theme.colors.textPrimary} />
                <Text style={styles.menuText}>Change Widget</Text>
              </TouchableOpacity>

              {hasConfig && (
                <TouchableOpacity style={styles.menuItem} onPress={() => { setMenuVisible(false); setSettingsVisible(true); }}>
                  <Ionicons name="settings-outline" size={18} color={theme.colors.textPrimary} />
                  <Text style={styles.menuText}>Configure</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity style={[styles.menuItem, styles.menuItemLast]} onPress={() => { setMenuVisible(false); setConfirmRemove(true); }}>
                <Ionicons name="trash-outline" size={18} color={theme.colors.statusError} />
                <Text style={[styles.menuText, { color: theme.colors.statusError }]}>Remove</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      <WidgetPicker
        visible={pickerVisible}
        onSelect={handleWidgetSelect}
        onClose={() => { setPickerVisible(false); setPendingAction(null); }}
      />
      <ConfirmDialog
        visible={confirmRemove}
        title="Remove Widget"
        message="Remove this widget from the layout?"
        confirmLabel="REMOVE"
        onConfirm={() => { removePane(nodeId); setConfirmRemove(false); }}
        onCancel={() => setConfirmRemove(false)}
      />
      {widgetDef?.configSchema && (
        <WidgetSettings
          visible={settingsVisible}
          widgetName={widgetDef.name}
          configSchema={widgetDef.configSchema}
          config={config || {}}
          onConfigChange={(newConfig) => { onConfigChange?.(newConfig); }}
          onClose={() => setSettingsVisible(false)}
        />
      )}
    </>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.bgBase + 'DC',
    borderColor: theme.colors.accentPrimary + '66',
    borderWidth: 1,
    zIndex: 20,
  },
  overlayTouchable: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  iconRotated: {
    transform: [{ rotate: '90deg' }],
  },
  overlayContent: {
    alignItems: 'center',
    gap: 6,
    maxWidth: '95%',
    paddingHorizontal: 9,
  },
  overlayIcon: { width: 32, height: 32, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accentPrimaryMuted },
  overlayName: {
    ...theme.typography.headingSm,
    color: theme.colors.textPrimary,
  },
  overlayHint: {
    ...theme.typography.labelSm,
    color: theme.colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: '#071422A6',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  menuContainer: {
    backgroundColor: theme.colors.bgElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    borderRadius: theme.radius.xl,
    width: '100%',
    maxWidth: 340,
    maxHeight: '95%',
    overflow: 'hidden',
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  menuTitle: {
    ...theme.typography.headingMd,
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  closeButton: { width: 44, height: 44, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bgInset },
  menuItems: { flexShrink: 1 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuItemDisabled: {
    backgroundColor: theme.colors.bgInset,
  },
  menuText: {
    ...theme.typography.bodySm,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  menuTextDisabled: {
    ...theme.typography.bodySm,
    color: theme.colors.textMuted,
    flex: 1,
  },
  menuHint: {
    ...theme.typography.labelSm,
    color: theme.colors.textMuted,
  },
});
