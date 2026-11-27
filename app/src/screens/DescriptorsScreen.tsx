import React, { useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useHousehold } from '../context/HouseholdContext';
import { Descriptor } from '../types';

interface DescriptorModalState {
  visible: boolean;
  descriptor: Descriptor | null;
  word: string;
  isSubmitting: boolean;
  error: string | null;
}

// Shows the API's validation message (e.g. "Descriptor must be a single word")
// instead of axios's generic "Request failed with status code 422".
function apiErrorMessage(e: any, fallback: string): string {
  return e?.response?.data?.details?.[0] ?? e?.response?.data?.error ?? e?.message ?? fallback;
}

export default function DescriptorsScreen() {
  const {
    descriptors,
    isLoadingDescriptors,
    loadDescriptors,
    addDescriptor,
    updateDescriptor,
    removeDescriptor,
  } = useHousehold();

  const [modal, setModal] = useState<DescriptorModalState>({
    visible: false,
    descriptor: null,
    word: '',
    isSubmitting: false,
    error: null,
  });

  const openCreate = useCallback(() => {
    setModal({
      visible: true,
      descriptor: null,
      word: '',
      isSubmitting: false,
      error: null,
    });
  }, []);

  const openEdit = useCallback((descriptor: Descriptor) => {
    setModal({
      visible: true,
      descriptor,
      word: descriptor.word,
      isSubmitting: false,
      error: null,
    });
  }, []);

  const closeModal = useCallback(() => {
    setModal((prev) => ({ ...prev, visible: false }));
  }, []);

  const handleSave = useCallback(async () => {
    const word = modal.word.trim();
    if (!word) return;
    setModal((prev) => ({ ...prev, isSubmitting: true, error: null }));
    try {
      if (modal.descriptor) {
        await updateDescriptor(modal.descriptor.id, { word });
      } else {
        await addDescriptor({ word });
      }
      closeModal();
    } catch (e: any) {
      setModal((prev) => ({
        ...prev,
        isSubmitting: false,
        error: apiErrorMessage(e, 'Failed to save descriptor'),
      }));
    }
  }, [modal, addDescriptor, updateDescriptor, closeModal]);

  const handleDelete = useCallback(
    (descriptor: Descriptor) => {
      Alert.alert(
        'Delete Descriptor',
        `Delete "${descriptor.word}"? Existing item names won't change.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await removeDescriptor(descriptor.id);
              } catch (e: any) {
                Alert.alert('Error', apiErrorMessage(e, 'Failed to delete descriptor.'));
              }
            },
          },
        ],
      );
    },
    [removeDescriptor],
  );

  const renderDescriptor = ({ item }: { item: Descriptor }) => (
    <TouchableOpacity
      style={styles.descriptorRow}
      onPress={() => openEdit(item)}
      activeOpacity={0.7}
    >
      <Text style={styles.descriptorWord}>{item.word}</Text>
      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() => handleDelete(item)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={styles.deleteBtnText}>Delete</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Descriptors</Text>
        <TouchableOpacity style={styles.addButton} onPress={openCreate}>
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.intro}>
        These words move after a comma when you add an item, so "Frozen spinach" is saved as
        "Spinach, frozen". Changing this list doesn't rename existing items.
      </Text>

      {isLoadingDescriptors ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      ) : (
        <FlatList
          data={descriptors}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderDescriptor}
          onRefresh={loadDescriptors}
          refreshing={isLoadingDescriptors}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyEmoji}>🏷️</Text>
              <Text style={styles.emptyTitle}>No Descriptors</Text>
              <Text style={styles.emptySub}>
                Add words like "frozen" or "organic" to keep item names consistent.
              </Text>
            </View>
          }
          contentContainerStyle={descriptors.length === 0 && styles.emptyList}
        />
      )}

      <Modal
        visible={modal.visible}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {modal.descriptor ? 'Edit Descriptor' : 'Add Descriptor'}
              </Text>
              <TouchableOpacity onPress={closeModal}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
            </View>

            {modal.error ? (
              <Text style={styles.errorText}>{modal.error}</Text>
            ) : null}

            <Text style={styles.fieldLabel}>Word</Text>
            <TextInput
              style={styles.textInput}
              value={modal.word}
              onChangeText={(v) => setModal((p) => ({ ...p, word: v }))}
              placeholder="e.g. roasted"
              placeholderTextColor="#8E8E93"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus={!modal.descriptor}
            />

            <TouchableOpacity
              style={[
                styles.saveButton,
                (!modal.word.trim() || modal.isSubmitting) && styles.disabledButton,
              ]}
              onPress={handleSave}
              disabled={!modal.word.trim() || modal.isSubmitting}
            >
              {modal.isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>
                  {modal.descriptor ? 'Save Changes' : 'Add Descriptor'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#C6C6C8',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  addButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyList: { flex: 1 },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 60,
  },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: '#1C1C1E', marginBottom: 6 },
  emptySub: { fontSize: 15, color: '#8E8E93', textAlign: 'center' },
  intro: {
    fontSize: 13,
    color: '#8E8E93',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  descriptorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5EA',
  },
  descriptorWord: {
    flex: 1,
    fontSize: 17,
    color: '#1C1C1E',
  },
  deleteBtn: {
    padding: 4,
  },
  deleteBtnText: {
    color: '#FF3B30',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  modalCancel: {
    fontSize: 17,
    color: '#007AFF',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: '#1C1C1E',
    backgroundColor: '#F9F9F9',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.5,
  },
  errorText: {
    color: '#FF3B30',
    fontSize: 14,
  },
});
