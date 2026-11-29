# Tasks

## 1. Refill empty descriptor lists

- [x] 1.1 Add `Household#ensure_default_descriptors!` (no-op when any descriptor exists, else `descriptors.insert_all` of `DEFAULT_DESCRIPTORS` with timestamps) and `Household#descriptor_words`. Verify in `bin/rails runner`, inside a rolled-back transaction, that a household with no descriptors gets all defaults, a household with only "roasted" is unchanged, and calling it twice inserts no duplicates.
- [x] 1.2 Use `household.descriptor_words` in `Item#canonicalize_name`. Verify in `bin/rails runner` (rolled back) that creating "Frozen spinach" in a household with no descriptors saves "Spinach, frozen" and leaves the defaults in place.
- [x] 1.3 Call `current_household.ensure_default_descriptors!` at the start of `DescriptorsController#index`. After `docker compose up --build -d api`, verify against a throwaway household that `GET /descriptors` returns the defaults for a household with no descriptors, and returns only "roasted" when that is the only word.
- [x] 1.4 Document the refill in the Item Names section of `requirements.md` and in the descriptors section of `api/README.md`. Verify the text matches the `name-descriptors` spec delta.

- [x] 1.5 Reject deleting a household's only descriptor in `DescriptorsController#destroy` (422, `details: ["A household must keep at least one descriptor"]`) under `current_household.with_lock`. After rebuilding, verify against a throwaway household that deleting the only descriptor returns 422 and leaves it in place, and that deleting the last two descriptors concurrently yields one 200 and one 422.
- [x] 1.6 Update `requirements.md` and `api/README.md` to say the last descriptor can't be deleted. Verify the text matches the spec delta.

## Workflow follow-up

- Deploy the API; no app release is needed.
- Archive after `dedupe-item-names`, which creates the `name-descriptors` spec this change adds to.
