# Design

## Context

`ShoppingScreen.tsx` keeps trip state on the client in two sets, `purchasedIds` and `hiddenIds`. A debounced `pauseTrip` saves both to `shopping_trip_items` (`purchased` / `skipped`), and `endShopping` sends them when the trip finishes. The visible list is `on_list && !hidden && (untagged || tagged with selectedStore)`. Long-press opens an `Alert` that adds the item to `hiddenIds`.

Store tags live in `item_stores`. The only way to change them today is `PUT /items/:id` with `store_ids`, which replaces the whole set (`assign_stores`). `HouseholdContext.updateItem` already wraps that call and patches the shared `items` state.

The app has no gesture library and neither the app nor the API has a test suite, so verification uses `npm run tsc`, curl, and the simulator.

## Goals / Non-Goals

**Goals:**
- Swipe right on a row opens a prompt, and the row snaps back whatever the user chooses.
- Reuse the existing hidden-for-trip mechanism so pause and resume work unchanged.
- No database schema changes. The only API change is the additive PATCH endpoint.

**Non-Goals:**
- Swipe-left actions, or a swipe gesture on the household list screen.
- Undoing "No longer at this store" from shopping mode. The store can be re-added from the item editor.
- Recording *why* an item was hidden. Both options save as `skipped`.

## Decisions

### Gesture: `ReanimatedSwipeable` from react-native-gesture-handler
The user chose this. It gives native-quality swipe tracking and coexists with `FlatList` scrolling. Setup: install with `npx expo install react-native-gesture-handler react-native-reanimated` so the versions match SDK 54. Wrap the app root in `GestureHandlerRootView`. Confirm the reanimated Babel plugin follows SDK 54 conventions (`babel-preset-expo` adds it automatically on SDK 50+, so no `babel.config.js` should be needed). Render a left action panel (revealed by swiping right) labeled "Not here". On `onSwipeableOpen('left')`, show the prompt and call `swipeableRef.close()` once the user chooses.
- *Alternative considered*: `PanResponder` + `Animated`, which would keep OTA updates possible. Rejected by the user in favor of the more robust library.

### Prompt: `Alert.alert` with 2 or 3 buttons
This matches the existing long-press prompt and the rest of the app, with no new UI component. The button set depends on `item.stores.length > 0`. On iOS, Alert supports more than two buttons in a vertical stack. On Android, Alert allows at most three buttons, and three is exactly the most this prompt uses.
- *Alternative*: an action sheet (`ActionSheetIOS` or a custom one). It would look more native on iOS but needs a separate Android path, so it isn't worth it here.

### Store removal: new `PATCH` with only the remaining `store_ids`
Implementation found that `PUT /items/:id` returns 400 for a body with only `store_ids`. `item_params` calls `params.require(:item)`, and Rails' params wrapper creates `item` only when the body includes item attributes. Both PUT and PATCH route to `#update` today, so PATCH fails the same way.

Decision (user's choice): route `PATCH /items/:id` to a new `ItemsController#partial_update` that changes only the fields sent:
- Item attributes come from `params.fetch(:item, {}).permit(...)`, so the `item` key is optional.
- `store_ids` replaces the stores only when `params.key?(:store_ids)`, and `[]` clears them. This was confirmed in 2.1: Rails keeps a JSON `[]` as `[]`.
- It sets `updated_by_user` like PUT does and returns the same item JSON.

PUT stays as it is, so the item editor is unaffected.

The client computes `item.stores.filter(s => s.store_id !== selectedStore.id).map(s => s.store_id)` and calls a new `HouseholdContext.patchItem(item.id, { store_ids })`. That updates the shared `items` state like `updateItem`, so the list screen and item editor reflect the change right away.
- *Alternative*: make `#update` itself accept a missing `item` key. That's one line, but it changes PUT in place and doesn't give PATCH its own partial-update contract.
- *Alternative*: have the client resend `name` with `store_ids`. That needs no API change, but it resends a field it isn't changing and could undo another member's rename made at the same moment.
- *Alternative*: `DELETE /items/:id/stores/:store_id`. It's atomic per store, but it's a narrower endpoint than a general partial update.

### Always add to `hiddenIds` after either choice
"No longer at this store" also adds the item to `hiddenIds`. Otherwise, removing the item's only store would make it untagged, and the filter would show it again right away. Hiding also deletes the id from `purchasedIds`. This satisfies the uncheck requirement and stops `endShopping` from taking a hidden item off the list.

### Order of operations for store removal
Wait for `updateItem` to finish, then hide. If the call fails, show an `Alert` error and leave the item visible. The global `ApiErrorToast` also fires, which is acceptable. The item doesn't disappear before the save succeeds, so a failed save never leaves it hidden while the server still has the old tags.

### Remove long-press
Drop `onLongPress`/`delayLongPress` and `handleLongPress` from the row, and update the hint text. Tap-to-toggle stays on `TouchableOpacity` inside the swipeable.

## Risks / Trade-offs

- [Native dependency: older binaries could get an OTA bundle that imports gesture-handler and crash] → Bump `expo.version` in `app.json` (for example to 1.1.0). With `runtimeVersion.policy: appVersion`, the update then targets only the new binary. Ship with `eas build` + `eas submit`.
- [Swipe conflicts with iOS back-swipe from the left edge] → The native-stack back gesture works only from the screen edge. Rows start their swipe anywhere on the row, so set a reasonable `leftThreshold` (about 80) and test in the simulator.
- [Accidental swipes while scrolling] → `ReanimatedSwipeable` uses activation offsets, and the prompt with Cancel is the safeguard. Nothing changes without a deliberate choice.
- [Full-replace `store_ids` races with a concurrent edit by another member] → Accepted. The window is about a second, and the item editor shows the result.
- [Users who learned long-press lose it] → The hint text tells them about the swipe, and `requirements.md` is updated.

## Migration Plan

1. Deploy the API first. The PATCH endpoint is additive, and older app binaries only use PUT, so this is safe to ship ahead of the app.
2. Land the app change with the version bump.
3. `eas build --platform ios --profile production`, then `eas submit`.
4. Rollback: ship the previous binary. The PATCH endpoint can stay, since nothing old depends on its absence. There is no data migration.
