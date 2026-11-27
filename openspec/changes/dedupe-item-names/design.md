# Design

## Context

- `items.name` is a plain string with no uniqueness rules. `Item.search` is `name ILIKE '%q%'`.
- `ItemsController#create` always builds a new item. The app calls it from `AutocompleteInput` → `ListScreen.handleAddItem` → `HouseholdContext.addItem`. `addItem` appends the response to `items` state.
- `MqttItemHandler` already reuses by `LOWER(name) = LOWER(?)`, but nothing else does.
- Categories set the pattern for per-household lists: a `categories` table, `Household#seed_defaults!` (called from the API and admin household creation and from `db/seeds.rb`), a REST controller, `HouseholdContext` state, and a `CategoriesScreen` bottom tab.
- Existing data must not be renamed or merged (see proposal). Some households already have duplicates.
- The API has no automated test suite. Earlier changes were verified with `curl` against `docker compose` and in the simulator.

## Goals / Non-Goals

**Goals:**
- One server-side definition of "same name" that every write path uses (REST create, rename, MQTT, admin, seeds).
- Efficient indexed lookup of an existing match within a household.

**Non-Goals:**
- A database-level unique constraint on names (blocked by existing duplicates).
- Client-side canonicalization or preview. The server is the only source of truth.

## Decisions

### 1. Store a derived `name_key` column
`name_key` = the name lowercased, split on `/[\s,]+/`, blanks dropped, de-duplicated, sorted, and joined with single spaces. So "Spinach, frozen" and "Frozen  spinach" → `"frozen spinach"`. It gets a non-unique index on `[household_id, name_key]`.

- The key ignores the descriptor list. If it depended on the list, editing descriptors would change which existing items match, and the spec forbids that.
- *Alternative:* compute the key in SQL at query time (`regexp_split_to_array` + sort). This was rejected because it can't use a simple index and would duplicate the tokenizer in SQL and Ruby.
- *Alternative:* a unique index. This was rejected because existing duplicates would make the migration fail, and the user chose to leave them alone.

### 2. Canonicalize in the `Item` model, only when the name changes
`before_validation` runs when `will_save_change_to_name?` is true. It rewrites `name` to the canonical form using the household's descriptor words, then recomputes `name_key`. The logic is in a small plain-Ruby module `ItemName` (`canonicalize(name, descriptors)`, `key(name)`, `tokens(query)`) so the controller, the model, the MQTT handler, and the migration all share it.

- The callback only fires when the name changes, so legacy names stay as they are when other fields (on_list, priority) are updated.
- Base words keep the casing they were typed in, with only the first character capitalized. Lowercasing everything would mangle names like "BBQ sauce". Descriptors are lowercased and sorted alphabetically, so "organic frozen" and "frozen organic" produce the same display name.
- If every word is a descriptor, or none is, the words keep their order. This avoids output like ", frozen".

### 3. A collision validation covers renames, and create looks up first
`Item` validates that no *other* item in the household has the same `name_key`, but only when the name changes. This makes a rename that collides fail with the existing `RecordInvalid` → 422 handling in `update`/`partial_update`. The message is `Name matches existing item "<name>"`.

Create does not rely on the validation. A class method `Item.add_by_name!(household, name, attrs = {})` runs inside `household.with_lock`:
1. It looks for the oldest item with that `name_key` (`order(:id).first`, which handles existing duplicates).
2. If it finds one, it calls `add_to_list!` and returns `[item, false]`.
3. Otherwise it creates the item with `attrs` and returns `[item, true]`.

The controller renders 200 or 201 based on the second value and assigns stores only for new items. `MqttItemHandler` calls the same method.

- The household row lock serializes concurrent adds of the same name in a household. That's cheap because contention is per household and rare.
- *Alternative:* return 409 and make the client re-add the existing item. This was rejected because the user chose silent reuse, and it would take two round trips.

### 4. Token-AND search on `name_key`
`Item.search(q)` splits the query with `ItemName.tokens`. For each token it adds `name_key LIKE '%token%'` (the token is lowercased and passed through `sanitize_sql_like`), joined with AND. An empty token list means no filter. Ordering is unchanged (`order(:name)`).

- A trigram index isn't needed at household scale. The existing `household_id` index narrows the rows first.

### 5. Descriptors are modeled like Categories
- Table `descriptors(household_id, word, timestamps)` with a unique index on `[household_id, word]`.
- The model strips and downcases `word` in `before_validation` and validates presence, format `/\A[a-z0-9-]+\z/` ("must be a single word"), and case-insensitive uniqueness per household.
- `Household::DEFAULT_DESCRIPTORS` holds the spec's list. `seed_defaults!` adds them with `find_or_create_by!`.
- `Api::V1::DescriptorsController` has index (ordered by word), create, update, and destroy, under `resources :descriptors`, with JSON `{ id, word, household_id, created_at, updated_at }`.
- The app gets `api/descriptors.ts`, `Descriptor` types, `HouseholdContext` state and CRUD (mirroring categories), and a `DescriptorsScreen` adapted from `CategoriesScreen` as a fourth tab ("Descriptors", 🏷️).
- *Alternative:* put descriptors in a settings screen instead of a tab. This was rejected because the user asked for it to work "similar to categories", and Categories is a tab.

### 6. The client upserts on add
`HouseholdContext.addItem` replaces any item in state with the same `id`, or appends if none matches. Then a reused item that is already in state (off-list history or already on the list) doesn't appear twice. `AutocompleteInput` and `ListScreen` need no other changes.

## Risks / Trade-offs

- [Old app builds append the reused item and show a duplicate row until refresh] → Ship the app update right after the API deploy. Pull-to-refresh clears it. The change is JS-only, so `eas update` can deliver it.
- [A word that is sometimes part of a product name, like "whole" in "Whole wheat bread", gets moved: "Bread, wheat, whole"] → Households can delete descriptors. Matching isn't affected, so a bad canonical name doesn't cause duplicates.
- [Plurals and typos still create near-duplicates] → Out of scope. Search across all words makes them easier to spot in autocomplete.
- [Changing the key algorithm later needs a re-backfill] → `ItemName.key` is the only definition. A future change would add a migration that recomputes `name_key`.
- [The backfill can't create collisions] → `name_key` has no uniqueness rule, so legacy duplicates just share a key.

## Migration Plan

1. Migration A: add `items.name_key` (string, nullable). Backfill each item with `ItemName.key(name)` using `update_column` so no callbacks run. Then set it `null: false` and add the `[household_id, name_key]` index. `down` drops the column.
2. Migration B: create `descriptors` with its unique index. Insert the default words for every existing household with `insert_all`. `down` drops the table.
3. Deploy the API (`docker compose up --build -d api` runs migrations through the entrypoint), then publish the app update.
4. Rollback: run `bin/rails db:rollback STEP=2` and redeploy the previous API image. Names saved in canonical form stay as they are, which is harmless.
