# swiping Specification

## Purpose

How a person looks at and answers the movies in a batch.

## Requirements

### Requirement: The card is mostly the poster

Each card SHALL show a large poster, the title and a short blurb, keeping the whole poster visible and no text over it.

Source: brief. Never cropping the poster is C4.

The card also shows year, runtime, Australian rating and genres (a small default). A missing fact is left out.

#### Scenario: Long description

- **WHEN** a movie's description does not fit the blurb space
- **THEN** it is cut short with a way to read more, and the whole poster is still visible

#### Scenario: Missing fact

- **WHEN** a movie has no Australian rating
- **THEN** no rating or placeholder is shown for it

### Requirement: The whole batch is ready before swiping

The system SHALL load every poster of a batch before showing its first card, so that moving to the next movie never waits for a picture. One that has not arrived after 8 seconds SHALL NOT hold the batch back any longer.

Source: Jack's request. The 8 seconds is a small default.

#### Scenario: Fast swiping never waits for a poster

- **WHEN** a person answers a batch as fast as they can tap
- **THEN** each movie's poster is there as soon as its card is

#### Scenario: A poster that is slow to load

- **WHEN** one poster in a batch does not arrive
- **THEN** the first card is shown after 8 seconds, and that poster carries on loading

### Requirement: Swipe right for yes, left for no

A sideways drag SHALL move the card with the finger and label it Yes or No, recording the answer only if released far enough or flicked.

Source: brief.

#### Scenario: Swipe right

- **WHEN** a card is dragged right by half its width and released
- **THEN** Yes is recorded and the next movie appears

#### Scenario: Swipe left

- **WHEN** a card is dragged left by half its width and released
- **THEN** No is recorded and the next movie appears

#### Scenario: Short drag

- **WHEN** a card is dragged slowly by a tenth of its width and released
- **THEN** it returns to the middle and nothing is recorded

#### Scenario: Vertical drag

- **WHEN** a card is dragged straight up or down
- **THEN** nothing is recorded

#### Scenario: First card

- **WHEN** a person sees their first card on a phone
- **THEN** a short hint shows the swipe directions once

### Requirement: Buttons do the same as swipes

The system SHALL offer No and Yes buttons under the card, so every answer can be given without swiping.

Source: C2.

#### Scenario: Answering with a button

- **WHEN** a person taps Yes
- **THEN** Yes is recorded and the next movie appears

### Requirement: Details on demand

The system SHALL open a movie's full details from the card, with a close button, and let the person answer from there.

Source: brief. What the details contain is a small default.

The details are the full description, director, main cast, TMDB score, genres and a trailer link when there is one.

#### Scenario: Reading and closing

- **WHEN** a person opens the details and closes them
- **THEN** the same movie is on screen with no answer recorded

#### Scenario: Answering from the details

- **WHEN** a person taps Yes in the details
- **THEN** the details close, Yes is recorded and the next movie appears

### Requirement: Undo within a batch

The system SHALL let a person take back their latest answer, repeatedly, back to the first movie of the current batch, until they send the batch.

Source: C2.

#### Scenario: Undo twice

- **WHEN** a person has answered three movies and taps undo twice
- **THEN** the second movie is on screen and only the first answer remains

#### Scenario: After sending

- **WHEN** a person has sent the batch
- **THEN** its answers cannot be changed

### Requirement: Progress and sending

The system SHALL show the position in the batch, and after the last movie SHALL ask the person to send their answers.

Source: C2.

#### Scenario: Last movie

- **WHEN** a person answers the last movie in a batch
- **THEN** they see a send button and can still undo

#### Scenario: Waiting for the other person

- **WHEN** Alex has sent and Sam is on movie 7 of 10
- **THEN** Alex sees that Sam is on 7 of 10

### Requirement: Answers are private

The system SHALL NOT show or send a person's answers to the other phone, except as they appear on the shared list.

Source: C1.

#### Scenario: Early shared yes

- **WHEN** both people have said yes to the second movie and have not finished the batch
- **THEN** neither phone shows anything about a match
