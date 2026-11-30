# user-auth Specification

## Purpose

Lets organizers and participants optionally sign in with their email address through a one-time emailed link, so their polls and votes can follow them across devices. Signing in is never required to use BetterMeet.

## Requirements

### Requirement: Request a sign-in link
The system SHALL let a person request a sign-in link by entering an email address. If the address is valid, the system SHALL email a one-time sign-in link to it. The response SHALL be the same whether or not an account already exists for that address.

#### Scenario: Valid email address
- **WHEN** a person submits `ann@example.com` on the sign-in page
- **THEN** the system sends an email to `ann@example.com` containing a sign-in link
- **AND** the page says a link has been sent and asks the person to check their inbox

#### Scenario: Invalid email address
- **WHEN** a person submits `not-an-email`
- **THEN** the system rejects the request with a field error on the email
- **AND** no email is sent

#### Scenario: Response does not reveal whether an account exists
- **GIVEN** an account exists for `ann@example.com` and none exists for `bob@example.com`
- **WHEN** a sign-in link is requested for each address
- **THEN** both requests receive the same response

### Requirement: Email addresses are case-insensitive
The system SHALL treat email addresses that differ only in letter case or surrounding whitespace as the same account.

#### Scenario: Different capitalisation
- **GIVEN** an account exists for `ann@example.com`
- **WHEN** a person signs in with ` Ann@Example.COM `
- **THEN** they are signed in to the existing `ann@example.com` account

### Requirement: Limit sign-in link requests
The system SHALL accept at most 5 sign-in link requests for the same email address in any 15-minute window. Requests over the limit SHALL be rejected without sending an email.

#### Scenario: Too many requests
- **GIVEN** 5 sign-in links were requested for `ann@example.com` in the last 15 minutes
- **WHEN** a sixth link is requested for that address
- **THEN** the request is rejected with a "too many requests" error asking the person to try again later
- **AND** no email is sent

### Requirement: Sign-in links are single-use and expire
A sign-in link SHALL be valid for 15 minutes after it is sent and SHALL work only once.

#### Scenario: Link used in time
- **GIVEN** a sign-in link sent 5 minutes ago that has not been used
- **WHEN** the person confirms sign-in with it
- **THEN** they are signed in

#### Scenario: Expired link
- **GIVEN** a sign-in link sent 20 minutes ago
- **WHEN** the person confirms sign-in with it
- **THEN** sign-in fails with a message that the link has expired and an option to request a new one

#### Scenario: Link used twice
- **GIVEN** a sign-in link that has already been used to sign in
- **WHEN** it is used again
- **THEN** sign-in fails with a message that the link is no longer valid

### Requirement: Opening a sign-in link requires confirmation
Opening a sign-in link SHALL NOT by itself sign the person in or use up the link. The person SHALL confirm with a button on the page the link opens, so that email scanners that open links do not consume them.

#### Scenario: Link is opened
- **WHEN** a person opens a valid sign-in link
- **THEN** they see a page with a "Sign in" button and are not yet signed in
- **AND** the link can still be used

#### Scenario: Person confirms
- **WHEN** the person presses "Sign in" on that page
- **THEN** they are signed in and the link is used up

### Requirement: First sign-in creates an account
The system SHALL create an account for an email address the first time a sign-in link for it is confirmed. No other information SHALL be required.

#### Scenario: New email address
- **GIVEN** no account exists for `carol@example.com`
- **WHEN** Carol confirms a sign-in link sent to `carol@example.com`
- **THEN** an account is created for `carol@example.com` and Carol is signed in

### Requirement: Return to the starting page after sign-in
When sign-in starts from a BetterMeet page, the system SHALL return the person to that page after they sign in. Only paths within BetterMeet SHALL be accepted as return targets; any other target SHALL fall back to the home page.

#### Scenario: Sign in from a poll page
- **GIVEN** a person starts sign-in from `/p/abc`
- **WHEN** they confirm the sign-in link
- **THEN** they are taken back to `/p/abc`, signed in

#### Scenario: External return target
- **WHEN** the return target is `https://evil.example/`
- **THEN** after sign-in the person is taken to the home page instead

### Requirement: Sessions last across visits
A sign-in SHALL keep the person signed in on that browser for 30 days, across page loads and browser restarts, until they sign out.

#### Scenario: Return the next day
- **GIVEN** a person signed in yesterday
- **WHEN** they open BetterMeet in the same browser
- **THEN** they are still signed in

#### Scenario: Session older than 30 days
- **GIVEN** a person signed in 31 days ago and has not signed in since
- **WHEN** they open BetterMeet
- **THEN** they are signed out

### Requirement: Sign out
The system SHALL let a signed-in person sign out. Signing out SHALL end that browser's session so it can no longer be used.

#### Scenario: Sign out
- **GIVEN** a signed-in person
- **WHEN** they choose "Sign out"
- **THEN** they are signed out and the site header shows "Sign in"
- **AND** requests carrying the ended session are treated as signed out

### Requirement: Show sign-in state in the header
The site header SHALL show a "Sign in" link to signed-out visitors. For signed-in people it SHALL show their email address, a link to "My polls" and a "Sign out" control.

#### Scenario: Signed out
- **WHEN** a signed-out visitor opens any page
- **THEN** the header shows "Sign in"

#### Scenario: Signed in
- **WHEN** `ann@example.com` is signed in and opens any page
- **THEN** the header shows `ann@example.com`, "My polls" and "Sign out"

### Requirement: Signing in stays optional
Creating polls, voting, editing a vote with the browser edit token and managing a poll with its admin link SHALL work without signing in, exactly as before.

#### Scenario: Anonymous visitor
- **GIVEN** a visitor who is not signed in
- **WHEN** they create a poll, vote on a poll, edit their vote from the same browser, and finalize the poll from its admin link
- **THEN** each action succeeds without a sign-in prompt
