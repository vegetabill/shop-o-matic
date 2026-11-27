# Proposal

## Why

Households build up duplicate items such as "Frozen spinach", "frozen  spinach", and "Spinach, frozen". These split purchase history and store tags across several rows and clutter autocomplete. Today, the add-item path in the app (`POST /items`) always creates a new row. Autocomplete uses a substring `ILIKE`, so it misses items whose words are in a different order. Only the MQTT handler checks for an existing item, and it only does a case-insensitive exact match.

## What Changes

- Item names are matched **case-, whitespace-, and word-order-insensitively**. "frozen  SPINACH", "Spinach, frozen", and "Spinach frozen" all count as the same item.
- New item names are saved in a **canonical form**. The base words come first, then a comma, then any descriptor words, in lowercase. Example: "Frozen spinach" → "Spinach, frozen".
- Each household gets a **customizable descriptor list** (frozen, canned, organic, diced, and so on). It is seeded with defaults like categories are and managed in the app on its own tab.
- Adding an item whose name matches an existing item **reuses that item**. The item goes back on the list, keeps its category, stores, and notes, and no new row is created. **BREAKING (API):** in that case `POST /items` returns `200` with the existing item instead of `201` with a new one.
- Renaming an item also canonicalizes the name. A rename is rejected (`422`) if the new name matches a different item.
- Autocomplete search matches every word of the query in any order, ignoring case and extra spaces. "spinach froz" finds "Spinach, frozen".
- MQTT/voice adds use the same matching and canonicalization.
- Existing items keep their names, and existing duplicates are not merged. They only get a hidden match key so new adds and searches can find them.

## Capabilities

### New Capabilities
- `item-names`: how item names are matched, canonicalized, searched, and deduplicated when items are created or renamed.
- `name-descriptors`: the per-household descriptor word list that drives canonicalization: default seeding and management.

### Modified Capabilities
(none: `openspec/specs/` has no specs yet)

## Impact

- **API (Rails):** new `name_key` column on `items` with a backfill migration; new `descriptors` table, model, controller, and routes; a name-normalization service; changes to `ItemsController#index/create/update/partial_update`, `Item.search`, `MqttItemHandler`, and `Household#seed_defaults!`; a data migration that seeds descriptors for existing households; `api/README.md` docs.
- **App (Expo):** `HouseholdContext.addItem` must upsert by id, because a reused item may already be in state. New descriptors API module, context state, and a `DescriptorsScreen` tab. Types updated.
- **Docs:** `requirements.md` household-mode section.
- **Out of scope:** merging or renaming existing items, plurals and spelling variants ("tomato" vs "tomatoes"), multi-word descriptors, and fuzzy matching.
