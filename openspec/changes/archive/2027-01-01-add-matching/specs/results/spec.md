# Matching and the shared list

## Purpose

What happens when a batch ends, up to the shared list of movies.

## ADDED Requirements

### Requirement: Results come at the end of a batch

The system SHALL check for shared yeses only when both people have sent the batch. A shared yes is a movie that both people said yes to, where a Super Yes counts as a yes.

Source: the brief and Jack's answers define a shared yes. Checking at the end of the batch is C1.

#### Scenario: Both send

- **WHEN** the second person sends their answers
- **THEN** both phones show the result without either person reloading

### Requirement: Batches continue until there is a shared yes

The system SHALL offer another batch, and no list, while the session has no shared yes, without revealing anyone's answers. The batch SHALL start when both people have chosen it.

Source: brief. What the screen offers is C11.

#### Scenario: No shared yes

- **WHEN** a batch ends with no shared yes
- **THEN** both phones say there is no match yet and offer the next batch or changing picks

#### Scenario: Both ready for the next batch

- **WHEN** both people choose the next batch
- **THEN** both phones show the first movie of the same new batch

#### Scenario: One person changes picks

- **WHEN** Alex chooses the next batch and Sam changes picks first
- **THEN** Alex sees that Sam is still choosing, and the new batch uses Sam's new picks

### Requirement: The shared list appears on both phones

The system SHALL show every shared yes from the session on both phones, with details available for each movie.

Source: brief.

The only other movies on the list are those a Super Yes puts there, as set out in the Super Yes rules.

#### Scenario: One match

- **WHEN** a batch ends with one movie both said yes to
- **THEN** both phones show a list containing that movie, and no movie that got one yes and one no without a Super Yes

#### Scenario: Looking at a match

- **WHEN** a person taps a movie on the list
- **THEN** its details open and closing them returns to the list

#### Scenario: Reloading on the list

- **WHEN** a phone showing the list is reloaded
- **THEN** the same list appears
