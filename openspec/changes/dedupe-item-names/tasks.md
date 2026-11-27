# Tasks

## 1. Name normalization core (API)

- [x] 1.1 Add `api/app/services/item_name.rb` with `ItemName.key(name)`, `ItemName.tokens(query)`, and `ItemName.canonicalize(name, descriptor_words)` per design §1–2. Verify with `docker compose exec api bin/rails runner` that `key("Spinach, frozen") == key("  frozen  SPINACH ")`, `canonicalize("organic Frozen spinach", %w[frozen organic]) == "Spinach, frozen, organic"`, `canonicalize("peanut   butter", %w[frozen]) == "Peanut butter"`, `canonicalize("frozen", %w[frozen]) == "Frozen"`, and `canonicalize("Spinach, frozen", %w[frozen]) == "Spinach, frozen"`.
- [x] 1.2 Create migration A: add `items.name_key`, backfill it with `update_column(:name_key, ItemName.key(name))`, set it `null: false`, and add the index on `[household_id, name_key]`. Verify that `bin/rails db:migrate` succeeds, that `Item.where(name_key: nil).count == 0`, that `db/schema.rb` shows the column and index, that no item's `name` changed (compare `Item.pluck(:id, :name)` before and after), and that `db:rollback` and then `db:migrate` both run cleanly.

## 2. Descriptors (API)

- [x] 2.1 Create migration B and the `Descriptor` model (`belongs_to :household`; `has_many :descriptors, dependent: :destroy` on `Household`). Strip and downcase the word, validate the single-word format and case-insensitive per-household uniqueness, and `insert_all` the defaults for every existing household. Verify after migrating that every household has 21 descriptors, and that `Descriptor.create(household:, word: "FROZEN")` and `word: "extra virgin"` are both invalid with the expected messages.
- [x] 2.2 Add `Household::DEFAULT_DESCRIPTORS` and seed it in `seed_defaults!`. Point migration B at the same constant, or keep an inline copy with a comment. Verify that creating a household through `POST /api/v1/households` gives it all the default descriptors.
- [x] 2.3 Add `Api::V1::DescriptorsController` (index ordered by word, create, update, destroy) and `resources :descriptors` in `config/routes.rb`. Verify with curl that list, create "Roasted" (which returns `"word":"roasted"`), duplicate create (422), rename, and delete all behave per the `name-descriptors` spec.
- [x] 2.4 Document the Descriptors endpoints in `api/README.md` next to Categories. Verify the documented request bodies match the curl calls from 2.3.

## 3. Item dedupe, canonicalization, and search (API)

- [x] 3.1 In `Item`, add `before_validation` canonicalization and `name_key` recomputation when `will_save_change_to_name?`, plus the collision validation (design §3). Verify in `rails runner` that `household.items.create!(name: "Frozen spinach")` saves "Spinach, frozen", that updating only `priority` on a legacy-named item leaves its name alone, and that renaming another item to "spinach frozen" raises `RecordInvalid` with `Name matches existing item "Spinach, frozen"`.
- [x] 3.2 Add `Item.add_by_name!(household, name, attrs)` inside `household.with_lock`. It reuses the oldest matching item through `add_to_list!`, otherwise creates one, and returns `[item, created]`. Verify in `rails runner` that two calls with "Frozen spinach" and "spinach, FROZEN" return the same id, that the second returns `created == false`, and that the item's category is unchanged.
- [x] 3.3 Switch `ItemsController#create` to `add_by_name!`. Render 201 for a new item, or 200 for a reused one, in which case store assignment and incoming attributes are skipped. Set `added_by_user` only on create and `updated_by_user` on both. Verify with curl that the first POST of "Frozen spinach" returns 201 and a POST of "  spinach   frozen" returns 200 with the same id and its stores unchanged.
- [x] 3.4 Verify that the rename paths (`PUT`/`PATCH /items/:id`) return 422 with the collision message when renaming to another item's name, and 200 with the canonical name when renaming to a variant of the item's own name. Fix any error-shape differences in the existing `RecordInvalid` handling.
- [x] 3.5 Replace `Item.search` with token-AND matching on `name_key` (design §4). Verify with curl `?q=` that "froz spin" returns "Spinach, frozen", "  PEANUT    but " returns "Peanut butter", "frozen spin" leaves out "Peas, frozen", and an all-whitespace `q` returns everything.
- [x] 3.6 Switch `MqttItemHandler` to `Item.add_by_name!`. Verify by calling `MqttItemHandler.call({action: "add", item: "Frozen Spinach", household_id: <share_token>}.to_json)` in `rails runner` that it puts the existing item on the list without creating a row.
- [x] 3.7 Update the Items section of `api/README.md`: describe 200 vs 201 on POST, the canonical naming, the order-insensitive `?q=` search, and the 422 on a rename collision. Verify the text matches the `item-names` spec scenarios.

## 4. App

- [ ] 4.1 Change `HouseholdContext.addItem` to upsert by `id` (replace if present, else append). Verify in the simulator that adding "frozen spinach" when "Spinach, frozen" is already on the list leaves one row, and that adding it when it is off the list makes it reappear in its category.
- [x] 4.2 Add a `Descriptor` type, payload types, `app/src/api/descriptors.ts`, and `descriptors` state plus `loadDescriptors/addDescriptor/updateDescriptor/removeDescriptor` in `HouseholdContext`, mirroring categories. Verify that `npx tsc --noEmit` passes.
- [ ] 4.3 Add `DescriptorsScreen` (adapted from `CategoriesScreen`) and register a "Descriptors" tab (🏷️) in `MainNavigator`. Verify in the simulator that the list shows the defaults, that adding "Roasted" shows "roasted", that adding "extra virgin" shows the API error, and that delete removes the word.
- [x] 4.4 Update the Household Mode section of `requirements.md` with duplicate handling, canonical names, order-insensitive autocomplete, and the descriptor list (and add descriptors to Predefined Data). Verify the wording matches both specs.

## 5. End-to-end check

- [ ] 5.1 With the API and app running, add "Frozen spinach" from the app (it is saved as "Spinach, frozen"), then check it off and end shopping. Type "spinach fro": autocomplete suggests it. Submit "frozen  SPINACH" as a new add: the same item returns with its category and store intact, and no second item exists (`Item.where(name_key: "frozen spinach").count == 1`).

## Workflow follow-up

- Deploy the API first (migrations run through the entrypoint), then publish the app with `eas update` (JS-only change).
- Archive the change after it ships.
