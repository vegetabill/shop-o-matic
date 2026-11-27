# Spec Delta

## Purpose

Gives each household its own editable list of descriptor words (such as "frozen" or "organic"). Item-name canonicalization uses the list to move these words after a comma.

## ADDED Requirements

### Requirement: Households start with a default descriptor list
Each new household SHALL be created with a default descriptor list: canned, chopped, cooked, diced, dried, fresh, frozen, grated, ground, low-fat, nonfat, organic, raw, salted, shredded, sliced, smoked, sweetened, unsalted, unsweetened, whole. Households that exist when this change is deployed SHALL receive the same defaults.

#### Scenario: New household
- **WHEN** a user creates a household
- **THEN** its descriptor list contains "frozen", "organic", and the other defaults

#### Scenario: Existing household at deploy
- **GIVEN** a household created before this change
- **WHEN** the change is deployed
- **THEN** that household's descriptor list contains the defaults

### Requirement: Household members can manage descriptors
Household members SHALL be able to list, add, rename, and delete descriptors for their household, from a Descriptors tab in the app, similar to Categories. Each descriptor SHALL be a single word (letters, digits, and hyphens), stored in lowercase and unique within the household, ignoring case.

#### Scenario: Add a descriptor
- **WHEN** a member adds "Roasted"
- **THEN** the list contains "roasted"

#### Scenario: Duplicate descriptor
- **GIVEN** the list contains "frozen"
- **WHEN** a member adds "FROZEN"
- **THEN** the add fails with an error saying the descriptor already exists

#### Scenario: Multi-word descriptor rejected
- **WHEN** a member adds "extra virgin"
- **THEN** the add fails with an error saying a descriptor must be a single word

#### Scenario: Delete a descriptor
- **GIVEN** the list contains "whole"
- **WHEN** a member deletes "whole"
- **THEN** "whole" is no longer in the list

### Requirement: Descriptor changes apply only to future names
Changing the descriptor list SHALL affect only how names are canonicalized when items are later created or renamed. It SHALL NOT rename existing items and SHALL NOT change which names match.

#### Scenario: Add a descriptor after items exist
- **GIVEN** an item "Roasted peppers" and "roasted" is not a descriptor
- **WHEN** a member adds the descriptor "roasted"
- **THEN** the item is still named "Roasted peppers"
- **AND** adding "peppers roasted" reuses it

#### Scenario: New add uses the updated list
- **GIVEN** a member added the descriptor "roasted"
- **WHEN** the user adds "Roasted almonds"
- **THEN** the item is saved as "Almonds, roasted"
