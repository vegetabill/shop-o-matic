# Design

## Context

- `ShoppingScreen.tsx` renders the trip as a flat `FlatList` of `shoppingItems` (on the list, not hidden, and untagged or tagged with the selected store). It uses the `items` order from `HouseholdContext`, which is name order from `GET /items`.
- `ListScreen.tsx` already groups on-list items into `SectionList` sections: categories in the order of the `categories` array (which `CategoriesController#index` returns sorted by item count desc, then name), "Uncategorized" unshifted to the front, and items sorted with `byPriority`. This is the "default order" the specs refer to.
- `stores` has only `name` and `color`. `StoresController#update` permits those two, and the Edit Store sheet in `StoresScreen.tsx` saves them with one `updateStore` call.
- Neither the app nor the API has a test suite. Verification uses `npm run tsc`, curl against `docker compose up`, and the simulator, as in earlier changes.

## Goals / Non-Goals

**Goals:**
- One shared helper builds category sections for both screens, so household and shopping mode can't drift apart.
- Store order is a single atomic replace on save, with no per-move requests.

**Non-Goals:**
- Reordering "Uncategorized", or a household-wide custom default order (the default stays the existing item-count order).
- Editing the order from inside shopping mode. Users edit it on the Stores tab.
- Per-store item ordering within a category.

## Decisions

### Data model: `store_categories` join table
Columns `store_id`, `category_id`, `position` (integer), timestamps. Unique index on `[store_id, category_id]`, index on `store_id`. Foreign keys to `stores` and `categories` with `on_delete: :cascade`, plus `has_many :store_categories, dependent: :delete_all` on both models, so deleting a category or store cleans up rows (spec: *Deleting a category or store cleans up orders*). No row for a store means "default order".

Gaps in `position` after a category delete are harmless; only relative order matters.

- *Alternative*: an integer array / jsonb `category_ids` column on `stores`. Simpler to read and write, but no foreign keys, so deleted categories would linger as stale ids and need cleanup in `Category` callbacks. Rejected for the join table's referential integrity.

### API: `category_ids` on the store resource
- `store_json` adds `category_ids`: the store's ordered category ids (`store_categories.order(:position).pluck(:category_id)`; preload in `index` to avoid N+1). Empty means default.
- `PUT /stores/:id` accepts top-level `category_ids` (outside the wrapped `store` params, like `store_ids` on items). When the key is present, the controller validates every id belongs to `current_household.categories` (else 422 with details), then in one transaction deletes the store's rows and inserts new ones with `position` = index. `[]` deletes all rows (reset). When the key is absent the order is untouched (spec: *Update without the order*). Rails keeps a JSON `[]` as `[]` (confirmed in the swipe change).
- The store `update` of name/color and the order replace run in the same transaction so a failed name validation doesn't half-save.
- `POST /stores` ignores `category_ids`; new stores start on the default order.
- *Alternative*: a separate `PUT /stores/:id/category_order` endpoint. Cleaner REST, but the edit sheet saves everything with one button, and two requests could partially fail. Rejected.

"Reset to default" saves `[]` rather than the current default list, so the store keeps following the default as item counts change (spec: *User can reset a store's order*).

### Shared ordering helper in the app
New `app/src/utils/categorySections.ts`:
- `orderCategories(categories, orderIds)`: returns `categories` reordered so ids in `orderIds` come first in that order, followed by the rest in their existing (default) order. Ids not in `categories` are ignored.
- `buildCategorySections(items, orderedCategories)`: groups into `{ title, data }` sections, drops empty ones, puts "Uncategorized" first, sorts each section with the existing priority comparator (moved here from `ListScreen.tsx`).

`ListScreen` calls `buildCategorySections(onListItems, categories)`, which keeps its behavior exactly. `ShoppingScreen` calls it with `orderCategories(categories, selectedStore.category_ids)` and renders a `SectionList` with the same row component and swipe behavior. Section headers reuse `ListScreen`'s header style.

`selectedStore` is a snapshot taken when the store is picked or a trip resumed. Look the store up from the context's `stores` by id for the order, so edits saved on another tab apply without re-picking.

### Edit Store UI: drag and drop with `react-native-reorderable-list`
The user asked for drag and drop instead of the first draft's ▲/▼ buttons. The Edit Store sheet (`StoresScreen.tsx`) gets a "Category Order" field below Color, only when editing (not on Add). It lists categories from `orderCategories(categories, store.category_ids)`; each row has a ≡ handle that starts a drag on touch, and a long-press anywhere on the row also starts one. A "Reset to default" link sets the working list to the default order and marks it as reset. The working order lives in the modal state; Save Changes sends `category_ids` (or `[]` after reset with no later moves, otherwise the full list). Cancel discards it.

- The sheet's `ScrollView` becomes the library's `ScrollViewContainer`, with a `NestedReorderableList` inside, so dragging and scrolling the sheet don't fight.
- React Native's `Modal` renders outside the app's `GestureHandlerRootView`, so the modal content gets its own `GestureHandlerRootView`; without it, gestures inside the sheet don't fire on iOS.
- Version 0.18.3, pinned. It's pure JS on top of gesture-handler and Reanimated, which the app already ships, so no native rebuild is needed.
- *Alternative*: `react-native-draggable-flatlist`. More widely used, but its last release (May 2025) predates Reanimated 4, which the app uses. Rejected.
- *Alternative*: a hand-rolled drag with gesture-handler `Pan` + Reanimated. No dependency, but means writing auto-scroll, hit-testing, and layout animation ourselves. Rejected.

### Saving the order on every save vs. only when changed
The sheet sends `category_ids` only if the user moved something or tapped reset. Otherwise renaming a default-order store would freeze today's default as a custom order.

## Risks / Trade-offs

- [Default order shifts as item counts change, so a store on the default order can reshuffle between trips] → This already happens in household mode; users who care set a custom order, which is stable.
- [Two members edit the same store's order at once; last save wins] → Acceptable for a household app; same as name/color today.
- [Older app builds ignore `category_ids` and never send it] → The API field is additive and optional, so old builds keep working. Deploy API first.
- [Drag inside a scrolling sheet inside a Modal is the least-tested setup for gesture libraries] → Handle starts the drag immediately so it doesn't depend on long-press timing; verify on a device as well as the simulator before release.
- [New third-party dependency] → Pure JS, actively maintained, pinned to an exact version.

## Migration Plan

1. Deploy the API with the `create_store_categories` migration. It adds an empty table, so no backfill; every store starts on the default order. Rollback: revert the deploy and drop the table (no other table changes).
2. Ship the app as an OTA update (`eas update`). The new dependency has no native code, so the existing `runtimeVersion` applies.
