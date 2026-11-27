# Spec Delta

## Purpose

Defines how the app behaves while a user is shopping at a specific store: which list items appear, how they are arranged, and what actions the user can take on each item during a trip.

## ADDED Requirements

### Requirement: Shopping list is grouped by category
In shopping mode, the items shown for the selected store SHALL be grouped into sections, one per category that has at least one visible item, each headed by the category name. Items with no category SHALL be grouped under "Uncategorized".

#### Scenario: Items in two categories
- **GIVEN** "Milk" (Dairy Case) and "Apples" (Produce) are on the list for the selected store
- **WHEN** the shopping list is displayed
- **THEN** "Milk" appears under a "Dairy Case" header and "Apples" under a "Produce" header

#### Scenario: Empty categories are not shown
- **GIVEN** no visible item is in "Frozen"
- **WHEN** the shopping list is displayed
- **THEN** there is no "Frozen" section

#### Scenario: Section empties during the trip
- **GIVEN** "Ice Cream" is the only visible item in "Frozen"
- **WHEN** the user hides "Ice Cream" for the trip
- **THEN** the "Frozen" section disappears

### Requirement: Sections follow the selected store's category order
Category sections SHALL appear in the selected store's category order. The "Uncategorized" section SHALL always come first.

#### Scenario: Different order per store
- **GIVEN** "Costco" orders "Cleaning Supplies" before "Produce" and "Grocery Store" orders "Produce" before "Cleaning Supplies"
- **WHEN** the user shops at "Costco" and later at "Grocery Store" with items in both categories
- **THEN** "Cleaning Supplies" comes before "Produce" at "Costco", and "Produce" comes before "Cleaning Supplies" at "Grocery Store"

#### Scenario: Uncategorized first
- **GIVEN** "Costco" orders "Cleaning Supplies" first and "Batteries" has no category
- **WHEN** the user shops at "Costco"
- **THEN** the "Uncategorized" section with "Batteries" comes before "Cleaning Supplies"

#### Scenario: Resumed trip uses the current order
- **GIVEN** a paused trip at "Costco"
- **WHEN** the "Costco" order is changed and the user resumes the trip
- **THEN** the sections appear in the new order and checked-off and hidden items are unchanged

### Requirement: Items within a section are sorted by priority
Within each section, items SHALL be sorted by priority the same way household mode sorts them: Need Now first, then no priority, then On Sale.

#### Scenario: Priority order within a section
- **GIVEN** "Produce" contains "Bananas" (On Sale), "Apples" (no priority), and "Lettuce" (Need Now)
- **WHEN** the shopping list is displayed
- **THEN** the "Produce" section lists "Lettuce", "Apples", "Bananas" in that order

#### Scenario: Checking off does not move an item
- **WHEN** the user checks off "Apples"
- **THEN** "Apples" stays in its position, shown as crossed out
