# Spec Delta

## Purpose

Gives each household its own editable list of descriptor words (such as "frozen" or "organic"). Item-name canonicalization uses the list to move these words after a comma.

## ADDED Requirements

### Requirement: An empty descriptor list is refilled with the defaults
Whenever a household's descriptor list is empty and the list is read or used to save an item name, the system SHALL first add the default descriptors to it. A household with at least one descriptor SHALL NOT be changed.

#### Scenario: Listing an empty household
- **GIVEN** a household with no descriptors
- **WHEN** a member opens the Descriptors tab
- **THEN** the list contains "frozen", "organic", and the other defaults

#### Scenario: Saving a name with an empty list
- **GIVEN** a household with no descriptors
- **WHEN** a member adds "Frozen spinach"
- **THEN** the item is saved as "Spinach, frozen" and the household's list contains the defaults

#### Scenario: Partial list is left alone
- **GIVEN** a household whose only descriptor is "roasted"
- **WHEN** a member opens the Descriptors tab or adds an item
- **THEN** the list contains only "roasted"

### Requirement: The last descriptor cannot be deleted
Deleting a descriptor SHALL be rejected with an error when it is the household's only descriptor, and the descriptor SHALL remain. This SHALL hold when members delete at the same time: at least one descriptor always remains.

#### Scenario: Delete the only descriptor
- **GIVEN** a household whose only descriptor is "frozen"
- **WHEN** a member deletes "frozen"
- **THEN** the delete fails with an error saying the household must keep at least one descriptor, and "frozen" is still in the list

#### Scenario: Two members delete the last two at once
- **GIVEN** a household whose descriptors are "frozen" and "organic"
- **WHEN** one member deletes "frozen" while another deletes "organic"
- **THEN** one delete succeeds, the other fails with that error, and one descriptor remains
