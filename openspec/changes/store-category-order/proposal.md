# Proposal

## Why

Each store has its own layout. At Costco, "Household" might be the first aisle you hit; at the grocery store it might be "Bulk". Today shopping mode shows one flat list in name order, with no category grouping at all, so shoppers scroll back and forth to find what's in the aisle they're standing in. Letting each store keep its own category order makes the list match the walk through the store.

## What Changes

- Shopping mode groups list items into category sections, like household mode does. Within a section, items sort by priority (Need Now, then none, then On Sale), the same as household mode.
- Each store can have its own category order. Shopping mode shows sections in the selected store's order.
- A store with no custom order uses the household's default order, the same order household mode uses.
- The "Uncategorized" section stays first in shopping mode, as it does in household mode. It is not part of a store's custom order.
- Categories missing from a store's custom order (for example, categories created after the order was saved) appear after the ordered ones, in the default order.
- Deleting a category removes it from every store's order. Deleting a store deletes its order.
- The Edit Store sheet gets a "Category Order" section where the user drags categories into order, plus a "Reset to default" action. The order saves with the store's Save Changes button.
- The order is saved on the server, so everyone in the household sees the same order for a store.

## Capabilities

### New Capabilities
- `store-category-order`: Each store's saved category order: how it is set, reset, and kept consistent when categories or stores change.
- `shopping-mode`: Adds requirements for grouping the shopping list into category sections in the selected store's order. The unarchived `shopping-swipe-unavailable` change also introduces this capability; neither is under `openspec/specs/` yet, so both add requirements as ADDED.

### Modified Capabilities
<!-- None: no main specs exist yet. -->

## Impact

- **API**: new `store_categories` table (`store_id`, `category_id`, `position`). `GET /stores` and the store JSON include `category_ids` in order. `PUT /stores/:id` accepts an optional `category_ids` array that replaces the store's order (`[]` resets it to the default). New associations on `Store` and `Category`.
- **App**: `ShoppingScreen.tsx` switches from `FlatList` to a `SectionList` grouped by category; `StoresScreen.tsx` adds the reorder UI to the edit sheet; the `Store` type and `UpdateStorePayload` gain `category_ids`. The default-order and grouping logic in `ListScreen.tsx` moves into a shared helper.
- **Dependencies**: adds `react-native-reorderable-list` (pure JS, built on the `react-native-gesture-handler` and `react-native-reanimated` the app already has).
- **Release**: no new native code, so it can ship as an OTA update. Deploy the API (with its migration) before the app.
- **Docs**: add the per-store category order to the Shopping Mode section of `requirements.md` and the stores endpoint changes to `api/README.md`.
