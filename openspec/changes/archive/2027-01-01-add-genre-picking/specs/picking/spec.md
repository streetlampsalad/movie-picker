# Genre and theme picking

## Purpose

How each person says what they are in the mood for tonight.

## ADDED Requirements

### Requirement: Each person picks genres and themes

The system SHALL let each person select any number of genres and themes on their own phone, and SHALL show how many are selected.

Source: brief. The theme list is a small default.

The genres are TMDB's movie genres. The themes are Heist, Time travel, Time loop, True story, Based on a book, Whodunit, Spy, Courtroom, Revenge, Survival, Road trip, Coming of age, Christmas, Sport, Superhero, Space, Dystopia, Zombie, Martial arts and Australia.

#### Scenario: Selecting and deselecting

- **WHEN** Alex taps Comedy, then Heist, then Comedy again
- **THEN** only Heist is selected and the count is 1

### Requirement: At least one pick

The system SHALL NOT let a person finish picking until they have at least one pick.

Source: small default.

A pick is a genre, a theme or, once movie search exists, an added movie.

#### Scenario: Nothing picked

- **WHEN** a person has no picks
- **THEN** the done button is disabled

### Requirement: Picking ends when both are done

The system SHALL prepare the first batch only when both people have finished picking. Until then the person who finished first SHALL see who they are waiting for and be able to change their picks.

Source: the brief builds one list from both people's picks. Changing picks while waiting is a small default.

#### Scenario: First person finishes

- **WHEN** Alex finishes and Sam has not
- **THEN** Alex sees that Sam is still choosing, with a way to change picks

#### Scenario: Both finish

- **WHEN** Sam finishes after Alex
- **THEN** both phones show the first movie of the same batch

#### Scenario: Picks stay private

- **WHEN** Alex has finished picking
- **THEN** Sam's phone shows that Alex is done and not what Alex picked
