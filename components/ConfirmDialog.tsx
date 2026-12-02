import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import React from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSettingsStore } from '../stores/useSettingsStore';

interface Props {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmColor?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ visible, title, message, confirmLabel = 'DELETE', confirmColor, onConfirm, onCancel }: Props) {
  const { theme, styles } = useThemeStyles(createStyles);
  const language = useSettingsStore((s) => s.language);
  const actionColor = confirmColor ?? theme.colors.statusError;
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={[styles.icon, { backgroundColor: actionColor + '18' }]}>
            <Ionicons name="alert-outline" size={24} color={actionColor} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.buttons}>
            <TouchableOpacity accessibilityRole="button" style={styles.cancelButton} onPress={onCancel}>
              <Text style={styles.cancelText}>{language === 'zh' ? '取消' : 'Cancel'}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={[styles.confirmButton, { backgroundColor: actionColor }]} onPress={onConfirm}>
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#05101E99',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    backgroundColor: theme.colors.bgElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    borderRadius: theme.radius.xl,
    width: '100%',
    maxWidth: 436,
    padding: 23,
    alignItems: 'flex-start',
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    ...theme.typography.headingMd,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 8,
  },
  message: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    marginBottom: 22,
  },
  buttons: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    backgroundColor: theme.colors.bgInset,
    borderRadius: theme.radius.md,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },
  confirmButton: {
    flex: 1,
    borderRadius: theme.radius.md,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.onAccent,
  },
});
