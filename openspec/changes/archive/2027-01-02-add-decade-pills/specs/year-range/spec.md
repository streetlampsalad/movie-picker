# Choosing decades

## Purpose

Limiting what is suggested to the release years the two people are in the mood for.

## REMOVED Requirements

### Requirement: One year range for both people

**Reason**: Jack's second test feedback asks for decade pills instead of two lists of years.

**Migration**: "One choice of decades for both people" replaces it.

### Requirement: Suggestions stay within the range

**Reason**: There is no longer a first and last year.

**Migration**: "Suggestions come from the chosen decades" replaces it.

## ADDED Requirements

### Requirement: One choice of decades for both people

The system SHALL let either person turn decades on and off while picking, SHALL show the same choice
on both phones, and SHALL start each session with none on, which means any year.

Source: Jack's second test feedback. Several decades at once, and one choice for both, are small
defaults.

The decades are the 2020s back to the 1950s, and "Older" for everything before 1950.

#### Scenario: Any year to start with

- **WHEN** a new session reaches picking
- **THEN** no decade is on, on either phone

#### Scenario: Set on one phone

- **WHEN** Alex turns on the 1990s
- **THEN** Sam's phone shows the 1990s on without reloading

#### Scenario: Turned off again

- **WHEN** only the 1990s are on and Sam turns them off
- **THEN** no decade is on and any year may be suggested

#### Scenario: Both tap at once

- **WHEN** Alex turns on the 1990s while Sam turns on the 2000s
- **THEN** both are on, on both phones

#### Scenario: Changed after one person has finished

- **WHEN** Alex has finished picking and Sam changes the decades
- **THEN** Alex's waiting screen shows the new choice, with a way to change it

### Requirement: Suggestions come from the chosen decades

The system SHALL suggest only movies released in a decade that is on, or in any year when none is.

Source: Jack's first and second test feedback.

This covers movies TMDB recommends from added movies too. A movie's year is that of its first
release, as its card shows, even if it reached Australia later.

#### Scenario: One decade

- **WHEN** the 1990s are on and a batch is prepared
- **THEN** every movie in it was released from 1990 to 1999

#### Scenario: Decades apart

- **WHEN** the 1980s and the 2010s are on and a batch is prepared
- **THEN** every movie in it is from one of those decades

#### Scenario: Older movies

- **WHEN** only "Older" is on
- **THEN** no movie released in 1950 or later is suggested

#### Scenario: Recommended movie outside the range

- **WHEN** the 2000s are on and TMDB recommends a 1965 movie from an added one
- **THEN** the 1965 movie is not suggested

#### Scenario: Changed between batches

- **WHEN** a batch has no match and the decades are changed before the next one
- **THEN** the next batch follows the new choice

## MODIFIED Requirements

### Requirement: Named movies are not limited by year

The system SHALL put a "Want to watch" movie in the batch, and show it in search, whatever its year.

Source: small default, as for the quality floor.

#### Scenario: Wanted movie outside the range

- **WHEN** the 2000s are on and Alex wants to watch a 1965 movie
- **THEN** it is in the batch

#### Scenario: Searching outside the range

- **WHEN** the 2000s are on and Alex searches for a 1965 movie
- **THEN** it is found and can be added
