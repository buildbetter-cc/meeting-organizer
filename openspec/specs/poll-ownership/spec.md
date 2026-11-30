# poll-ownership Specification

## Purpose

Links polls that a signed-in organizer creates to their account, and gives them a "My polls" page where they can find those polls and their admin links again from any device.

## Requirements

### Requirement: Polls created while signed in belong to the account
When a signed-in person creates a poll, the system SHALL record their account as the poll's owner. A poll created while signed out SHALL have no owner.

#### Scenario: Signed-in organizer creates a poll
- **GIVEN** `ann@example.com` is signed in
- **WHEN** she creates a poll
- **THEN** the poll is owned by her account
- **AND** she still receives the participant link and the admin link as before

#### Scenario: Signed-out organizer creates a poll
- **WHEN** a signed-out visitor creates a poll
- **THEN** the poll has no owner and works exactly as before

### Requirement: Poll ownership is private
The owner's account and email address SHALL NOT be shown to participants or returned by the public poll API.

#### Scenario: Participant views an owned poll
- **GIVEN** a poll owned by `ann@example.com`
- **WHEN** anyone loads the participant page or `GET /api/polls/:id`
- **THEN** the response contains no owner account id or email address

### Requirement: My polls page
The system SHALL provide a "My polls" page, visible only to signed-in people, listing every poll they own, newest first. Each entry SHALL show the title, status (open or closed), created date, number of votes, the participant link and the admin link.

#### Scenario: Owner opens My polls
- **GIVEN** `ann@example.com` owns two polls, "Retro" (open, 3 votes) created yesterday and "Kickoff" (closed, 5 votes) created last week
- **WHEN** she opens "My polls"
- **THEN** she sees "Retro" listed before "Kickoff", each with its status, created date, vote count, participant link and admin link

#### Scenario: No polls yet
- **GIVEN** a signed-in person who owns no polls
- **WHEN** they open "My polls"
- **THEN** they see a message that they have no polls yet and a link to create one

#### Scenario: Signed-out visitor
- **WHEN** a signed-out visitor opens "My polls"
- **THEN** they are sent to the sign-in page, which returns them to "My polls" after sign-in

### Requirement: Only the owner sees their polls
The "My polls" page and its API SHALL list only polls owned by the signed-in account, and SHALL reject requests that are not signed in.

#### Scenario: Another account
- **GIVEN** "Retro" is owned by `ann@example.com`
- **WHEN** `bob@example.com` opens "My polls"
- **THEN** "Retro" is not listed

#### Scenario: API without a session
- **WHEN** `GET /api/me/polls` is called without a valid session
- **THEN** the response is 401 Unauthorized

### Requirement: The admin link stays the way to manage a poll
Managing and finalizing a poll SHALL keep requiring the poll's admin link. Ownership SHALL NOT replace or bypass the admin token; the "My polls" page is how an owner recovers that link.

#### Scenario: Owner recovers a lost admin link
- **GIVEN** `ann@example.com` owns "Retro" but no longer has its admin link
- **WHEN** she opens "My polls" on another device and follows the admin link for "Retro"
- **THEN** she can finalize the poll from the admin page
