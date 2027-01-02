# where-to-watch Specification

## Purpose

Telling the two people where a movie on their shared list can be watched in Australia.

## Requirements

### Requirement: A listed movie says where to watch it

The system SHALL show, in the details of a movie on the shared list, the services that stream it in
Australia by subscription or free, and the places to rent or buy it, with a link to TMDB's page of
those options.

Source: Jack's request. Logos with names, and leaving out copies of a service, are small defaults.

#### Scenario: Streaming and rental

- **WHEN** Alex opens a listed movie that one service streams and another rents out
- **THEN** the details name each under streaming or renting and buying

#### Scenario: Listed nowhere

- **WHEN** a person opens a listed movie that no Australian service offers
- **THEN** the details say it is not on any service in Australia right now

#### Scenario: Could not be fetched

- **WHEN** a person opens a listed movie and where to watch cannot be fetched
- **THEN** the details say it is unavailable, not that no service has the movie

### Requirement: The data is credited

The system SHALL credit JustWatch wherever it shows where to watch.

Source: TMDB terms.

#### Scenario: Credit shown

- **WHEN** a movie's services are shown
- **THEN** the same section says the data is from JustWatch

### Requirement: Services do not affect suggestions

The system SHALL NOT use where a movie can be watched to choose, order or leave out suggestions, and
SHALL show it only from the shared list.

Source: Jack's request.

#### Scenario: Preparing a batch

- **WHEN** a batch is prepared
- **THEN** TMDB is asked nothing about where movies can be watched

#### Scenario: Looking at a card while swiping

- **WHEN** a person opens a movie's details while swiping
- **THEN** nothing about where to watch is shown
