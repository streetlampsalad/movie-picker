# The deck

## MODIFIED Requirements

### Requirement: A batch reflects both people's picks

The system SHALL give one place in five of a batch, rounded down, to movies matching both people,
and SHALL share the rest equally between movies matching only one of them. A movie with two of a
person's genres SHALL rank above a movie with one. A "Want to watch" movie SHALL count toward its
adder's share.

Source: Jack's first movie night.

A movie matches a person when it has any of their genres or themes.

#### Scenario: Different picks

- **WHEN** Alex picks only Comedy, Sam picks only Thriller and plenty of movies are available
- **THEN** a batch of 10 has 2 comedy thrillers, 4 movies that are only comedies and 4 that are only
  thrillers

#### Scenario: Two genres from one person

- **WHEN** Sam picks Romance and Comedy and plenty of movies have both
- **THEN** the movies that match only Sam's picks are both romances and comedies

#### Scenario: Added movies use your own share

- **WHEN** Alex adds 4 "Want to watch" movies, Sam adds none and plenty of movies are available
- **THEN** a batch of 10 has Alex's 4, 2 that match both people and 4 that match only Sam

#### Scenario: Nothing in common

- **WHEN** no movie matches both people's picks
- **THEN** the batch is split evenly between the two people

#### Scenario: One person's movies run out

- **WHEN** not enough movies match only Alex's picks
- **THEN** more movies that match both fill Alex's places, and Sam's fill any still empty
