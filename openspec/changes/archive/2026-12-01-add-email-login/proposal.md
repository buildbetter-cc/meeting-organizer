# Proposal

## Why

BetterMeet ties everything to the browser: an organizer who loses the admin link loses control of the poll, and a participant can only edit their vote from the browser that saved the edit token. An optional email login lets people get back to their polls and votes from any device, without taking away the no-account flow that makes BetterMeet quick to use.

## What Changes

- Add passwordless sign-in by emailed magic link: a person enters their email, receives a one-time link, and confirms sign-in. Sign-out is also added.
- Add a session that lasts across visits, and a signed-in/signed-out control in the site header.
- When a signed-in person creates a poll, the poll is linked to their account.
- Add a "My polls" page that lists the signed-in person's polls with their participant and admin links, so a lost admin link can be recovered.
- When a signed-in person votes, the vote is linked to their account. They can see and edit that vote from any device while signed in, and they can cast at most one linked vote per poll.
- Keep the existing flow unchanged: creating polls, voting, editing with the browser edit token, and managing a poll with the admin link all still work without signing in. Login is optional everywhere.
- Update `spec.md`, which currently lists "User accounts and login" as out of scope.

Not in this change: claiming polls or votes that were made before signing in, password or social login, profile settings (such as a display name), account deletion, and email notifications about polls.

## Capabilities

### New Capabilities
- `user-auth`: Email magic-link sign-in, sessions and sign-out, including link expiry, single use and request limits.
- `poll-ownership`: Linking polls created while signed in to the account, and the "My polls" page that lists them with their links.
- `account-votes`: Linking votes cast while signed in to the account, one linked vote per poll, and editing that vote from any device by session instead of edit token.

### Modified Capabilities
<!-- None: there are no existing specs under openspec/specs/. -->

## Impact

- **Database:** new `User`, `LoginToken` and `Session` tables; nullable `ownerId` on `Poll` and nullable `userId` on `Vote` (unique per poll). Needs a new Prisma migration. Existing rows stay valid.
- **Code:** `src/lib/types.ts` (`PollRepository`), `src/lib/poll-service.ts`, `src/lib/prisma-repo.ts`, `src/test/memory-repo.ts`; new auth service and routes under `src/app/api/auth/`; new pages for sign-in, link confirmation and "My polls"; `SiteHeader`, `PollView` and `VoteForm`.
- **APIs:** new `POST /api/auth/request-link`, `POST /api/auth/verify`, `POST /api/auth/logout`, `GET /api/me/polls`. `POST /api/polls`, `POST /api/polls/:id/votes` and `PUT /api/votes/:voteId` become session-aware but stay backward compatible.
- **Dependencies and config:** an email provider (Resend, called over HTTPS) and new environment variables `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL`, set in Vercel and `.env.example`.
- **Docs:** `spec.md` and `README.md`.
