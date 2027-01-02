# app Specification

## Purpose

Rules about phones, controls and credit that apply to every screen.

## Requirements

### Requirement: Works on both phones at home

The system SHALL work on both Android phones over the home Wi-Fi.

Source: Jack's answers.

#### Scenario: Opening the app

- **WHEN** a phone on the home Wi-Fi opens the app's address
- **THEN** the start screen appears

### Requirement: Android back and pull gestures do not lose the session

The back button or gesture SHALL close an open sheet or dialog first and SHALL NOT remove a person from the session, and pulling down SHALL NOT reload the page.

Source: small default.

#### Scenario: Back with details open

- **WHEN** a movie's details are open and the person uses back
- **THEN** the details close and the same movie is on screen

#### Scenario: Back with nothing open

- **WHEN** a person in a session uses back with nothing open and then returns to the app
- **THEN** they are at the same place in the session

#### Scenario: Pulling down

- **WHEN** a person drags down on the swipe screen
- **THEN** the page does not reload

### Requirement: Accessible controls

The system SHALL give every control a text name and a touch target of at least 48 by 48 pixels, announce each new movie and result to screen readers, and reduce movement when the phone asks for reduced motion.

Source: small default.

#### Scenario: Reduced motion

- **WHEN** the phone asks for reduced motion and a movie is answered
- **THEN** the card fades out instead of flying off

#### Scenario: Screen reader on a new movie

- **WHEN** the next movie appears
- **THEN** its title is announced

### Requirement: TMDB is credited

The system SHALL have an About screen with an approved TMDB logo, less prominent than the app's own name, and the notice "This product uses the TMDB API but is not endorsed or certified by TMDB."

Source: TMDB terms.

#### Scenario: Opening About

- **WHEN** a person opens About
- **THEN** the logo and the notice are shown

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
