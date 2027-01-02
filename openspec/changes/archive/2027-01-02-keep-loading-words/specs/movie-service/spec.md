# What both people see when TMDB is slow

## MODIFIED Requirements

### Requirement: A short delay is a wait, not an error

The system SHALL retry a delayed batch by itself, and SHALL keep saying it is getting movies, in the
same words, while it does.

Source: Jack's request.

#### Scenario: Limited for a few seconds

- **WHEN** TMDB limits the app for 5 seconds while a batch is being prepared
- **THEN** both phones keep saying they are getting movies, and the batch then appears without anyone
  tapping
