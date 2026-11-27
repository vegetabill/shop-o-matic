import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  ReactNode,
  useState,
} from 'react';
import {
  Household,
  HouseholdState,
  HouseholdAction,
  Item,
  Store,
  Category,
  Descriptor,
  ActiveTrip,
  CreateItemPayload,
  UpdateItemPayload,
  CreateStorePayload,
  UpdateStorePayload,
  CreateCategoryPayload,
  UpdateCategoryPayload,
  CreateDescriptorPayload,
  UpdateDescriptorPayload,
} from '../types';
import * as householdsApi from '../api/households';
import * as itemsApi from '../api/items';
import * as storesApi from '../api/stores';
import * as categoriesApi from '../api/categories';
import * as descriptorsApi from '../api/descriptors';
import { useAuth } from './AuthContext';

interface HouseholdContextValue extends HouseholdState {
  loadError: string | null;

  // household ops
  loadHouseholds: () => Promise<void>;
  createHousehold: (name: string) => Promise<void>;
  joinHousehold: (token: string) => Promise<void>;
  setActiveHousehold: (household: Household) => void;

  // items
  items: Item[];
  isLoadingItems: boolean;
  loadItems: () => Promise<void>;
  addItem: (payload: CreateItemPayload) => Promise<Item>;
  updateItem: (itemId: number, payload: UpdateItemPayload) => Promise<Item>;
  patchItem: (itemId: number, payload: UpdateItemPayload) => Promise<Item>;
  removeItem: (itemId: number) => Promise<void>;
  getActiveTrips: () => Promise<ActiveTrip[]>;
  pauseTrip: (purchasedItemIds: number[], skippedItemIds: number[], storeId?: number, tripId?: number) => Promise<ActiveTrip | null>;
  endShopping: (purchasedItemIds: number[], skippedItemIds?: number[], storeId?: number, tripId?: number) => Promise<void>;
  searchItems: (query: string) => Promise<Item[]>;

  // stores
  stores: Store[];
  isLoadingStores: boolean;
  loadStores: () => Promise<void>;
  addStore: (payload: CreateStorePayload) => Promise<Store>;
  updateStore: (storeId: number, payload: UpdateStorePayload) => Promise<Store>;
  removeStore: (storeId: number) => Promise<void>;

  // categories
  categories: Category[];
  isLoadingCategories: boolean;
  loadCategories: () => Promise<void>;
  addCategory: (payload: CreateCategoryPayload) => Promise<Category>;
  updateCategory: (categoryId: number, payload: UpdateCategoryPayload) => Promise<Category>;
  removeCategory: (categoryId: number) => Promise<void>;

  // descriptors
  descriptors: Descriptor[];
  isLoadingDescriptors: boolean;
  loadDescriptors: () => Promise<void>;
  addDescriptor: (payload: CreateDescriptorPayload) => Promise<Descriptor>;
  updateDescriptor: (descriptorId: number, payload: UpdateDescriptorPayload) => Promise<Descriptor>;
  removeDescriptor: (descriptorId: number) => Promise<void>;
}

const initialHouseholdState: HouseholdState = {
  households: [],
  activeHousehold: null,
  isLoading: false,
};

function householdReducer(state: HouseholdState, action: HouseholdAction): HouseholdState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_HOUSEHOLDS':
      return { ...state, households: action.payload, isLoading: false };
    case 'ADD_HOUSEHOLD':
      return {
        ...state,
        households: [...state.households, action.payload],
        isLoading: false,
      };
    case 'SET_ACTIVE_HOUSEHOLD':
      return { ...state, activeHousehold: action.payload };
    default:
      return state;
  }
}

