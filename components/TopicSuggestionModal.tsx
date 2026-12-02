import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
import React from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, StyleSheet } from 'react-native';
import type { TopicSuggestion } from '../lib/topic-detection';
import { PRESET_TEMPLATES } from '../constants/presets';
import { Ionicons } from '@expo/vector-icons';
import { useSettingsStore } from '../stores/useSettingsStore';

interface Props {
  visible: boolean;
  suggestion: TopicSuggestion | null;
  onAccept: () => void;
  onDismiss: () => void;
}

function shortType(fullType: string): string {
  const parts = fullType.split('/');
  return parts[parts.length - 1];
}

export function TopicSuggestionModal({ visible, suggestion, onAccept, onDismiss }: Props) {
  const { theme, styles } = useThemeStyles(createStyles);
  const language = useSettingsStore((s) => s.language);
  if (!suggestion) return null;

  const presetName = PRESET_TEMPLATES.find((p) => p.id === suggestion.presetId)?.name ?? suggestion.presetId;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.overlay}>
        <View style={styles.container} accessibilityViewIsModal>
          <View style={styles.modalHeading}>
            <View style={styles.headingIcon}>
              <Ionicons name="grid-outline" size={22} color={theme.colors.accentPrimary} />
            </View>
            <View style={styles.headingCopy}>
              <Text style={styles.title}>{language === 'zh' ? '发现机器人能力' : 'Robot capabilities found'}</Text>
              <Text style={styles.headingHint}>{language === 'zh' ? '根据实时话题推荐工作区' : 'Workspace suggested from live topics'}</Text>
            </View>
          </View>

          <View style={styles.suggestion}>
            <Text style={styles.suggestLabel}>{language === 'zh' ? '推荐工作区' : 'Suggested workspace'}</Text>
            <Text style={styles.suggestName}>{presetName}</Text>
          </View>

          <ScrollView style={styles.topicList}>
            {suggestion.detectedTopics.map((topic) => (
              <View key={topic.name} style={styles.topicRow}>
                <Text style={styles.topicName} numberOfLines={1} ellipsizeMode="middle">{topic.name}</Text>
                <Text style={styles.topicType} numberOfLines={1}>{shortType(topic.type)}</Text>
              </View>
            ))}
          </ScrollView>

          <View style={styles.buttonRow}>
            <TouchableOpacity accessibilityRole="button" style={[styles.button, styles.dismissButton]} onPress={onDismiss}>
              <Text style={styles.dismissText}>{language === 'zh' ? '暂不使用' : 'Not now'}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={[styles.button, styles.acceptButton]} onPress={onAccept}>
              <Text style={styles.acceptText}>{language === 'zh' ? '应用推荐' : 'Apply'}</Text>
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
    backgroundColor: '#08162180',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  container: {
    backgroundColor: theme.colors.bgElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    borderRadius: theme.radius.xl,
    padding: 16,
    gap: 12,
    width: '100%',
    maxWidth: 480,
    maxHeight: '100%',
  },
  modalHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headingIcon: { width: 44, height: 44, borderRadius: theme.radius.md, backgroundColor: theme.colors.accentPrimaryMuted, alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1, minWidth: 0 },
  headingHint: { ...theme.typography.bodySm, color: theme.colors.textSecondary, marginTop: 2 },
  title: {
    ...theme.typography.headingMd,
    color: theme.colors.textPrimary,
  },
  topicList: {
    maxHeight: 148,
    flexShrink: 1,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  topicRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  topicName: {
    fontFamily: 'SpaceMono',
    fontSize: 12,
    color: theme.colors.textValue,
    flex: 1,
    marginRight: 12,
  },
  topicType: {
    fontFamily: 'SpaceMono',
    fontSize: 11,
    color: theme.colors.textSecondary,
    maxWidth: '43%',
  },
  suggestion: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.accentPrimary,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accentPrimaryMuted,
  },
  suggestLabel: {
    ...theme.typography.labelSm,
    color: theme.colors.textSecondary,
  },
  suggestName: {
    ...theme.typography.headingSm,
    color: theme.colors.textPrimary,
    marginTop: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    alignItems: 'center',
  },
  dismissButton: {
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    backgroundColor: theme.colors.bgSurface,
  },
  dismissText: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.colors.textSecondary,
  },
  acceptButton: {
    backgroundColor: theme.colors.accentPrimary,
  },
  acceptText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.onAccent,
  },
});
