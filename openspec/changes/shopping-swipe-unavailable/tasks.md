# Tasks

## 1. Gesture library setup

- [x] 1.1 In `app/`, run `npx expo install react-native-gesture-handler react-native-reanimated`. Verify both appear in `package.json` at SDK 54-compatible versions and that `npx expo-doctor` reports no version mismatches.
- [x] 1.2 Wrap the root view in `app/App.tsx` with `GestureHandlerRootView` (style `flex: 1`). Verify `npm run tsc` passes.
- [x] 1.3 Rebuild the dev client (`npm run ios`). Verify the app launches in the simulator and the household list and shopping screens work as before.

## 2. API: partial item updates

- [x] 2.1 Against the local API (`docker compose up`), `curl -X PUT .../items/:id` with JSON body `{"store_ids": []}` on an item with one store. Verify the response shows `stores: []`. If Rails turns the empty array into `nil` and leaves the tags unchanged, fix `ItemsController#update` so an explicitly present empty `store_ids` clears the tags, then re-run the curl to confirm.
- [x] 2.2 Route `PATCH /api/v1/households/:household_id/items/:id` to a new `ItemsController#partial_update` that changes only the fields present: item attributes are optional (no `item` key required), and `store_ids` replaces the item's stores only when the key is present (`[]` clears them). PUT keeps its current behavior. After `docker compose up --build -d api`, verify with curl on a throwaway item that PATCH `{"store_ids":[]}` returns 200 with `stores: []`, PATCH `{"name":"x"}` leaves stores unchanged, and PUT `{"store_ids":[1]}` still returns 400.
- [x] 2.3 Add a `patch` helper to `app/src/api/client.ts`, a `patchItem` function to `app/src/api/items.ts`, and a `patchItem` method on `HouseholdContext` that updates the shared `items` state the same way `updateItem` does. Verify `npm run tsc` passes.
- [x] 2.4 Document the PATCH endpoint (partial semantics, `store_ids` handling) in `api/README.md` next to the existing item endpoints. Verify the documented request matches the curl from 2.2.

## 3. Swipe action in shopping mode

- [x] 3.1 In `ShoppingScreen.tsx`, wrap each item row in `ReanimatedSwipeable` with a left action panel labeled "Not here". Keep tap-to-toggle on the inner `TouchableOpacity`. Verify in the simulator that the row reveals the panel on a right swipe and that vertical scrolling still works.
- [x] 3.2 Add a `hideForTrip(itemId)` helper that adds the id to `hiddenIds` and removes it from `purchasedIds`. Verify that checking off an item and then hiding it lowers the Done Shopping count.
- [x] 3.3 On swipe open, show an `Alert` naming the item and store. Offer "Out of stock (this trip)", "No longer at this store" (only when `item.stores.length > 0`), and "Cancel". Close the swipeable after any choice. Verify in the simulator that a tagged item shows three options, an untagged item shows two, and Cancel snaps the row back with no change.
- [x] 3.4 Make "Out of stock (this trip)" call `hideForTrip`. Verify the item disappears, stays hidden after leaving and resuming the trip, and reappears on a new trip after Done Shopping.
- [x] 3.5 Make "No longer at this store" call `patchItem(item.id, { store_ids: <remaining> })`, then `hideForTrip` only if the call succeeds, and show an error `Alert` if it fails. Verify the following in the simulator:
  - An item with two stores keeps only the other store when you open it in the item editor.
  - An item with a single store ends up untagged and stays hidden for the trip.
  - With the API stopped, the item stays visible and an error appears.
- [x] 3.6 Remove `onLongPress`, `delayLongPress`, and `handleLongPress`, and change the hint to "Tap to check off · Swipe right for options". Verify that a long-press opens no prompt and that `npm run tsc` passes.
- [x] 3.7 Update the Shopping Mode section of `requirements.md` to replace the long-press bullet with the swipe behavior (both options, untagged-item case). Verify the text matches the `shopping-mode` spec.

## 4. Release prep

- [x] 4.1 Bump `expo.version` in `app/app.json` (for example, 1.0.0 → 1.1.0) so the `appVersion` runtime policy keeps this bundle away from older binaries. Verify `npx expo config --type public | grep version` shows the new version.

## Workflow follow-up

- Build and submit with `eas build --platform ios --profile production` and `eas submit --platform ios --latest`. This needs a new binary; `eas update` alone is not enough.
- Archive the change after it ships.
