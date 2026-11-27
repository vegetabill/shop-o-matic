# Tasks

## 1. API: store category order

- [x] 1.1 Add migration `create_store_categories` (`store_id`, `category_id`, `position` integer not null, timestamps; unique index on `[store_id, category_id]`; foreign keys to `stores` and `categories` with `on_delete: :cascade`). Run it with `docker compose exec api bin/rails db:migrate` and verify `db/schema.rb` shows the table and both cascading foreign keys.
- [x] 1.2 Add a `StoreCategory` model (`belongs_to :store`, `belongs_to :category`), `has_many :store_categories, -> { order(:position) }, dependent: :delete_all` on `Store`, and `has_many :store_categories, dependent: :delete_all` on `Category`. Verify in `bin/rails runner` that deleting a category or store with rows removes those rows and leaves other stores' rows intact.
- [x] 1.3 In `StoresController`, add `category_ids` (ordered ids) to `store_json` and preload `store_categories` in `index`. Verify with curl that `GET /stores` returns `category_ids: []` for every store.
- [x] 1.4 In `StoresController#update`, when top-level `category_ids` is present, reject ids not in `current_household.categories` with 422 and replace the store's rows (position = index) in the same transaction as the name/color update; leave the order alone when the key is absent. Verify with curl on a throwaway store that: sending three ids returns them in that order; a later rename without `category_ids` keeps them; `[]` clears them; an unknown or other-household id returns 422 and leaves the order unchanged; a duplicate name with `category_ids` returns 422 and saves neither.
- [x] 1.5 Document `category_ids` in the Stores section of `api/README.md` (response field, optional update field, `[]` resets, absent leaves unchanged, 422 on foreign ids). Verify the documented request body matches the curl from 1.4.

## 2. App: shared section helper

- [x] 2.1 Add `category_ids: number[]` to the `Store` type and optional `category_ids?: number[]` to `UpdateStorePayload` in `app/src/types/index.ts`. Verify `npm run tsc` passes.
- [x] 2.2 Create `app/src/utils/categorySections.ts` with `orderCategories(categories, orderIds)` (ordered ids first, ignoring unknown ids, then the rest in their existing order) and `buildCategorySections(items, orderedCategories)` (drops empty sections, "Uncategorized" first, priority sort moved from `ListScreen.tsx`). Verify `npm run tsc` passes.
- [ ] 2.3 Switch `ListScreen.tsx` to `buildCategorySections(onListItems, categories)` and delete its inline grouping and `byPriority`. Verify in the simulator that the household list shows the same sections, section order, and item order as before.

## 3. App: grouped shopping list

- [ ] 3.1 In `ShoppingScreen.tsx`, look up the current store from context `stores` by `selectedStore.id`, build sections with `buildCategorySections(shoppingItems, orderCategories(categories, store.category_ids))`, and replace the `FlatList` with a `SectionList` using the same row component and `ListScreen`'s section header style. Verify in the simulator that items are grouped, "Uncategorized" is first, items within a section follow priority order, checking off an item doesn't move it, and swipe-right still opens the prompt.
- [ ] 3.2 Verify hiding the last visible item in a section removes that section, and that the empty-state message still shows when nothing is left for the store.

## 4. App: edit a store's order

- [ ] 4.1 In the Edit Store sheet (`StoresScreen.tsx`, edit mode only), add a "Category Order" field: a `NestedReorderableList` (from `react-native-reorderable-list@0.18.3`, inside a `ScrollViewContainer`, with the modal content wrapped in `GestureHandlerRootView`) listing `orderCategories(categories, store.category_ids)` with a ≡ drag handle per row, plus a "Reset to default" action, holding the working order and `orderChanged`/`orderReset` flags in modal state. Verify in the simulator that dragging by the handle and by long-press reorders the list, the sheet still scrolls, and Cancel discards the changes.
- [ ] 4.2 On Save Changes, send `category_ids` only when the order was changed: `[]` if the last action was reset, otherwise the full working list. Verify in the simulator that: renaming a default-order store leaves `category_ids` empty (check via curl); dragging "Cleaning Supplies" to the top for one store persists on reopen and doesn't affect another store; reset + save returns the store to `[]`.
- [ ] 4.3 Verify a category created after saving a custom order appears last in that store's edit sheet and in shopping mode, and that deleting a category removes it from the sheet without changing the others' order.
- [x] 4.4 Update the Shopping Mode section of `requirements.md` (grouped by category, per-store order set on the Stores tab, Uncategorized first, new categories go last, reset to default). Verify the text matches the `shopping-mode` and `store-category-order` specs.

## 5. Integration check

- [ ] 5.1 With two stores ordered differently, shop at each and verify section order matches each store; pause a trip, change that store's order, resume, and verify the new order with checked-off and hidden items unchanged. Verify `npm run tsc` passes and `openspec validate store-category-order` succeeds.

## Workflow follow-up

- Deploy the API (with migration) before publishing the app.
- Publish the app with `eas update`; no native dependencies change.
- Archive the change after it ships. `shopping-swipe-unavailable` also adds `shopping-mode`; archive it first so this change's requirements merge into the created spec.
