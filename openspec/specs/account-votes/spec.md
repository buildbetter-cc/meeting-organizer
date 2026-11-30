# account-votes Specification

## Purpose

Links votes that a signed-in participant casts to their account, so they can see and edit their availability from any device without relying on the browser's stored edit token.

## Requirements

### Requirement: Votes cast while signed in belong to the account
When a signed-in person casts a vote, the system SHALL link the vote to their account. The vote SHALL still receive an edit token, which the browser stores as before. A vote cast while signed out SHALL have no account.

#### Scenario: Signed-in participant votes
- **GIVEN** `bob@example.com` is signed in
- **WHEN** he votes on an open poll
- **THEN** the vote is linked to his account
- **AND** the response includes the vote id and edit token as before

#### Scenario: Signed-out participant votes
- **WHEN** a signed-out visitor votes
- **THEN** the vote has no account and works exactly as before

### Requirement: One linked vote per account per poll
An account SHALL have at most one linked vote in each poll. A signed-in person who already has a linked vote in a poll SHALL NOT be able to cast a second one; they edit the existing vote instead.

#### Scenario: Second vote from the same account
- **GIVEN** `bob@example.com` already has a linked vote in "Retro"
- **WHEN** a new vote for "Retro" is submitted with his session
- **THEN** the request is rejected with a 409 Conflict error saying he has already voted and can edit his vote

#### Scenario: Same account, different polls
- **GIVEN** `bob@example.com` has a linked vote in "Retro"
- **WHEN** he votes on "Kickoff"
- **THEN** the vote is accepted

### Requirement: See and edit your linked vote from any device
On a poll's participant page, a signed-in person who has a linked vote in that poll SHALL see the edit form pre-filled with that vote, and their row SHALL be marked as theirs in the results grid, on any device or browser.

#### Scenario: New device
- **GIVEN** `bob@example.com` voted on "Retro" on his laptop while signed in
- **WHEN** he signs in on his phone and opens the "Retro" participant link
- **THEN** he sees "Edit your availability" with his name and answers filled in
- **AND** his row in the results grid is marked as his

### Requirement: Edit a linked vote by session
Editing a vote SHALL be allowed when the request carries the vote's edit token, as before, OR when it is made by the signed-in account the vote is linked to. All other edit rules, including rejecting edits on closed polls, SHALL still apply.

#### Scenario: Edit by session without edit token
- **GIVEN** a vote linked to `bob@example.com` on an open poll
- **WHEN** Bob, signed in, updates the vote without sending an edit token
- **THEN** the update succeeds

#### Scenario: Another account without edit token
- **GIVEN** a vote linked to `bob@example.com`
- **WHEN** `ann@example.com`, signed in, tries to update it without the edit token
- **THEN** the update is rejected with 403 Forbidden

#### Scenario: Edit token still works
- **GIVEN** a vote linked to `bob@example.com`
- **WHEN** a signed-out request updates it with the correct edit token
- **THEN** the update succeeds

#### Scenario: Closed poll
- **GIVEN** a vote linked to `bob@example.com` on a closed poll
- **WHEN** Bob, signed in, tries to update it
- **THEN** the update is rejected because the poll is closed

### Requirement: Vote links are private
The account or email address a vote is linked to SHALL NOT be shown to other participants or returned by the public poll API. Only the participant name SHALL be shown, as before.

#### Scenario: Viewing a poll with linked votes
- **GIVEN** a poll with a vote linked to `bob@example.com` under the name "Bob"
- **WHEN** anyone loads `GET /api/polls/:id`
- **THEN** the vote appears with name "Bob" and its choices, with no account id or email address
