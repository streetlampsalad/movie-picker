# Another batch after the list

## Purpose

Carrying on to find more movies after the shared list appears.

## ADDED Requirements

### Requirement: Either person can ask for more

The system SHALL offer to find more from the shared list, and SHALL start a new batch only when both people agree. The person asking SHALL be able to cancel while waiting.

Source: the brief asks for the option to continue. Needing both is C11.

#### Scenario: Both agree

- **WHEN** Alex asks for more and Sam agrees
- **THEN** both phones show the first movie of the same new batch

#### Scenario: Both ask at once

- **WHEN** both people ask for more
- **THEN** one new batch starts

#### Scenario: Cancelled

- **WHEN** Alex asks for more and cancels before Sam answers
- **THEN** both phones show the list

#### Scenario: Declined

- **WHEN** Alex asks for more and Sam chooses to stay on the list
- **THEN** both phones show the list and Alex is told Sam wants to stay

### Requirement: The list is kept and grows

The system SHALL keep every movie already on the list and add new ones after the batch, marked as new.

Source: brief. The "new" mark is a small default.

#### Scenario: More matches

- **WHEN** an extra batch has a shared yes
- **THEN** the list shows the earlier movies and the new one marked as new

#### Scenario: No more matches

- **WHEN** an extra batch adds nothing
- **THEN** the unchanged list appears and says there were no new matches

#### Scenario: Deck runs out

- **WHEN** a person asks for more and no unshown movie matches
- **THEN** the list stays and says there are no more movies for these picks
