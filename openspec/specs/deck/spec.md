# deck Specification

## Purpose

Which movies are offered to both people, and in what order.

## Requirements

### Requirement: Both phones get the same batch

The system SHALL give both people the same movies in the same order, in a batch of the session's batch size.

Source: brief.

#### Scenario: Comparing phones

- **WHEN** a batch of 10 starts
- **THEN** both phones show the same 10 movies in the same order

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

### Requirement: Suggestions meet a quality floor

The system SHALL suggest only movies with at least 200 votes, a TMDB score of at least 6.0, a release at least 90 days ago, a poster and a description, and SHALL NOT show adult titles.

Source: C9.

A movie a person added as "Want to watch" is exempt, as set out in the movie search rules.

#### Scenario: Too new or too little known

- **WHEN** a matching movie was released 30 days ago or has 50 votes
- **THEN** it is not suggested

### Requirement: Equal matches are picked at random

The system SHALL choose at random among movies that match equally well, rather than always taking the most popular.

Source: C5.

#### Scenario: Two sessions with the same picks

- **WHEN** two sessions have the same picks, many equally good matches and different random seeds
- **THEN** their first batches are not identical

### Requirement: No movie repeats in a session

The system SHALL NOT put a movie in a second batch of the same session.

Source: small default.

#### Scenario: Second batch

- **WHEN** a second batch is prepared
- **THEN** none of its movies were in the first

### Requirement: Running out of movies

The system SHALL offer a shorter batch when fewer movies remain than the batch size, and SHALL ask the people to change their picks when none remain, keeping the session.

Source: small default.

#### Scenario: A few left

- **WHEN** only 6 unshown movies match and the batch size is 10
- **THEN** the batch has 6 movies and progress counts up to 6

#### Scenario: None left

- **WHEN** no unshown movie matches
- **THEN** both phones say there are no more movies for these picks and offer to change them
