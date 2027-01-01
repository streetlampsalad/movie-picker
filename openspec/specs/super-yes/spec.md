# super-yes Specification

## Purpose

The one answer per person that puts a movie on the shared list.

## Requirements

### Requirement: One Super Yes each per session

The system SHALL give each person one Super Yes per session, and SHALL keep it visible but disabled once used, naming the movie it went to.

Source: brief. Keeping the button visible is a small default.

#### Scenario: Later batch

- **WHEN** Alex used the Super Yes in the first batch and the second batch starts
- **THEN** Alex's Super Yes button is disabled and names that movie

### Requirement: Super Yes is a button with a confirm step

The system SHALL record a Super Yes only after the person taps its button and confirms, and SHALL NOT offer it as a swipe.

Source: C3.

#### Scenario: Confirming

- **WHEN** a person taps Super Yes and confirms
- **THEN** it is recorded and the next movie appears

#### Scenario: Cancelling

- **WHEN** a person taps Super Yes and cancels
- **THEN** the same movie stays and the Super Yes is unused

### Requirement: Undo gives the Super Yes back

The system SHALL return the Super Yes when its answer is undone before the batch is sent.

Source: C3.

#### Scenario: Undoing a Super Yes

- **WHEN** a person undoes the answer that used their Super Yes
- **THEN** the Super Yes button is available again

### Requirement: A Super Yes counts as a yes

The system SHALL treat a Super Yes as a yes when looking for shared yeses, and SHALL flag on the list whose Super Yes each movie had.

Source: brief and Jack's answers.

#### Scenario: Super Yes and yes

- **WHEN** Alex gives a movie a Super Yes and Sam says yes
- **THEN** the list shows it flagged with Alex's Super Yes

#### Scenario: Both Super Yes the same movie

- **WHEN** both people give the same movie a Super Yes
- **THEN** it is a shared yes flagged with both Super Yeses

### Requirement: A Super Yes puts the movie on the list even after a no

The system SHALL include on the shared list a movie that got one person's Super Yes and the other person's no, flagged with whose Super Yes it was.

Source: brief.

#### Scenario: Super Yes against a no

- **WHEN** there is a shared yes and Sam said no to Alex's Super Yes movie
- **THEN** the list includes that movie flagged with Alex's Super Yes

### Requirement: A Super Yes against a no cannot end the swiping

The system SHALL keep offering batches until at least one movie has a yes or Super Yes from both people.

Source: Jack's answers.

#### Scenario: Two Super Yeses on different movies

- **WHEN** each person has given a Super Yes to a movie the other said no to and there is no shared yes
- **THEN** there is no list and another batch is offered

#### Scenario: A shared yes arrives later

- **WHEN** a later batch produces a shared yes after those two Super Yeses
- **THEN** the list has the shared yes and both Super Yes movies

### Requirement: A Super Yes stays secret until the list

The system SHALL NOT tell the other person about a Super Yes before the shared list appears.

Source: C3.

#### Scenario: Other phone during the batch

- **WHEN** Alex uses a Super Yes while Sam is swiping
- **THEN** Sam's phone shows nothing about it

### Requirement: Order of the list

The system SHALL order the list as both Super Yes, then one Super Yes and one yes, then both yes, then a Super Yes against a no.

Source: small default.

#### Scenario: One of each

- **WHEN** the list has one movie of each kind
- **THEN** they appear in that order
