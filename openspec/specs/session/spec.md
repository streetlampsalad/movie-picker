# session Specification

## Purpose

Getting two phones into one movie night and keeping them there.

## Requirements

### Requirement: One open session at a time

The system SHALL allow at most one open session, and SHALL let a person start one without creating an account.

Source: C10. No accounts is from the build plan.

#### Scenario: Starting a session

- **WHEN** Alex opens the app with no session open and starts one
- **THEN** Alex sees the lobby with Alex listed

#### Scenario: Starting when one is already open

- **WHEN** Sam taps to start a session just after Alex has started one
- **THEN** Sam is offered Alex's session to join and no second session is created

### Requirement: Names are asked once

The system SHALL ask for a person's name the first time they use a phone, and SHALL remember it on that phone.

Source: C10.

#### Scenario: Returning on another night

- **WHEN** Alex has entered a name before and opens the app again
- **THEN** the name is not asked for again

### Requirement: The second phone joins with one tap

The system SHALL offer the open session to a second phone, joined with one tap and no code to type.

Source: brief (two connected phones). One tap is C10.

#### Scenario: Second phone joins

- **WHEN** Alex has started a session and Sam opens the app and taps to join
- **THEN** both phones show Alex and Sam in the lobby without either person reloading

### Requirement: Only two people

The system SHALL refuse a third phone, and SHALL let it replace the open session after a confirmation.

Source: brief (two people). Replacing the session is C10.

#### Scenario: Third phone

- **WHEN** a third phone opens the app while two people are in a session
- **THEN** it cannot join and is offered to start a new session

#### Scenario: Third phone replaces the session

- **WHEN** the third phone confirms that it wants a new session
- **THEN** the old session ends and both of its phones return to the start screen with a message saying so

### Requirement: The lobby brings both people in and sets the batch size

The lobby SHALL show who has joined, a QR code and the app's address for the second phone, and a batch size of 10 or 20, with 10 selected at first. The size is fixed once the session starts.

Source: the brief asks for batches of 10 or 20. The QR code and the default of 10 are C6 and C10.

#### Scenario: Waiting for the second person

- **WHEN** only Alex is in the lobby
- **THEN** the lobby shows the QR code and address, and the start button is disabled

#### Scenario: Changing the batch size

- **WHEN** Sam selects 20 before the session starts
- **THEN** both phones show 20 selected

#### Scenario: Either person starts

- **WHEN** both people are in the lobby and either one taps start
- **THEN** both phones move to picking

### Requirement: A phone returns to where it was

The system SHALL return a phone to its own place in the session after it is locked, reloaded or disconnected, or after the app restarts on the computer, keeping every answer already given.

Source: C11.

#### Scenario: Phone locked part way through a batch

- **WHEN** Sam locks the phone on the fourth movie and unlocks it later
- **THEN** Sam sees the fourth movie, and the first three answers are unchanged

#### Scenario: App restarted on the computer

- **WHEN** the app is restarted on the computer during a session and a phone reconnects
- **THEN** the phone shows the same step with the same answers

### Requirement: A lost connection loses nothing

The system SHALL show that it is reconnecting when a phone cannot reach the app, and SHALL deliver answers given meanwhile exactly once.

Source: C11.

#### Scenario: Answering while disconnected

- **WHEN** Sam answers a movie already on screen while the connection is down and it then comes back
- **THEN** the answer is recorded once and the reconnecting notice goes away

### Requirement: Starting over and expiry

The system SHALL let either person end the session from any screen after a confirmation, and SHALL end a session that has had no activity for 12 hours.

Source: C11.

#### Scenario: One person starts over

- **WHEN** Alex chooses to start over and confirms
- **THEN** both phones return to the start screen

#### Scenario: Cancelling start over

- **WHEN** Alex chooses to start over and cancels
- **THEN** nothing changes

#### Scenario: Session left overnight

- **WHEN** a phone opens the app more than 12 hours after the last activity in a session
- **THEN** it shows the start screen with no session to join
