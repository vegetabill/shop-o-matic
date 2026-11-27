# Spec Delta

## Purpose

Lets each store keep its own order of the household's categories, so the shopping list can follow the store's layout. Covers how the order is set, reset, shared, and kept consistent when categories or stores change.

## ADDED Requirements

### Requirement: Store has a default category order
A store with no saved category order SHALL use the household's default category order: the order household mode uses for its category sections.

#### Scenario: New store
- **WHEN** the user creates a store named "Costco" and opens its edit sheet
- **THEN** the Category Order section lists every household category in the default order

### Requirement: User can set a store's category order
The Edit Store sheet SHALL list every household category and let the user drag each one to a new position. Saving the store SHALL save the order shown. Cancelling SHALL discard order changes.

#### Scenario: Move a category to the top
- **GIVEN** "Costco" uses the default order and "Cleaning Supplies" is near the bottom
- **WHEN** the user drags "Cleaning Supplies" to the top and taps Save Changes
- **THEN** reopening the "Costco" edit sheet shows "Cleaning Supplies" first and the other categories in their previous relative order

#### Scenario: Cancel discards order changes
- **WHEN** the user drags categories into a new order in the "Costco" edit sheet and taps Cancel
- **THEN** reopening the sheet shows the order as it was before

#### Scenario: Drag to the middle
- **GIVEN** the order is "Produce", "Frozen", "Bakery", "Snacks"
- **WHEN** the user drags "Snacks" between "Produce" and "Frozen"
- **THEN** the list shows "Produce", "Snacks", "Frozen", "Bakery"

### Requirement: Each store's order is independent
Changing one store's category order SHALL NOT change any other store's order.

#### Scenario: Two stores, two orders
- **GIVEN** "Costco" has "Cleaning Supplies" first
- **WHEN** the user drags "Produce" to the top for "Grocery Store"
- **THEN** "Costco" still has "Cleaning Supplies" first and "Grocery Store" has "Produce" first

### Requirement: Order is shared across the household
A store's category order SHALL be saved on the server so every household member sees the same order for that store.

#### Scenario: Another member sees the order
- **GIVEN** one member saved "Costco" with "Cleaning Supplies" first
- **WHEN** another member of the household opens shopping mode at "Costco"
- **THEN** "Cleaning Supplies" is the first category section for that member too

### Requirement: User can reset a store's order
The Edit Store sheet SHALL offer "Reset to default", which shows the default order. Saving the store after a reset SHALL make it use the default order again, including future changes to the default order.

#### Scenario: Reset and save
- **GIVEN** "Costco" has a custom order
- **WHEN** the user taps "Reset to default" and then Save Changes
- **THEN** "Costco" uses the default category order

### Requirement: Categories not in a store's order go last
A category that is not part of a store's saved order, such as one created after the order was saved, SHALL appear after the ordered categories. Several such categories SHALL appear in the default order.

#### Scenario: New category after ordering
- **GIVEN** "Costco" has a saved custom order
- **WHEN** the user creates a category named "Bulk"
- **THEN** "Bulk" appears after all previously ordered categories for "Costco"

### Requirement: Deleting a category or store cleans up orders
Deleting a category SHALL remove it from every store's order without changing the relative order of the remaining categories. Deleting a store SHALL delete its order.

#### Scenario: Delete an ordered category
- **GIVEN** "Costco" has the order "Cleaning Supplies", "Frozen", "Produce"
- **WHEN** the user deletes the "Frozen" category
- **THEN** "Costco" has the order "Cleaning Supplies", "Produce"

### Requirement: Store API exposes and accepts the order
Store responses SHALL include the store's category ids in order. Updating a store SHALL accept an optional list of category ids that replaces its order; an empty list resets the store to the default order, and omitting the list leaves the order unchanged. Ids not belonging to the household SHALL be rejected.

#### Scenario: Read the order
- **GIVEN** "Costco" has a custom order
- **WHEN** a client lists the household's stores
- **THEN** the "Costco" entry includes its category ids in order

#### Scenario: Update without the order
- **GIVEN** "Costco" has a custom order
- **WHEN** a client renames "Costco" without sending category ids
- **THEN** the store is renamed and its order is unchanged

#### Scenario: Foreign category id
- **WHEN** a client updates a store with a category id from another household
- **THEN** the request fails with a validation error and the store's order is unchanged
