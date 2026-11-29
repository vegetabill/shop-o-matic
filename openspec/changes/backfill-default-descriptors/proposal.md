# Proposal

## Why

Descriptors drive how item names are canonicalized ("Frozen spinach" → "Spinach, frozen"). A household with no descriptors silently loses that behavior. That can happen to a household that missed the deploy-time backfill or the seeding step, or one whose members deleted every word. An empty list should never happen.

## What Changes

- Whenever a household's descriptor list is empty, the server fills it with the default descriptors before using it.
- This happens when the list is fetched (`GET /descriptors`, which the Descriptors tab uses) and whenever an item name is saved (REST, MQTT, admin, seeds), since all of those canonicalize through the `Item` model.
- Deleting a household's only descriptor is rejected with an error, so members can't empty the list. A household that has at least one descriptor is never refilled.

## Capabilities

### New Capabilities
- `name-descriptors`: Adds requirements that an empty descriptor list is refilled with the defaults and that the last descriptor can't be deleted. The unarchived `dedupe-item-names` change introduces this capability; it is not under `openspec/specs/` yet, so this change adds its requirement as ADDED.

### Modified Capabilities
<!-- None: no main specs exist yet. -->

## Impact

- **API**: `Household` gets a method that inserts the defaults when the list is empty. `DescriptorsController#index` and `Item#canonicalize_name` call it. `DELETE /descriptors/:id` returns 422 for the household's only descriptor. No schema changes.
- **App**: none. The Descriptors tab already shows the API's error `details` when a delete fails.
- **Docs**: note the refill in the Item Names section of `requirements.md` and in the descriptors section of `api/README.md`.
- **Release**: API-only deploy.
