# Spec Delta

## Purpose

Defines how item names are compared, written, and searched within a household, so that the same product is stored as one item no matter how its name is capitalized, spaced, or ordered.

## ADDED Requirements

### Requirement: Item names match ignoring case, spacing, and word order
Two item names in the same household SHALL be treated as the same item when they contain the same words, ignoring letter case, leading/trailing and repeated whitespace, commas, and word order. Matching SHALL NOT depend on the household's descriptor list.

#### Scenario: Different case and spacing
- **GIVEN** a household has an item "Spinach, frozen"
- **WHEN** "  frozen   SPINACH " is compared with it
- **THEN** the names match

#### Scenario: Different word order without a comma
- **GIVEN** a household has an item "Peanut butter"
- **WHEN** "butter peanut" is compared with it
- **THEN** the names match

#### Scenario: Different words do not match
- **GIVEN** a household has an item "Spinach, frozen"
- **WHEN** "Spinach" is compared with it
- **THEN** the names do not match

#### Scenario: Matching is per household
- **GIVEN** household A has an item "Spinach, frozen"
- **WHEN** household B adds "Frozen spinach"
- **THEN** household B gets its own new item

### Requirement: New and renamed item names are saved in canonical form
When an item is created or renamed, its name SHALL be saved in canonical form: whitespace collapsed; the non-descriptor words first, in the order typed, with the first letter capitalized; then, if any descriptor words were present, a comma and space followed by the descriptor words in lowercase, alphabetically, separated by ", ". If every word is a descriptor, or none is, the name SHALL be saved as typed, with whitespace collapsed and the first letter capitalized.

#### Scenario: Descriptor moved after a comma
- **GIVEN** "frozen" is in the household's descriptor list
- **WHEN** the user adds "Frozen spinach"
- **THEN** the item is saved as "Spinach, frozen"

#### Scenario: Several descriptors
- **GIVEN** "frozen" and "organic" are in the descriptor list
- **WHEN** the user adds "organic Frozen spinach"
- **THEN** the item is saved as "Spinach, frozen, organic"

#### Scenario: No descriptors
- **WHEN** the user adds "peanut   butter"
- **THEN** the item is saved as "Peanut butter"

#### Scenario: Only descriptors
- **GIVEN** "frozen" is in the descriptor list
- **WHEN** the user adds "frozen"
- **THEN** the item is saved as "Frozen"

#### Scenario: Already canonical
- **WHEN** the user adds "Spinach, frozen"
- **THEN** the item is saved as "Spinach, frozen"

### Requirement: Adding a matching name reuses the existing item
When a user adds an item whose name matches an existing item in the household, the system SHALL NOT create a new item. It SHALL put the existing item on the list, leave its name, category, notes, priority, and store tags unchanged, and return it with HTTP 200. A non-matching name SHALL create a new item and return HTTP 201.

#### Scenario: Re-add an item that is off the list
- **GIVEN** "Spinach, frozen" exists, is not on the list, has category "Frozen" and store "Whole Foods"
- **WHEN** the user adds "frozen spinach"
- **THEN** the response is 200 with the "Spinach, frozen" item, it is on the list, its category and store are unchanged, and the household still has one spinach item

#### Scenario: Add an item already on the list
- **GIVEN** "Spinach, frozen" is already on the list
- **WHEN** the user adds "Spinach frozen"
- **THEN** the response is 200 with that item, and the list shows it once

#### Scenario: Existing duplicates
- **GIVEN** a household already has two items whose names match "frozen spinach", created before this change
- **WHEN** the user adds "frozen spinach"
- **THEN** the oldest of those items goes back on the list and no new item is created

#### Scenario: Voice or MQTT add
- **GIVEN** "Spinach, frozen" exists
- **WHEN** an MQTT "add" message arrives with item "Frozen Spinach"
- **THEN** the existing item goes back on the list and no new item is created

### Requirement: Renaming to another item's name is rejected
Renaming an item to a name that matches a different item in the same household SHALL fail with HTTP 422 and an error naming the existing item, and SHALL leave the item unchanged. Renaming an item to a variant of its own name SHALL succeed and save the canonical form.

#### Scenario: Rename collides
- **GIVEN** a household has "Spinach, frozen" and "Spinach"
- **WHEN** the user renames "Spinach" to "frozen spinach"
- **THEN** the response is 422, the error mentions "Spinach, frozen", and "Spinach" keeps its name

#### Scenario: Rename to a variant of itself
- **GIVEN** an item "Spinach, frozen"
- **WHEN** the user renames it to "Frozen Spinach"
- **THEN** the rename succeeds and the name stays "Spinach, frozen"

### Requirement: Item search matches every query word in any order
Item search (autocomplete) SHALL return items whose name contains every whitespace- or comma-separated word of the query, in any order, ignoring case. A query word matches if it appears anywhere in the name, so partial words match. A query with no words SHALL be treated as no filter.

#### Scenario: Reversed partial query
- **GIVEN** an item "Spinach, frozen"
- **WHEN** the user searches "froz spin"
- **THEN** "Spinach, frozen" is in the results

#### Scenario: Extra spaces and case
- **GIVEN** an item "Peanut butter"
- **WHEN** the user searches "  PEANUT    but "
- **THEN** "Peanut butter" is in the results

#### Scenario: Every word must match
- **GIVEN** items "Spinach, frozen" and "Peas, frozen"
- **WHEN** the user searches "frozen spin"
- **THEN** only "Spinach, frozen" is returned

### Requirement: Existing item names are not changed
Applying this change SHALL NOT rename or merge items that already exist. Existing items SHALL take part in matching and search under their current names.

#### Scenario: Legacy name kept
- **GIVEN** an item "Frozen spinach" created before this change
- **WHEN** the change is deployed
- **THEN** the item is still named "Frozen spinach"
- **AND** adding "spinach, frozen" reuses it
