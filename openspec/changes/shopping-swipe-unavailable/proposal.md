# Proposal

## Why

In shopping mode, the only way to deal with an item you can't find is a long-press that hides it for the current trip. That handles "out of stock today" but not "this store doesn't carry it". In that case the item keeps appearing at the same store on every trip until someone edits its store tags from the list screen. Long-press is also hard to discover. A swipe that asks which situation applies fixes both problems.

## What Changes

- In shopping mode, swiping an item row to the right opens a prompt with these choices:
  - **Out of stock (this trip)**: hides the item for the current trip only. It stays on the list and keeps its store tags. This is the current long-press behavior.
  - **No longer at this store**: removes the current store from the item's store tags and hides the item for the rest of the trip.
  - **Cancel**: no change, and the row snaps back.
- For items with no store tags, the prompt offers only **Out of stock (this trip)** and **Cancel**, because there is no store to remove.
- Hiding an item that was checked off unchecks it, so it isn't counted as purchased.
- **BREAKING (UX)**: Long-press no longer hides an item in shopping mode. The hint text changes from "Long press to hide" to "Swipe right for options".
- The app adds `react-native-gesture-handler` (with `react-native-reanimated`), which needs a new native binary. This feature cannot ship as an over-the-air update.

## Capabilities

### New Capabilities
- `shopping-mode`: In-store shopping behavior: which items show up for the selected store, and the per-item actions available during a trip. This change adds the swipe action and its two outcomes.

### Modified Capabilities
<!-- None: no main specs exist yet. -->

## Impact

- **App**: `app/src/screens/ShoppingScreen.tsx` (row gesture, prompt, hidden/purchased state, hint text). The app root (`app/App.tsx`) needs `GestureHandlerRootView`.
- **Dependencies**: adds `react-native-gesture-handler` and `react-native-reanimated` (native), plus Babel/plugin configuration as Expo SDK 54 requires.
- **API**: `PATCH /api/v1/households/:household_id/items/:id` becomes a partial update that changes only the fields sent, and `store_ids` alone is enough. Removing a store uses it. PUT is unchanged.
- **Release**: deploy the API before the app. The app also needs a version bump. `runtimeVersion` uses the `appVersion` policy, so older binaries won't receive the update. Ship it with an EAS build and store submission.
- **Docs**: the Shopping Mode section of `requirements.md` describes long-press. Update it to describe the swipe.
