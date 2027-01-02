# Rules for every screen

## ADDED Requirements

### Requirement: Loading is animated

While movies and their posters are being fetched, the system SHALL show a looping popcorn animation
together with the loading words, and SHALL hold it still, fading only, when the phone asks for reduced
motion.

Source: Jack's answers.

#### Scenario: Waiting for movies

- **WHEN** a batch is being fetched
- **THEN** popcorn pops above the loading words

#### Scenario: Waiting for posters

- **WHEN** the movies have been found and their posters are still loading
- **THEN** the same animation carries on without starting again

#### Scenario: Waiting with reduced motion

- **WHEN** the phone asks for reduced motion and a batch is being fetched
- **THEN** nothing moves and the picture fades gently
