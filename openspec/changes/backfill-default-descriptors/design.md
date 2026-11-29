# Design

## Context

`Household::DEFAULT_DESCRIPTORS` and `seed_defaults!` add the defaults at household creation, and the `create_descriptors` migration backfilled households that existed at deploy. The descriptor list is read in two places: `DescriptorsController#index` and `Item#canonicalize_name` (`household.descriptors.pluck(:word)`), which every item write path goes through. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One method decides "empty → insert defaults", used by both read paths.
- Safe under concurrent requests for the same household.

**Non-Goals:**
- Supporting a deliberately empty list (the last delete is rejected instead).
- Topping up a partial list with missing defaults.
- Refilling categories or stores.

## Decisions

### `Household#descriptor_words` and `#ensure_default_descriptors!`
`ensure_default_descriptors!` returns early when `descriptors.exists?`; otherwise it calls `descriptors.insert_all` with the default words. `descriptor_words` calls it, then returns `descriptors.pluck(:word)`. `Item#canonicalize_name` uses `household.descriptor_words`, and `DescriptorsController#index` calls `ensure_default_descriptors!` before querying.

- `insert_all` compiles to `INSERT ... ON CONFLICT DO NOTHING` on Postgres, so two requests racing on an empty household don't fail on the `[household_id, word]` unique index; whichever loses inserts nothing.
- `insert_all` skips model validations and callbacks. The defaults are already lowercase single words, so `normalize_word` and the format rule have nothing to do.
- *Alternative*: a `has_many` extension or an `after_destroy` hook on `Descriptor` that re-seeds when the last one is deleted. Rejected: it covers only deletes, not households that never got defaults.
- *Alternative*: refill in the app when the list comes back empty. Rejected: canonicalization happens on the server (including MQTT), which would still see an empty list.

### Deleting the last descriptor is rejected
The user asked for this after the first version let the last delete succeed and refilled later. `DescriptorsController#destroy` runs inside `current_household.with_lock` (`SELECT ... FOR UPDATE` on the household row) and returns 422 with `details: ["A household must keep at least one descriptor"]` when the count is 1 or less. The lock serializes deletes per household, so two members deleting the last two words at once can't both pass the count check. The app's existing error alert shows `details[0]`.

The refill stays: it still covers households that never got defaults (missed seeding or deploy backfill).
- *Alternative*: a `before_destroy` callback on `Descriptor`. Rejected: the count check needs the household lock to be race-free, and a model callback would also block `Household#destroy`'s `dependent: :destroy` cascade.

## Risks / Trade-offs

- [Members can't empty the list] → Accepted by the user. To turn off most canonicalization, keep one unlikely word.
- [Deletes for one household are serialized by a row lock] → Deletes are rare and the lock is held for one count and one delete.
- [An extra `EXISTS` query on every item name save] → Indexed on `household_id`, so negligible next to the existing `pluck`.
