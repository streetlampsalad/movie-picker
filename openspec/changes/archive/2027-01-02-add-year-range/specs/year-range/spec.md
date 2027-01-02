# Choosing release years

## Purpose

Limiting what is suggested to the release years the two people are in the mood for.

## ADDED Requirements

### Requirement: One year range for both people

The system SHALL let either person set the earliest and latest release year while picking, SHALL show
the same range on both phones, and SHALL start each session with any year.

Source: Jack's first test feedback. One shared range, set while picking, is a small default.

Each end is "Any" or a year from 1920 to the current one. Setting one end past the other moves the
other to match.

#### Scenario: Any year to start with

- **WHEN** a new session reaches picking
- **THEN** both ends of the range say "Any" on both phones

#### Scenario: Set on one phone

- **WHEN** Alex sets the range to 2000 to 2010
- **THEN** Sam's phone shows 2000 to 2010 without reloading

#### Scenario: Ends that would cross

- **WHEN** the range is 2000 to 2010 and Sam sets the earliest year to 2015
- **THEN** the range is 2015 to 2015

#### Scenario: Changed after one person has finished

- **WHEN** Alex has finished picking and Sam changes the range
- **THEN** Alex's waiting screen shows the new range, with a way to change it

### Requirement: Suggestions stay within the range

The system SHALL suggest only movies released within the range, both end years included.

Source: Jack's first test feedback.

This covers movies TMDB recommends from added movies too. A movie's year is that of its first
release, as its card shows, even if it reached Australia later.

#### Scenario: Both ends set

- **WHEN** the range is 2000 to 2010 and a batch is prepared
- **THEN** every movie in it was released from 2000 to 2010

#### Scenario: One end open

- **WHEN** the earliest year is 2000 and the latest is "Any"
- **THEN** no movie released before 2000 is suggested

#### Scenario: Recommended movie outside the range

- **WHEN** the range is 2000 to 2010 and TMDB recommends a 1965 movie from an added one
- **THEN** the 1965 movie is not suggested

#### Scenario: Changed between batches

- **WHEN** a batch has no match and the range is changed before the next one
- **THEN** the next batch follows the new range

### Requirement: Named movies are not limited by year

The system SHALL put a "Want to watch" movie in the batch, and show it in search, whatever its year.

Source: small default, as for the quality floor.

#### Scenario: Wanted movie outside the range

- **WHEN** the range is 2000 to 2010 and Alex wants to watch a 1965 movie
- **THEN** it is in the batch

#### Scenario: Searching outside the range

- **WHEN** the range is 2000 to 2010 and Alex searches for a 1965 movie
- **THEN** it is found and can be added
