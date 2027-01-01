# Movie search and tagging

## Purpose

Picking by naming movies, instead of or as well as by genre.

## ADDED Requirements

### Requirement: Search for movies and add them

The system SHALL let a person search for movies while picking, showing poster, title and year for each result, and add any of them, instead of or as well as picking genres.

Source: brief.

#### Scenario: Two movies with one title

- **WHEN** a person searches for a title that two movies share
- **THEN** both appear with their years

#### Scenario: No results

- **WHEN** a search finds nothing
- **THEN** the screen says so

#### Scenario: Movies only

- **WHEN** a person has added a movie and picked no genre or theme
- **THEN** they can finish picking

### Requirement: Search is gentle on TMDB

The system SHALL search only once typing pauses, show results only for the latest text, and say when search is busy or unavailable, keeping added movies.

Source: Jack's request.

#### Scenario: Typing a title

- **WHEN** a person types a title without pausing
- **THEN** one search is sent, for the whole title

#### Scenario: A late answer

- **WHEN** the answer for earlier text arrives after the answer for the latest text
- **THEN** the latest results stay on screen

#### Scenario: Search limited

- **WHEN** TMDB refuses a search as "too many requests"
- **THEN** the phone says search is busy, keeps the added movies and searches again after the wait

### Requirement: Each added movie is tagged

Each added movie SHALL be tagged "Want to watch" or "Something like this", and the person SHALL be able to change the tag or remove the movie before finishing.

Source: brief.

#### Scenario: Changing a tag

- **WHEN** a person changes an added movie from one tag to the other
- **THEN** only the new tag applies

### Requirement: Added movies shape the suggestions

The system SHALL work out a person's genres and themes from the movies they added, and SHALL also suggest movies TMDB recommends from them.

Source: brief (genres and themes). Recommendations are a small default.

#### Scenario: Picking by movie alone

- **WHEN** a person adds only a heist thriller
- **THEN** movies matching its genres, its themes or its recommendations are suggested for that person

### Requirement: Want to watch movies are in the next batch

The system SHALL put every "Want to watch" movie not yet shown into the next batch it prepares, once each and at random positions, even if it is below the quality floor. That is the first batch unless the movie was added later. Any places left are filled as usual.

Source: the brief says they appear in the suggestions. The first batch is C7 and skipping the floor is C9.

#### Scenario: Both add the same movie

- **WHEN** both people tag the same movie "Want to watch"
- **THEN** it appears once in the first batch

#### Scenario: Five each

- **WHEN** both people tag five different movies "Want to watch" and the batch size is 10
- **THEN** the first batch is those 10 movies, and other suggestions start with the second batch

#### Scenario: Little known movie

- **WHEN** a person wants to watch a movie with 50 votes
- **THEN** it is in the first batch, with a placeholder if it has no poster

#### Scenario: Picks changed after the first batch

- **WHEN** a person adds a new "Want to watch" movie after the first batch
- **THEN** it is in the next batch

### Requirement: At most five Want to watch movies each

The system SHALL let each person tag no more than five movies "Want to watch" at a time.

Source: C7.

#### Scenario: A sixth

- **WHEN** a person with five tries to tag another
- **THEN** they are told the limit and can tag it "Something like this"

### Requirement: The person who added a movie still answers it

The system SHALL NOT count "Want to watch" as a yes, and SHALL mark the movie "You added this" on that person's card only.

Source: C7.

#### Scenario: Marked for the adder only

- **WHEN** Alex's "Want to watch" movie comes up
- **THEN** Alex's card says "You added this", Sam's does not, and both must answer it

### Requirement: Something like this stays out of the batch

The system SHALL NOT suggest a movie that was added as "Something like this", unless the other person tagged it "Want to watch".

Source: C8.

#### Scenario: Only used as an example

- **WHEN** a movie is added as "Something like this" by one person and not added by the other
- **THEN** it appears in no batch

#### Scenario: The other person wants it

- **WHEN** Alex adds it as "Something like this" and Sam as "Want to watch"
- **THEN** it is in the first batch
