import { useThemeStyles } from '../hooks/useAppTheme';
import type { AppTheme } from '../constants/theme';
// components/LayoutManager.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, StyleSheet, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLayoutStore } from '../stores/useLayoutStore';
import { usePresetsStore } from '../stores/usePresetsStore';
import { createWidgetNode } from '../types/layout';
import { ConfirmDialog } from './ConfirmDialog';

export function LayoutManager() {
  const { theme, styles } = useThemeStyles(createStyles);
  const layouts = useLayoutStore((s) => s.layouts);
  const activeLayoutId = useLayoutStore((s) => s.activeLayoutId);
  const editMode = useLayoutStore((s) => s.editMode);
  const setActiveLayout = useLayoutStore((s) => s.setActiveLayout);
  const setEditMode = useLayoutStore((s) => s.setEditMode);
  const addLayout = useLayoutStore((s) => s.addLayout);
  const removeLayout = useLayoutStore((s) => s.removeLayout);
  const renameLayout = useLayoutStore((s) => s.renameLayout);

  const presets = usePresetsStore((s) => s.presets);
  const loadPresets = usePresetsStore((s) => s.load);
  const savePreset = usePresetsStore((s) => s.savePreset);
  const removePreset = usePresetsStore((s) => s.removePreset);

  const layoutListOpen = useLayoutStore((s) => s.layoutListOpen);
  const [listVisible, setListVisible] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  // Rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  // New layout flow: 'name' = choosing name, 'preset' = picking a preset
  const [addStep, setAddStep] = useState<'none' | 'name' | 'preset'>('none');
  const [newLayoutName, setNewLayoutName] = useState('');

  // Preset management
  const [presetsVisible, setPresetsVisible] = useState(false);
  const [confirmDeletePreset, setConfirmDeletePreset] = useState<string | null>(null);
  // Save-as-preset dialog
  const [savePresetFor, setSavePresetFor] = useState<{ id: string; name: string; tree: any } | null>(null);
  const [savePresetName, setSavePresetName] = useState('');

  // Sync with store flag (for landscape rail button opening the list)
  useEffect(() => {
    if (layoutListOpen && !listVisible) {
      setListVisible(true);
      useLayoutStore.setState({ layoutListOpen: false });
    }
  }, [layoutListOpen]);

  useEffect(() => {
    if (listVisible || presetsVisible) loadPresets();
  }, [listVisible, presetsVisible]);

  const activeLayout = layouts.find((l) => l.id === activeLayoutId);

  function startRename(id: string, currentName: string) {
    setRenamingId(id);
    setRenameText(currentName);
  }

  function commitRename() {
    if (renamingId && renameText.trim()) {
      renameLayout(renamingId, renameText.trim());
    }
    setRenamingId(null);
    setRenameText('');
  }

  function handleSaveAsPreset(layout: { id: string; name: string; tree: any }) {
    setSavePresetFor(layout);
    setSavePresetName(layout.name);
  }

  function commitSavePreset() {
    if (savePresetFor && savePresetName.trim()) {
      savePreset(savePresetName.trim(), savePresetFor.tree);
    }
    setSavePresetFor(null);
    setSavePresetName('');
  }

  function handleAddBlank() {
    if (!newLayoutName.trim()) return;
    addLayout(newLayoutName.trim(), createWidgetNode('joystick', {}));
    setAddStep('none');
    setNewLayoutName('');
    setListVisible(false);
  }

  function handleAddFromPreset(preset: { id: string; name: string; tree: any }) {
    const name = newLayoutName.trim() || preset.name;
    addLayout(name, preset.tree);
    setAddStep('none');
    setNewLayoutName('');
    setListVisible(false);
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.selector} onPress={() => setListVisible(true)}>
        <Ionicons name="grid-outline" size={14} color={theme.colors.textSecondary} />
        <Text numberOfLines={1} style={styles.selectorText}>{activeLayout?.name || 'Layout'}</Text>
        <Ionicons name="chevron-down" size={14} color={theme.colors.textMuted} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.editButton, editMode && styles.editButtonActive]}
        onPress={() => setEditMode(!editMode)}
      >
        <Ionicons
          name={editMode ? 'checkmark' : 'pencil-outline'}
          size={14}
          color={editMode ? theme.colors.onAccent : theme.colors.textSecondary}
        />
        <Text style={[styles.editText, editMode && styles.editTextActive]}>
          {editMode ? 'Done' : 'Edit'}
        </Text>
      </TouchableOpacity>

      {/* ── Layout list modal ── */}
      <Modal visible={listVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => {
            if (addStep !== 'none') { setAddStep('none'); setNewLayoutName(''); return; }
            if (renamingId) { commitRename(); return; }
            setListVisible(false);
          }}
        >
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text accessibilityRole="header" style={styles.modalTitle}>Layouts</Text>
              <View style={styles.headerActions}>
                <TouchableOpacity
                  onPress={() => { setPresetsVisible(true); setListVisible(false); }}
                  accessibilityRole="button"
                  accessibilityLabel="Saved presets"
                  style={styles.headerButton}
                >
                  <Ionicons name="bookmark-outline" size={20} color={theme.colors.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setAddStep('name')}
                  accessibilityRole="button"
                  accessibilityLabel="Add layout"
                  style={[styles.headerButton, styles.headerPrimary]}
                >
                  <Ionicons name="add" size={22} color={theme.colors.accentPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Add layout: name step */}
            {addStep === 'name' && (
              <View style={styles.addPane}>
                <TextInput
                  style={styles.addInput}
                  value={newLayoutName}
                  onChangeText={setNewLayoutName}
                  placeholder="Layout name"
                  placeholderTextColor={theme.colors.textMuted}
                  autoFocus
                  onSubmitEditing={handleAddBlank}
                />
                <View style={styles.addActions}>
                  <TouchableOpacity style={styles.addBtn} onPress={handleAddBlank}>
                    <Ionicons name="square-outline" size={14} color={theme.colors.textSecondary} />
                    <Text style={styles.addBtnText}>Blank</Text>
                  </TouchableOpacity>
                  {presets.length > 0 && (
                    <TouchableOpacity style={styles.addBtn} onPress={() => setAddStep('preset')}>
                      <Ionicons name="bookmark-outline" size={14} color={theme.colors.accentPrimary} />
                      <Text style={[styles.addBtnText, { color: theme.colors.accentPrimary }]}>
                        From preset
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            {/* Add layout: preset picker step */}
            {addStep === 'preset' && (
              <ScrollView style={styles.listScroll} contentContainerStyle={styles.listBody}>
                <TouchableOpacity style={styles.backRow} onPress={() => setAddStep('name')}>
                  <Ionicons name="chevron-back" size={14} color={theme.colors.textMuted} />
                  <Text style={styles.backText}>Choose preset</Text>
                </TouchableOpacity>
                {presets.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={styles.layoutItem}
                    onPress={() => handleAddFromPreset(p)}
                  >
                    <Text style={styles.layoutName}>{p.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Layout list */}
            {addStep === 'none' && (
              <ScrollView style={styles.listScroll} contentContainerStyle={styles.listBody}>
                {layouts.map((layout) => (
                  <View
                    key={layout.id}
                    style={[
                      styles.layoutItem,
                      layout.id === activeLayoutId && styles.layoutItemActive,
                    ]}
                  >
                    {renamingId === layout.id ? (
                      <TextInput
                        style={styles.renameInput}
                        value={renameText}
                        onChangeText={setRenameText}
                        onSubmitEditing={commitRename}
                        onBlur={commitRename}
                        autoFocus
                      />
                    ) : (
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityState={{ selected: layout.id === activeLayoutId }}
                        style={styles.layoutLink}
                        onPress={() => { setActiveLayout(layout.id); setListVisible(false); }}
                      >
                        <View style={styles.layoutIcon}>
                          <Ionicons name={layout.id === activeLayoutId ? 'checkmark' : 'grid-outline'} size={16}
                            color={layout.id === activeLayoutId ? theme.colors.accentPrimary : theme.colors.textMuted} />
                        </View>
                        <Text numberOfLines={2} style={[
                          styles.layoutName,
                          layout.id === activeLayoutId && styles.layoutNameActive,
                        ]}>
                          {layout.name}
                        </Text>
                      </TouchableOpacity>
                    )}

                    <View style={styles.rowActions}>
                      <TouchableOpacity
                        onPress={() => startRename(layout.id, layout.name)}
                        accessibilityRole="button"
                        accessibilityLabel={`Rename ${layout.name}`}
                        style={styles.rowButton}
                      >
                        <Ionicons name="pencil-outline" size={15} color={theme.colors.textMuted} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleSaveAsPreset(layout)}
                        accessibilityRole="button"
                        accessibilityLabel={`Save ${layout.name} as preset`}
                        style={styles.rowButton}
                      >
                        <Ionicons name="bookmark-outline" size={15} color={theme.colors.textMuted} />
                      </TouchableOpacity>
                      {layouts.length > 1 && (
                        <TouchableOpacity
                          onPress={() => setConfirmDelete(layout.id)}
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${layout.name}`}
                          style={styles.rowButton}
                        >
                          <Ionicons name="trash-outline" size={15} color={theme.colors.textMuted} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── Presets modal ── */}
      <Modal visible={presetsVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPresetsVisible(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text accessibilityRole="header" style={styles.modalTitle}>Saved presets</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" style={styles.headerButton}
                onPress={() => { setPresetsVisible(false); setListVisible(true); }}>
                <Ionicons name="close" size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
            {presets.length === 0 ? (
              <View style={styles.emptyPresets}>
                <Text style={styles.emptyPresetsText}>
                  No presets yet. Save a layout using the{' '}
                  <Ionicons name="bookmark-outline" size={11} color={theme.colors.textMuted} />
                  {' '}icon.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.listScroll} contentContainerStyle={styles.listBody}>
                {presets.map((p) => (
                  <View key={p.id} style={styles.layoutItem}>
                    <Text style={styles.layoutName}>{p.name}</Text>
                    <TouchableOpacity
                      onPress={() => setConfirmDeletePreset(p.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete preset ${p.name}`}
                      style={styles.rowButton}
                    >
                      <Ionicons name="trash-outline" size={15} color={theme.colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── Save as preset dialog ── */}
      <Modal visible={savePresetFor !== null} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setSavePresetFor(null)}>
          <View style={[styles.modalContent, { maxHeight: undefined }]}>
            <View style={styles.modalHeader}>
              <Text accessibilityRole="header" style={styles.modalTitle}>Save as preset</Text>
            </View>
            <View style={styles.addPane}>
              <TextInput
                style={styles.addInput}
                value={savePresetName}
                onChangeText={setSavePresetName}
                placeholder="Preset name"
                placeholderTextColor={theme.colors.textMuted}
                autoFocus
                onSubmitEditing={commitSavePreset}
              />
              <TouchableOpacity style={styles.savePresetBtn} onPress={commitSavePreset}>
                <Ionicons name="bookmark" size={16} color={theme.colors.onAccent} />
                <Text style={styles.savePresetBtnText}>Save Preset</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      <ConfirmDialog
        visible={confirmDelete !== null}
        title="Delete Layout"
        message="Are you sure you want to delete this layout?"
        onConfirm={() => { if (confirmDelete) removeLayout(confirmDelete); setConfirmDelete(null); }}
        onCancel={() => setConfirmDelete(null)}
      />

      <ConfirmDialog
        visible={confirmDeletePreset !== null}
        title="Delete Preset"
        message="Remove this preset?"
        onConfirm={() => { if (confirmDeletePreset) removePreset(confirmDeletePreset); setConfirmDeletePreset(null); }}
        onCancel={() => setConfirmDeletePreset(null)}
      />
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
    minHeight: 36,
    gap: 8,
    backgroundColor: theme.colors.bgInset,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radius.md,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  selectorText: {
    ...theme.typography.labelSm,
    flexShrink: 1,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    gap: 6,
    backgroundColor: theme.colors.bgInset,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radius.md,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  editButtonActive: {
    backgroundColor: theme.colors.accentPrimary,
    borderColor: theme.colors.accentPrimary,
  },
  editText: {
    ...theme.typography.labelSm,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  editTextActive: {
    color: theme.colors.onAccent,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: '#071422A6',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  modalContent: {
    backgroundColor: theme.colors.bgElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    borderRadius: theme.radius.xl,
    width: '100%',
    maxWidth: 510,
    maxHeight: '92%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.md, backgroundColor: theme.colors.bgInset },
  headerPrimary: { backgroundColor: theme.colors.accentPrimaryMuted },
  modalTitle: {
    ...theme.typography.headingMd,
    color: theme.colors.textPrimary,
  },
  listScroll: { flexShrink: 1 },
  listBody: { padding: 10, gap: 6 },
  layoutItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 54,
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: theme.colors.bgInset,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radius.md,
  },
  layoutItemActive: {
    backgroundColor: theme.colors.accentPrimaryMuted,
    borderColor: theme.colors.accentPrimary + '66',
  },
  layoutLink: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  layoutIcon: { width: 28, height: 28, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bgElevated },
  layoutName: {
    ...theme.typography.bodySm,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    flex: 1,
  },
  layoutNameActive: {
    color: theme.colors.accentPrimary,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  rowButton: { width: 36, height: 42, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center' },
  renameInput: {
    flex: 1,
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.accentPrimary,
    paddingVertical: 2,
    marginRight: 8,
  },
  addPane: {
    padding: 16,
    gap: 12,
  },
  addInput: {
    ...theme.typography.bodySm,
    minHeight: 44,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.bgInset,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addActions: {
    flexDirection: 'row',
    gap: 10,
  },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.colors.borderDefault,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.bgInset,
  },
  addBtnText: {
    ...theme.typography.labelSm,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 40,
    paddingHorizontal: 5,
  },
  backText: {
    ...theme.typography.labelSm,
    color: theme.colors.textSecondary,
  },
  emptyPresets: {
    padding: 24,
    alignItems: 'center',
  },
  savePresetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.accentPrimary,
    borderRadius: theme.radius.md,
    paddingVertical: 12,
  },
  savePresetBtnText: {
    ...theme.typography.bodySm,
    fontWeight: '700',
    color: theme.colors.onAccent,
  },
  emptyPresetsText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
});
