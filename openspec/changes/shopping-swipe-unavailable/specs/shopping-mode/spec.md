# Spec Delta

## Purpose

Defines how the app behaves while a user is shopping at a specific store: which list items appear and what actions the user can take on each item during a trip.

## ADDED Requirements

### Requirement: Swipe right opens the unavailable-item prompt
In shopping mode, swiping a list item row to the right SHALL open a prompt asking why the item can't be bought here. The prompt SHALL name the item and the current store.

#### Scenario: Swipe on a store-tagged item
- **GIVEN** the user is shopping at "Whole Foods" and "Oat Milk" is tagged with "Whole Foods"
- **WHEN** the user swipes the "Oat Milk" row to the right
- **THEN** a prompt appears with the options "Out of stock (this trip)", "No longer at this store", and "Cancel"

#### Scenario: Swipe on an untagged item
- **GIVEN** the user is shopping at "Whole Foods" and "Batteries" has no store tags
- **WHEN** the user swipes the "Batteries" row to the right
- **THEN** a prompt appears with only "Out of stock (this trip)" and "Cancel"

#### Scenario: Cancel
- **WHEN** the user swipes an item right and chooses "Cancel"
- **THEN** the row returns to its resting position and the item, its store tags, and its checked state are unchanged

### Requirement: Out of stock hides the item for the current trip
Choosing "Out of stock (this trip)" SHALL hide the item for the rest of the current trip without changing its store tags or removing it from the list. The hidden state SHALL be saved with the trip, so it persists when the trip is paused and resumed.

#### Scenario: Hide for this trip
- **WHEN** the user chooses "Out of stock (this trip)" for "Oat Milk"
- **THEN** "Oat Milk" disappears from the shopping list, remains on the household list, and keeps its "Whole Foods" tag

#### Scenario: Hidden state survives pause and resume
- **GIVEN** the user hid "Oat Milk" as out of stock
- **WHEN** the user leaves shopping mode and later resumes that trip
- **THEN** "Oat Milk" is still hidden

#### Scenario: Next trip shows the item again
- **GIVEN** the user hid "Oat Milk" as out of stock and tapped Done Shopping
- **WHEN** the user starts a new trip at "Whole Foods"
- **THEN** "Oat Milk" appears on the shopping list

### Requirement: No longer at this store removes the store tag
Choosing "No longer at this store" SHALL remove the current store from the item's store tags and save the change to the server immediately. The item SHALL be hidden for the rest of the current trip and stay on the household list. The item's other store tags SHALL NOT change.

#### Scenario: Remove one of several stores
- **GIVEN** "Oat Milk" is tagged with "Whole Foods" and "Rainbow"
- **WHEN** the user, shopping at "Whole Foods", chooses "No longer at this store"
- **THEN** "Oat Milk" is tagged only with "Rainbow", disappears from the current shopping list, and remains on the household list

#### Scenario: Remove the item's only store
- **GIVEN** "Oat Milk" is tagged only with "Whole Foods"
- **WHEN** the user, shopping at "Whole Foods", chooses "No longer at this store"
- **THEN** "Oat Milk" has no store tags and stays hidden for the rest of this trip, even though untagged items normally appear at every store

#### Scenario: Change is visible to the household
- **WHEN** the user removes "Whole Foods" from "Oat Milk" during a trip
- **THEN** editing "Oat Milk" from the household list shows that "Whole Foods" is no longer selected

#### Scenario: Server update fails
- **WHEN** the user chooses "No longer at this store" and the server request fails
- **THEN** the app shows an error, the item's store tags are unchanged, and the item stays visible on the shopping list

### Requirement: Hiding a checked-off item unchecks it
When an item that is checked off as purchased is hidden by either option, it SHALL no longer count as purchased for the trip.

#### Scenario: Swipe a checked item
- **GIVEN** "Oat Milk" is checked off
- **WHEN** the user swipes it right and chooses either hide option
- **THEN** "Oat Milk" is hidden, the Done Shopping count no longer includes it, and Done Shopping does not take it off the list

### Requirement: Long-press does not hide items in shopping mode
Long-pressing an item row in shopping mode SHALL NOT hide the item or open a prompt. The on-screen hint SHALL direct users to swipe right.

#### Scenario: Long-press an item
- **WHEN** the user long-presses an item row in shopping mode
- **THEN** no prompt appears and the item stays visible

#### Scenario: Hint text
- **WHEN** the shopping list is displayed
- **THEN** the hint reads "Tap to check off · Swipe right for options"
