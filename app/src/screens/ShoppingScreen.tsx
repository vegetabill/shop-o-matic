import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  AlertButton,
  FlatList,
  Platform,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ReanimatedSwipeable, {
  SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useHousehold } from '../context/HouseholdContext';
import { ActiveTrip, Item, Store } from '../types';
import {
  buildCategorySections,
  CategorySection,
  orderCategories,
} from '../utils/categorySections';

function timeAgo(isoString: string): string {
  const seconds = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

interface ShoppingItemRowProps {
  item: Item;
  isPurchased: boolean;
  onToggle: (item: Item) => void;
  // Called when the row is swiped open; `close` snaps the row back.
  onSwipeOpen: (item: Item, close: () => void) => void;
}

function ShoppingItemRow({ item, isPurchased, onToggle, onSwipeOpen }: ShoppingItemRowProps) {
  const swipeableRef = useRef<SwipeableMethods>(null);

  // Only left actions are rendered, so the row can only be swiped right.
  return (
    <ReanimatedSwipeable
      ref={swipeableRef}
      friction={2}
      leftThreshold={80}
      overshootLeft={false}
      renderLeftActions={() => (
        <View style={styles.swipeAction}>
          <Text style={styles.swipeActionText}>Not here</Text>
        </View>
      )}
      onSwipeableOpen={() => onSwipeOpen(item, () => swipeableRef.current?.close())}
    >
      <TouchableOpacity
        style={[styles.itemRow, isPurchased && styles.itemRowPurchased]}
        onPress={() => onToggle(item)}
        activeOpacity={0.7}
      >
        <View style={[styles.checkbox, isPurchased && styles.checkboxChecked]}>
          {isPurchased && <Text style={styles.checkmark}>✓</Text>}
        </View>
        <View style={styles.itemContent}>
          <Text style={[styles.itemName, isPurchased && styles.itemNamePurchased]}>
            {item.name}
          </Text>
          {item.notes ? (
            <Text style={[styles.itemNotes, isPurchased && styles.itemNotesPurchased]}>
              {item.notes}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    </ReanimatedSwipeable>
  );
}

export default function ShoppingScreen({ navigation }: any) {
  const { items, stores, categories, getActiveTrips, pauseTrip, endShopping, patchItem } =
    useHousehold();

  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [purchasedIds, setPurchasedIds] = useState<Set<number>>(new Set());
  const [hiddenIds, setHiddenIds] = useState<Set<number>>(new Set());
  const [currentTripId, setCurrentTripId] = useState<number | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [activeTrips, setActiveTrips] = useState<ActiveTrip[]>([]);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch in-progress trips on mount
  useEffect(() => {
    getActiveTrips()
      .then(setActiveTrips)
      .catch(() => {});
  }, [getActiveTrips]);

  // Debounced save: fires 800ms after the last change to purchased/hidden items.
  // This keeps the trip record current without relying on blur or unmount timing.
  useEffect(() => {
    if (!selectedStore || isDone) return;
    if (purchasedIds.size === 0 && hiddenIds.size === 0 && !currentTripId) return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      pauseTrip(
        Array.from(purchasedIds),
        Array.from(hiddenIds),
        selectedStore.id,
        currentTripId ?? undefined,
      ).then((trip) => {
        if (trip && !currentTripId) setCurrentTripId(trip.id);
      }).catch(() => {});
    }, 800);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [purchasedIds, hiddenIds, selectedStore, isDone]);

  const shoppingItems = useMemo(() => {
    if (!selectedStore) return [];
    return items.filter(
      (item) =>
        item.on_list &&
        !hiddenIds.has(item.id) &&
        (item.stores.length === 0 || item.stores.some((s) => s.store_id === selectedStore.id)),
    );
  }, [items, selectedStore, hiddenIds]);

  // Group by category in the store's order. Read the order from the live
  // `stores` list, not the `selectedStore` snapshot, so an order saved on the
  // Stores tab applies without picking the store again.
  const shoppingSections = useMemo<CategorySection[]>(() => {
    if (!selectedStore) return [];
    const liveStore = stores.find((s) => s.id === selectedStore.id) ?? selectedStore;
    return buildCategorySections(
      shoppingItems,
      orderCategories(categories, liveStore.category_ids),
    );
  }, [shoppingItems, categories, stores, selectedStore]);

  const handleSelectStore = useCallback((store: Store) => {
    setSelectedStore(store);
    setPurchasedIds(new Set());
    setHiddenIds(new Set());
    setCurrentTripId(null);
  }, []);

  const handleResumeTrip = useCallback(
    (trip: ActiveTrip) => {
      const store = stores.find((s) => s.id === trip.store_id);
      if (!store) return;
      setSelectedStore(store);
      setPurchasedIds(new Set(trip.purchased_item_ids));
      setHiddenIds(new Set(trip.skipped_item_ids));
      setCurrentTripId(trip.id);
    },
    [stores],
  );

  const handleChangeStore = useCallback(() => {
    setSelectedStore(null);
    setPurchasedIds(new Set());
    setHiddenIds(new Set());
    setCurrentTripId(null);
  }, []);

  const handleTogglePurchased = useCallback((item: Item) => {
    setPurchasedIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }
      return next;
    });
  }, []);

  // Hide an item for the rest of this trip. A hidden item no longer counts as
  // purchased, so Done Shopping won't take it off the list.
  const hideForTrip = useCallback((itemId: number) => {
    setHiddenIds((prev) => new Set(prev).add(itemId));
    setPurchasedIds((prev) => {
      if (!prev.has(itemId)) return prev;
      const next = new Set(prev);
      next.delete(itemId);
      return next;
    });
  }, []);

  // Remove the current store from the item's tags, then hide it for the trip.
  // Hiding happens only after the save succeeds, and is needed even when the
  // item ends up untagged (untagged items otherwise show at every store).
  const removeStoreFromItem = useCallback(
    async (item: Item, store: Store) => {
      const remainingStoreIds = item.stores
        .filter((s) => s.store_id !== store.id)
        .map((s) => s.store_id);
      try {
        await patchItem(item.id, { store_ids: remainingStoreIds });
        hideForTrip(item.id);
      } catch (e: any) {
        Alert.alert('Error', e.message ?? `Couldn't remove ${store.name} from "${item.name}".`);
      }
    },
    [patchItem, hideForTrip],
  );

  const handleSwipeOpen = useCallback(
    (item: Item, close: () => void) => {
      if (!selectedStore) return;
      const store = selectedStore;
      const isTagged = item.stores.length > 0;

      const buttons: AlertButton[] = [
        { text: 'Cancel', style: 'cancel', onPress: close },
        {
          text: 'Out of stock (this trip)',
          onPress: () => {
            close();
            hideForTrip(item.id);
          },
        },
      ];
      // Untagged items have no store to remove.
      if (isTagged) {
        buttons.push({
          text: 'No longer at this store',
          style: 'destructive',
          onPress: () => {
            close();
            removeStoreFromItem(item, store);
          },
        });
      }

      Alert.alert(
        `"${item.name}" not here?`,
        isTagged
          ? `Is it out of stock at ${store.name} today, or does ${store.name} no longer carry it?`
          : `Hide it for the rest of this trip to ${store.name}?`,
        buttons,
        { cancelable: true, onDismiss: close },
      );
    },
    [selectedStore, hideForTrip, removeStoreFromItem],
  );

  const handleDoneShopping = useCallback(async () => {
    setIsDone(true);
    // Flush any pending debounced save before ending
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    try {
      await endShopping(
        Array.from(purchasedIds),
        Array.from(hiddenIds),
        selectedStore?.id,
        currentTripId ?? undefined,
      );
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Failed to end shopping session.');
      setIsDone(false);
    }
  }, [endShopping, purchasedIds, hiddenIds, selectedStore, currentTripId, navigation]);

  // ── Store picker ──────────────────────────────────────────────────────────

  if (!selectedStore) {
    const resumableTrips = activeTrips.filter((t) => stores.some((s) => s.id === t.store_id));

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.pickerHeader}>
          <Text style={styles.pickerTitle}>Where are you shopping?</Text>
          <Text style={styles.pickerSubtitle}>Choose a store to see your list for it.</Text>
        </View>

        {stores.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>🏪</Text>
            <Text style={styles.emptyTitle}>No stores yet</Text>
            <Text style={styles.emptySubtitle}>Add stores in the Stores tab first.</Text>
          </View>
        ) : (
          <FlatList
            data={stores}
            keyExtractor={(s) => String(s.id)}
            contentContainerStyle={styles.pickerList}
            ListHeaderComponent={
              resumableTrips.length > 0 ? (
                <View style={styles.resumeSection}>
                  <Text style={styles.resumeSectionTitle}>In Progress</Text>
                  {resumableTrips.map((trip) => {
                    const store = stores.find((s) => s.id === trip.store_id);
                    const checkedCount = trip.purchased_item_ids.length;
                    return (
                      <TouchableOpacity
                        key={trip.id}
                        style={styles.resumeCard}
                        onPress={() => handleResumeTrip(trip)}
                        activeOpacity={0.7}
                      >
                        <View style={[styles.storeCardColor, { backgroundColor: store?.color ?? '#888' }]} />
                        <View style={styles.resumeCardContent}>
                          <Text style={styles.storeCardName}>{store?.name ?? 'Unknown Store'}</Text>
                          <Text style={styles.resumeCardSub}>
                            {checkedCount > 0
                              ? `${checkedCount} item${checkedCount !== 1 ? 's' : ''} checked off · `
                              : ''}
                            {timeAgo(trip.updated_at)}
                          </Text>
                        </View>
                        <Text style={styles.resumeLabel}>Resume</Text>
                      </TouchableOpacity>
                    );
                  })}
                  <Text style={styles.orDivider}>— or start new —</Text>
                </View>
              ) : null
            }
            renderItem={({ item: store }) => (
              <TouchableOpacity
                style={styles.storeCard}
                onPress={() => handleSelectStore(store)}
                activeOpacity={0.7}
              >
                <View style={[styles.storeCardColor, { backgroundColor: store.color }]} />
                <Text style={styles.storeCardName}>{store.name}</Text>
                <Text style={styles.storeCardChevron}>›</Text>
              </TouchableOpacity>
            )}
          />
        )}
      </SafeAreaView>
    );
  }

  // ── Shopping list ─────────────────────────────────────────────────────────

  const renderSectionHeader = ({ section }: { section: CategorySection }) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionHeaderText}>{section.title}</Text>
    </View>
  );

  const renderItem = ({ item }: { item: Item }) => (
    <ShoppingItemRow
      item={item}
      isPurchased={purchasedIds.has(item.id)}
      onToggle={handleTogglePurchased}
      onSwipeOpen={handleSwipeOpen}
    />
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Store header */}
      <View style={styles.storeHeader}>
        <View style={[styles.storeHeaderDot, { backgroundColor: selectedStore.color }]} />
        <Text style={styles.storeHeaderName} numberOfLines={1}>
          {selectedStore.name}
        </Text>
        <TouchableOpacity onPress={handleChangeStore} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.changeStoreText}>Change</Text>
        </TouchableOpacity>
      </View>

      {shoppingItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>🛒</Text>
          <Text style={styles.emptyTitle}>Nothing to buy here</Text>
          <Text style={styles.emptySubtitle}>No list items are tagged for {selectedStore.name}.</Text>
        </View>
      ) : (
        <SectionList
          sections={shoppingSections}
          keyExtractor={(item) => String(item.id)}
          renderSectionHeader={renderSectionHeader}
          renderItem={renderItem}
          stickySectionHeadersEnabled
          style={styles.list}
          contentContainerStyle={styles.listContent}
        />
      )}

      <View style={styles.hintContainer}>
        <Text style={styles.hintText}>Tap to check off · Swipe right for options</Text>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.doneButton, isDone && styles.doneButtonDisabled]}
          onPress={handleDoneShopping}
          disabled={isDone}
          activeOpacity={0.8}
        >
          {isDone ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.doneButtonText}>
              Done Shopping{purchasedIds.size > 0 ? ` (${purchasedIds.size})` : ''}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },

  // Store picker
  pickerHeader: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 20,
  },
  pickerTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 6,
  },
  pickerSubtitle: {
    fontSize: 15,
    color: '#8E8E93',
  },
  pickerList: {
    paddingHorizontal: 16,
    gap: 10,
    paddingBottom: 24,
  },

  // Resume section
  resumeSection: {
    marginBottom: 4,
  },
  resumeSectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  resumeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EDF6FF',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#B3D9FF',
  },
  resumeCardContent: {
    flex: 1,
  },
  resumeCardSub: {
    fontSize: 13,
    color: '#007AFF',
    marginTop: 2,
  },
  resumeLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#007AFF',
  },
  orDivider: {
    textAlign: 'center',
    fontSize: 13,
    color: '#C7C7CC',
    marginVertical: 4,
    marginBottom: 10,
  },

  storeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 16,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  storeCardColor: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  storeCardName: {
    flex: 1,
    fontSize: 17,
    fontWeight: '500',
    color: '#1C1C1E',
  },
  storeCardChevron: {
    fontSize: 22,
    color: '#C7C7CC',
  },

  // Store header bar
  storeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#C6C6C8',
    gap: 10,
  },
  storeHeaderDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  storeHeaderName: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  changeStoreText: {
    fontSize: 15,
    color: '#007AFF',
  },

  // Items list
  list: { flex: 1 },
  sectionHeader: {
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5EA',
  },
  sectionHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  listContent: { paddingBottom: 8 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5EA',
    gap: 12,
  },
  itemRowPurchased: { backgroundColor: '#F9F9F9' },
  swipeAction: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#FF9500',
  },
  swipeActionText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#C7C7CC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#34C759',
    borderColor: '#34C759',
  },
  checkmark: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  itemContent: { flex: 1 },
  itemName: { fontSize: 17, color: '#1C1C1E' },
  itemNamePurchased: { textDecorationLine: 'line-through', color: '#8E8E93' },
  itemNotes: { fontSize: 13, color: '#8E8E93', marginTop: 2 },
  itemNotesPurchased: { textDecorationLine: 'line-through' },

  // Empty state
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: '#1C1C1E', marginBottom: 6 },
  emptySubtitle: { fontSize: 15, color: '#8E8E93', textAlign: 'center' },

  // Footer
  hintContainer: { paddingVertical: 6, alignItems: 'center' },
  hintText: { fontSize: 12, color: '#C7C7CC' },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 4 : 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#C6C6C8',
  },
  doneButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneButtonDisabled: { opacity: 0.6 },
  doneButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
