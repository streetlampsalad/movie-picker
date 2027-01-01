# When TMDB is slow, limited or down

## Purpose

What both people see when TMDB limits the app, answers slowly or fails.

## ADDED Requirements

### Requirement: The app stays within TMDB's limits

The system SHALL keep its requests under TMDB's rate limit, and SHALL NOT fetch the same thing twice at once.

Source: Jack's request.

#### Scenario: Told to slow down

- **WHEN** TMDB answers "too many requests" and gives a time to wait
- **THEN** the app sends TMDB nothing until that time has passed

#### Scenario: No wait time given

- **WHEN** TMDB keeps answering "too many requests" without a time to wait
- **THEN** each retry waits longer than the one before

#### Scenario: Both phones ask at once

- **WHEN** both people ask for the next batch at the same moment
- **THEN** it is fetched from TMDB once

#### Scenario: Tapping try again repeatedly

- **WHEN** a person taps try again several times while a fetch is running
- **THEN** no further fetch starts

### Requirement: A short delay is a wait, not an error

The system SHALL retry a delayed batch by itself, and SHALL tell both people it is still getting movies once the delay passes 2 seconds.

Source: Jack's request. The 2 seconds is a small default.

#### Scenario: Limited for a few seconds

- **WHEN** TMDB limits the app for 5 seconds while a batch is being prepared
- **THEN** both phones say they are still getting movies, and the batch then appears without anyone tapping

### Requirement: A long delay says what is wrong and loses nothing

The system SHALL, after 30 seconds without a batch, say whether TMDB is busy or cannot be reached and offer to try again, keeping picks, answers and Super Yes.

Source: Jack's request. The 30 seconds is a small default.

#### Scenario: Unreachable, then back

- **WHEN** TMDB cannot be reached for a minute and a person taps try again after it recovers
- **THEN** the batch appears with the session unchanged

#### Scenario: Still limited

- **WHEN** a person taps try again before TMDB's wait time has passed
- **THEN** TMDB is sent nothing and the phone says it is still waiting

### Requirement: A failure never looks like the movies ran out

The system SHALL NOT say there are no more movies, or start a batch cut short, because TMDB limited or failed a request.

Source: Jack's request.

#### Scenario: Half the movies fetched

- **WHEN** TMDB limits the app part way through preparing a batch
- **THEN** no batch is shown until it is complete

### Requirement: What is already loaded keeps working

The system SHALL let people finish the current batch and use the shared list while TMDB is unavailable.

Source: Jack's request.

#### Scenario: TMDB goes down mid batch

- **WHEN** TMDB stops answering while both people are swiping
- **THEN** both can finish and send the batch, and see the result

#### Scenario: Details not available

- **WHEN** a person opens details that cannot be fetched
- **THEN** what the card showed stays, the phone says more is unavailable, and the movie can still be answered

#### Scenario: Poster does not load

- **WHEN** a poster fails to load
- **THEN** the title is shown in its place and the movie can still be answered