const HouseholdContext = createContext<HouseholdContextValue | undefined>(undefined);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [state, dispatch] = useReducer(householdReducer, initialHouseholdState);

  const [loadError, setLoadError] = useState<string | null>(null);

  const [items, setItems] = useState<Item[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [stores, setStores] = useState<Store[]>([]);
  const [isLoadingStores, setIsLoadingStores] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [descriptors, setDescriptors] = useState<Descriptor[]>([]);
  const [isLoadingDescriptors, setIsLoadingDescriptors] = useState(false);

  const householdId = state.activeHousehold?.id;

  const loadHouseholds = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    setLoadError(null);
    try {
      const data = await householdsApi.fetchHouseholds();
      dispatch({ type: 'SET_HOUSEHOLDS', payload: data });
      if (state.activeHousehold) {
        const refreshed = data.find((h) => h.id === state.activeHousehold!.id);
        if (refreshed) dispatch({ type: 'SET_ACTIVE_HOUSEHOLD', payload: refreshed });
      } else if (data.length === 1) {
        dispatch({ type: 'SET_ACTIVE_HOUSEHOLD', payload: data[0] });
      }
    } catch {
      dispatch({ type: 'SET_LOADING', payload: false });
      setLoadError('Could not connect to the server. Check your connection and try again.');
    }
  }, [state.activeHousehold]);

  const createHousehold = useCallback(async (name: string) => {
    const household = await householdsApi.createHousehold(name);
    dispatch({ type: 'ADD_HOUSEHOLD', payload: household });
    dispatch({ type: 'SET_ACTIVE_HOUSEHOLD', payload: household });
  }, []);

  const joinHousehold = useCallback(async (token: string) => {
    const household = await householdsApi.joinHousehold(token);
    dispatch({ type: 'ADD_HOUSEHOLD', payload: household });
    dispatch({ type: 'SET_ACTIVE_HOUSEHOLD', payload: household });
  }, []);

  const setActiveHousehold = useCallback((household: Household) => {
    dispatch({ type: 'SET_ACTIVE_HOUSEHOLD', payload: household });
  }, []);

  // Items
  const loadItems = useCallback(async () => {
    if (!householdId) return;
    setIsLoadingItems(true);
    try {
      const data = await itemsApi.fetchItems(householdId);
      setItems(data);
    } finally {
      setIsLoadingItems(false);
    }
  }, [householdId]);

  const addItem = useCallback(
    async (payload: CreateItemPayload): Promise<Item> => {
      if (!householdId) throw new Error('No active household');
      // The API may return an existing item whose name matches (200) instead
      // of a new one (201), so replace it by id rather than always appending.
      const item = await itemsApi.createItem(householdId, payload);
      setItems((prev) =>
        prev.some((i) => i.id === item.id)
          ? prev.map((i) => (i.id === item.id ? item : i))
          : [...prev, item],
      );
      return item;
    },
    [householdId],
  );

  const updateItem = useCallback(
    async (itemId: number, payload: UpdateItemPayload): Promise<Item> => {
      if (!householdId) throw new Error('No active household');
      const updated = await itemsApi.updateItem(householdId, itemId, payload);
      setItems((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
      return updated;
    },
    [householdId],
  );

  const patchItem = useCallback(
    async (itemId: number, payload: UpdateItemPayload): Promise<Item> => {
      if (!householdId) throw new Error('No active household');
      const updated = await itemsApi.patchItem(householdId, itemId, payload);
      setItems((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
      return updated;
    },
    [householdId],
  );

  const removeItem = useCallback(
    async (itemId: number) => {
      if (!householdId) throw new Error('No active household');
      const updated = await itemsApi.markItemUnavailable(householdId, itemId);
      setItems((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
    },
    [householdId],
  );

  const getActiveTrips = useCallback(async (): Promise<ActiveTrip[]> => {
    if (!householdId) return [];
    return itemsApi.getActiveTrips(householdId);
  }, [householdId]);

  const pauseTrip = useCallback(
    async (purchasedItemIds: number[], skippedItemIds: number[], storeId?: number, tripId?: number): Promise<ActiveTrip | null> => {
      if (!householdId) return null;
      return itemsApi.pauseTrip(householdId, {
        purchased_item_ids: purchasedItemIds,
        skipped_item_ids: skippedItemIds,
        store_id: storeId,
        trip_id: tripId,
      });
    },
    [householdId],
  );

  const endShopping = useCallback(
    async (purchasedItemIds: number[], skippedItemIds?: number[], storeId?: number, tripId?: number) => {
      if (!householdId) throw new Error('No active household');
      await itemsApi.endShopping(householdId, {
        purchased_item_ids: purchasedItemIds,
        skipped_item_ids: skippedItemIds,
        store_id: storeId,
        trip_id: tripId,
      });
      await loadItems();
    },
    [householdId, loadItems],
  );

  const searchItems = useCallback(
    async (query: string): Promise<Item[]> => {
      if (!householdId) return [];
      return itemsApi.searchItems(householdId, query);
    },
    [householdId],
  );

  // Stores
  const loadStores = useCallback(async () => {
    if (!householdId) return;
    setIsLoadingStores(true);
    try {
      const data = await storesApi.fetchStores(householdId);
      setStores(data);
    } finally {
      setIsLoadingStores(false);
    }
  }, [householdId]);

  const addStore = useCallback(
    async (payload: CreateStorePayload): Promise<Store> => {
      if (!householdId) throw new Error('No active household');
      const store = await storesApi.createStore(householdId, payload);
      setStores((prev) => [...prev, store]);
      return store;
    },
    [householdId],
  );

  const updateStore = useCallback(
    async (storeId: number, payload: UpdateStorePayload): Promise<Store> => {
      if (!householdId) throw new Error('No active household');
      const updated = await storesApi.updateStore(householdId, storeId, payload);
      setStores((prev) => prev.map((s) => (s.id === storeId ? updated : s)));
      return updated;
    },
    [householdId],
  );

  const removeStore = useCallback(
    async (storeId: number) => {
      if (!householdId) throw new Error('No active household');
      await storesApi.deleteStore(householdId, storeId);
      setStores((prev) => prev.filter((s) => s.id !== storeId));
    },
    [householdId],
  );

  // Categories
  const loadCategories = useCallback(async () => {
    if (!householdId) return;
    setIsLoadingCategories(true);
    try {
      const data = await categoriesApi.fetchCategories(householdId);
      setCategories(data);
    } finally {
      setIsLoadingCategories(false);
    }
  }, [householdId]);

  const addCategory = useCallback(
    async (payload: CreateCategoryPayload): Promise<Category> => {
      if (!householdId) throw new Error('No active household');
      const category = await categoriesApi.createCategory(householdId, payload);
      setCategories((prev) => [...prev, category]);
      return category;
    },
    [householdId],
  );

  const updateCategory = useCallback(
    async (categoryId: number, payload: UpdateCategoryPayload): Promise<Category> => {
      if (!householdId) throw new Error('No active household');
      const updated = await categoriesApi.updateCategory(householdId, categoryId, payload);
      setCategories((prev) => prev.map((c) => (c.id === categoryId ? updated : c)));
      return updated;
    },
    [householdId],
  );

  const removeCategory = useCallback(
    async (categoryId: number) => {
      if (!householdId) throw new Error('No active household');
      await categoriesApi.deleteCategory(householdId, categoryId);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    },
    [householdId],
  );

  // Descriptors
  const loadDescriptors = useCallback(async () => {
    if (!householdId) return;
    setIsLoadingDescriptors(true);
    try {
      const data = await descriptorsApi.fetchDescriptors(householdId);
      setDescriptors(data);
    } finally {
      setIsLoadingDescriptors(false);
    }
  }, [householdId]);

  const addDescriptor = useCallback(
    async (payload: CreateDescriptorPayload): Promise<Descriptor> => {
      if (!householdId) throw new Error('No active household');
      const descriptor = await descriptorsApi.createDescriptor(householdId, payload);
      setDescriptors((prev) =>
        [...prev, descriptor].sort((a, b) => a.word.localeCompare(b.word)),
      );
      return descriptor;
    },
    [householdId],
  );

  const updateDescriptor = useCallback(
    async (descriptorId: number, payload: UpdateDescriptorPayload): Promise<Descriptor> => {
      if (!householdId) throw new Error('No active household');
      const updated = await descriptorsApi.updateDescriptor(householdId, descriptorId, payload);
      setDescriptors((prev) =>
        prev
          .map((d) => (d.id === descriptorId ? updated : d))
          .sort((a, b) => a.word.localeCompare(b.word)),
      );
      return updated;
    },
    [householdId],
  );

  const removeDescriptor = useCallback(
    async (descriptorId: number) => {
      if (!householdId) throw new Error('No active household');
      await descriptorsApi.deleteDescriptor(householdId, descriptorId);
      setDescriptors((prev) => prev.filter((d) => d.id !== descriptorId));
    },
    [householdId],
  );

  // Load data when household changes
  useEffect(() => {
    if (householdId) {
      loadItems();
      loadStores();
      loadCategories();
      loadDescriptors();
    } else {
      setItems([]);
      setStores([]);
      setCategories([]);
      setDescriptors([]);
    }
  }, [householdId]);

  // Load households when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadHouseholds();
    } else {
      dispatch({ type: 'SET_HOUSEHOLDS', payload: [] });
      dispatch({ type: 'SET_ACTIVE_HOUSEHOLD', payload: null });
    }
  }, [isAuthenticated]);

  return (
    <HouseholdContext.Provider
      value={{
        ...state,
        loadError,
        loadHouseholds,
        createHousehold,
        joinHousehold,
        setActiveHousehold,
        items,
        isLoadingItems,
        loadItems,
        addItem,
        updateItem,
        patchItem,
        removeItem,
        getActiveTrips,
        pauseTrip,
        endShopping,
        searchItems,
        stores,
        isLoadingStores,
        loadStores,
        addStore,
        updateStore,
        removeStore,
        categories,
        isLoadingCategories,
        loadCategories,
        addCategory,
        updateCategory,
        removeCategory,
        descriptors,
        isLoadingDescriptors,
        loadDescriptors,
        addDescriptor,
        updateDescriptor,
        removeDescriptor,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHousehold(): HouseholdContextValue {
  const context = useContext(HouseholdContext);
  if (!context) {
    throw new Error('useHousehold must be used within a HouseholdProvider');
  }
  return context;
}
