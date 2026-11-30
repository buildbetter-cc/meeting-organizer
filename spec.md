# BetterMeet: MVP Specification

## Goal

BetterMeet is a minimal group meeting poll. One organizer proposes candidate time slots, participants vote on them, and the organizer picks the final time. Accounts are optional: everything works without signing in, and signing in by email lets people find their polls and edit their votes from any device.

## Features

### 1. Create a poll (organizer)

- Fields: title (required), description (optional), location (optional), organizer name (required).
- One or more candidate time slots, each with a date, start time and end time.
- After saving, the organizer receives two links:
  - **Participant link** (`/p/{pollId}`): shared with everyone.
  - **Admin link** (`/p/{pollId}/admin/{adminToken}`): kept private, used to manage the poll.

### 2. Vote (participant)

- Open the participant link. No account or login is needed.
- Enter a name (required).
- Mark each slot **Yes** or **No**.
- Submit. A vote can be edited later using an edit token stored in the browser.

### 3. View results (everyone)

- A grid with participants as rows and slots as columns, showing each answer.
- A "Yes" count for each slot, with the best slot highlighted.

### 4. Finalize (organizer)

- From the admin link, the organizer picks the final slot.
- The poll's status becomes `closed`, and the chosen time is shown on the participant page.
- A closed poll accepts no new votes and no vote edits.

### 5. Optional email sign-in (organizers and participants)

- Sign in at `/login` by entering an email address. BetterMeet emails a one-time link that expires after 15 minutes. Opening the link shows a "Sign in" button; pressing it signs the person in. The first sign-in creates the account.
- At most 5 links can be requested for one email address in 15 minutes. The response never reveals whether an account exists.
- Email addresses are case-insensitive. A sign-in lasts 30 days on that browser, until the person signs out.
- After signing in, the person returns to the page they started from (only BetterMeet paths are allowed).
- The header shows "Sign in", or the signed-in email, "My polls" and "Sign out".

### 6. My polls (organizer, signed in)

- A poll created while signed in belongs to that account. Polls created while signed out have no owner.
- `/my` lists the account's polls, newest first, with status, created date, vote count, participant link and admin link. This is how an organizer recovers a lost admin link.
- The admin link is still what authorizes managing and finalizing a poll.

### 7. Account-linked votes (participant, signed in)

- A vote cast while signed in is linked to the account. An account can have at most one linked vote per poll; a second one is rejected.
- On the participant page, a signed-in person sees their linked vote pre-filled in the edit form on any device, and can edit it without the browser's edit token.
- The edit token keeps working as before.
- Owners and linked accounts are never shown to other people or returned by the public API.

## Data model

```
Poll         id, title, description, location, organizer_name,
             admin_token, status (open|closed), final_slot_id, created_at,
             owner_id (nullable)
Slot         id, poll_id, start_at, end_at
Vote         id, poll_id, participant_name, edit_token, created_at,
             user_id (nullable, unique per poll)
VoteChoice   vote_id, slot_id, answer (yes|no)
User         id, email (unique, lowercased), created_at
LoginToken   id, email, token_hash, expires_at, used_at, created_at
Session      id, user_id, token_hash, expires_at, created_at
```

- `Poll`, `Slot` and `Vote` are the main tables. `VoteChoice` joins a vote to its answer for each slot.
- Times are stored in UTC and displayed in the browser's local time zone.
- `admin_token` and `edit_token` are random, hard-to-guess strings.
- Sign-in and session tokens are random too, and only their SHA-256 hashes are stored. The session token lives in an `HttpOnly`, `SameSite=Lax` cookie named `bm_session`.

## Pages and API

| Page | API |
|---|---|
| `/`: create poll form | `POST /api/polls` |
| `/p/:id`: vote and results grid | `GET /api/polls/:id`, `POST /api/polls/:id/votes`, `PUT /api/votes/:voteId` |
| `/p/:id/admin/:token`: manage poll | `POST /api/polls/:id/finalize` |
| `/login`: request a sign-in link | `POST /api/auth/request-link` |
| `/login/verify`: confirm a sign-in link | `POST /api/auth/verify` |
| Header "Sign out" | `POST /api/auth/logout` |
| `/my`: my polls | `GET /api/me/polls` |

`POST /api/polls`, `POST /api/polls/:id/votes` and `PUT /api/votes/:voteId` also read the session cookie when present.

## Validation rules

- A poll must have a title, an organizer name and at least one slot.
- Each slot's end time must be after its start time.
- A vote must have a participant name and an answer for every slot.
- Editing a vote requires the matching `edit_token`, or being signed in as the account the vote is linked to.
- A signed-in account can cast only one vote per poll.
- A sign-in link must be unused and less than 15 minutes old.
- Finalizing requires the matching `admin_token`, and the chosen slot must belong to the poll.
- A closed poll rejects new votes and vote edits.

## Out of scope (for later)

- Passwords and social sign-in
- Claiming polls or votes made before signing in
- "If need be" (maybe) answers
- Email notifications and calendar invites (.ics)
- Time-zone selection and conversion beyond local display
- Calendar sync, booking pages, 1:1 scheduling
- Hidden polls, vote limits, deadlines

## Tech stack

- **Next.js (TypeScript)**: frontend and API in one project
- **Postgres + Prisma**: database and ORM (Prisma provider `postgresql`)
- **Tailwind CSS**: styling

## Hosting

- **App:** Vercel, deploying automatically from the GitHub repo. Each pull request gets a preview deployment.
- **Database:** Neon (serverless Postgres).
- **Why not SQLite in production:** Vercel's filesystem does not persist between requests or deploys, so a SQLite file would lose data.
- **Local development:** a local Postgres instance or a separate Neon development branch, set via `DATABASE_URL`.

### Deployment steps

1. Push the repo to GitHub.
2. Create a Neon project and copy its connection string.
3. Import the repo in Vercel and set `DATABASE_URL`, `DIRECT_URL`, `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL` in the project's environment variables.
4. Run `prisma migrate deploy` as part of the build to apply the schema.
5. Deploy.

## Build order

1. Set up the project and the database schema.
2. Create-poll form and API.
3. Participant page with the voting form.
4. Results grid with the counts.
5. Admin page with finalizing.
6. Validation rules (see above).
