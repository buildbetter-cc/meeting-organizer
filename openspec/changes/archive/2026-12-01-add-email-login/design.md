# Design

## Context

See proposal.md for why. Requirements are in `specs/user-auth`, `specs/poll-ownership` and `specs/account-votes`.

The current code shapes the approach:

- Business rules live in `createPollService(repo)` (`src/lib/poll-service.ts`). It talks to storage only through the `PollRepository` interface (`src/lib/types.ts`), which has a Prisma implementation (`src/lib/prisma-repo.ts`) and an in-memory one for tests (`src/test/memory-repo.ts`). Route handlers are thin wrappers that call `getPollService()` inside `handle()`.
- Authorization today is by secret: `adminToken` for the admin page and finalize, `editToken` for vote edits, both compared with `tokensMatch()` and generated with `generateToken()` (`src/lib/tokens.ts`).
- The browser remembers its vote as `{ voteId, editToken }` in localStorage (`src/lib/vote-storage.ts`). `PollView` reads it on the client and passes it to `VoteForm`, which sends `editToken` in `PUT /api/votes/:voteId`.
- Errors are `ServiceError` codes mapped to HTTP statuses in `src/lib/errors.ts`.
- API tests call route handlers directly with `new Request(...)` and a memory repo. Page tests mock `@/lib/service`.

## Goals / Non-Goals

**Goals:**
- Keep auth logic in a service with an injected repository, mailer and clock, so it can be unit tested in memory like the poll service.
- Make every existing route keep working, unchanged, for requests without a session.
- Store no usable secret in the database: sign-in tokens and session tokens are stored only as hashes.

**Non-Goals:**
- No auth library or OAuth framework.
- No change to how the admin page and finalize are authorized (still `adminToken` only).
- No CSRF tokens beyond SameSite cookies (see Risks).
- No background job to delete expired tokens and sessions; expired rows are ignored and can be cleaned up later.

## Decisions

### 1. Hand-written magic-link auth instead of Auth.js
Write a small auth module: `createAuthService(authRepo, mailer, now)`, with `requestLink`, `verifyLink`, `getUserBySessionToken` and `logout`.

- **Why:** The flow needs only email links and database sessions. Hand-writing it follows the existing service/repository pattern, works with the in-memory test repo, and lets us control the confirm-before-consume step and request limits that the spec requires.
- **Alternative:** Auth.js (NextAuth) with the Email provider and Prisma adapter. It would bring its own table layout and routes, it is harder to unit test with the memory repo, and its email links sign people in on GET, which conflicts with the "Opening a sign-in link requires confirmation" requirement.

### 2. Data model
New Prisma models plus two nullable columns:

```
User        id, email (unique, stored lowercased + trimmed), createdAt
LoginToken  id, email, tokenHash (unique), expiresAt, usedAt?, createdAt
            @@index([email, createdAt])  -- for request limits
Session     id, userId -> User (cascade), tokenHash (unique), expiresAt, createdAt
Poll        + ownerId? -> User (set null on delete), @@index([ownerId])
Vote        + userId?  -> User (set null on delete), @@unique([pollId, userId])
```

- `LoginToken` is keyed by email, not user, so no `User` row is created until a link is confirmed. That keeps "request a link" from creating accounts and from revealing whether one exists.
- `@@unique([pollId, userId])` enforces one linked vote per account per poll in the database. Postgres allows many NULLs in a unique index, so anonymous votes are unaffected.
- **Alternative:** a separate `PollOwner` join table. Rejected because a poll has at most one owner.

### 3. Tokens: random secret in the link or cookie, SHA-256 hash in the database
Reuse `generateToken()` (192-bit random). Add `hashToken(token)` (SHA-256, hex) to `src/lib/tokens.ts`. Look up rows by `tokenHash`.

- **Why:** a leaked database dump cannot be used to sign in. A fast hash is enough because the tokens are long random values, not passwords.
- The existing `adminToken` and `editToken` stay stored in plain text; changing them is out of scope.

### 4. Sign-in flow and pages
1. `/login?next=/p/abc` shows an email form. It posts to `POST /api/auth/request-link { email, next }`.
2. The service normalizes the email, checks it, counts `LoginToken` rows for that email created in the last 15 minutes (5 or more → `rate_limited`), stores a new token hash with a 15-minute expiry, and emails `${APP_URL}/login/verify?token=…&next=…`. The response is always `{ ok: true }` for a valid, non-limited request.
3. `/login/verify` is a page that shows a "Sign in" button and does not touch the token. The button posts to `POST /api/auth/verify { token }`.
4. Verify finds the token by hash. If it is missing, used or expired, it fails. Otherwise it marks the token used, upserts the `User` by email, creates a `Session` (30 days), sets the cookie and returns `{ next }` with a safe path. The client then navigates there.

Marking the token used must be atomic so two clicks cannot both succeed: `updateMany({ where: { tokenHash, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } })` and continue only if `count === 1`.

`next` is checked by `safeNextPath()`. It must start with `/` and not with `//` or `/\`, otherwise it becomes `/`.

### 5. Session cookie
Cookie `bm_session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 30 days, `Secure` in production. Expiry is fixed at 30 days from sign-in, with no sliding renewal, to keep it simple.

Session lookup is done in two ways, both through one function, `getUserBySessionToken(token)`:
- **Route handlers** read the cookie from the `Request` with a small `readSessionToken(req)` parser. This avoids `next/headers` in handlers, so the API tests can keep passing plain `Request` objects with a `Cookie` header.
- **Server components** (layout header, participant page, My polls) use `cookies()` from `next/headers` through `getCurrentUser()` in `src/lib/session.ts`. Page tests mock that module.

Because the layout header now reads cookies, every page becomes dynamically rendered. That is acceptable because poll pages already were.

`POST /api/auth/logout` deletes the session row and clears the cookie. The header's "Sign out" is a plain `<form method="post">`, so it works without client JavaScript. The route redirects to `/` with a 303.

### 6. Email sending
A `Mailer` interface, `send({ to, subject, text, html })`, with two implementations:
- `ResendMailer` makes a `fetch` POST to `https://api.resend.com/emails` using `RESEND_API_KEY` and `EMAIL_FROM`. No SDK dependency.
- `ConsoleMailer` logs the link. It is used when `RESEND_API_KEY` is unset and `NODE_ENV !== "production"`, so local development needs no email account. In production, a missing key is a startup error from `getAuthService()`.

The link base is `APP_URL`, never the request's `Host` header, so a forged header cannot point links at another site.
**Alternative:** nodemailer with SMTP. It adds a dependency and is less suitable for Vercel serverless functions.

### 7. Poll service changes stay backward compatible
Add an optional `viewer?: { userId: string }` argument:
- `createPoll(input, viewer?)` passes `ownerId: viewer?.userId ?? null` to `insertPoll`.
- `castVote(pollId, input, viewer?)`: if a viewer is given and `repo.findVoteByUser(pollId, userId)` returns a vote, it throws a new `ServiceError("conflict")` (409). Otherwise it inserts with `userId`. A unique-constraint violation from a race is also turned into `conflict` in the Prisma repo.
- `updateVote(voteId, input, viewer?)`: authorized if `editToken` matches **or** `viewer && vote.userId === viewer.userId`.
- New `listOwnedPolls(userId)` returns summaries for My polls, including `adminToken`. This is the only place the admin token leaves the admin page, and only to the owner.
- `toPublicPoll` is unchanged, so `ownerId` and `userId` never reach the public API.

`PollRepository` gains `findVoteByUser`, `listPollsByOwner`, and the `ownerId`/`userId` fields on insert. Both the Prisma and memory repos implement them.

New `ServiceError` codes: `unauthorized` (401), `conflict` (409) and `rate_limited` (429).

### 8. Participant page knows the signed-in voter's vote
The server page calls `getCurrentUser()`. If the user has a linked vote in this poll, it passes `myLinkedVoteId` to `PollView`. `PollView` prefers it over localStorage. `StoredVote.editToken` becomes optional. With no token, `VoteForm` sends the PUT without `editToken`, and the server authorizes by session. After a signed-in vote, the browser still stores the edit token as before.

### 9. My polls
`/my` is a server page. Without a user it redirects to `/login?next=/my`. `GET /api/me/polls` returns the same data for API clients and returns 401 without a session. Each row reuses the existing link formats `/p/{id}` and `/p/{id}/admin/{adminToken}`. The admin link is shown with the same "keep this private" styling as `ShareLinks`.

## Risks / Trade-offs

- [Email deliverability: links land in spam or never arrive] → Use a verified sending domain in Resend. The sent-page tells people to check spam, and they can request again within the rate limit.
- [Email security scanners pre-open links] → Confirm-before-consume (decision 4): opening the link uses nothing up.
- [CSRF on cookie-authenticated POST/PUT routes] → `SameSite=Lax` blocks cross-site POSTs carrying the cookie. The JSON routes also require `Content-Type: application/json`, which a plain cross-site form cannot send. Votes and poll creation are low-value targets. A CSRF token can be added later if needed.
- [Rate limit is per email only, so an attacker can spray many addresses] → Acceptable for MVP. Vercel's platform limits apply. A per-IP limit can be added later without changing the specs.
- [Admin tokens now appear on a second page] → The page is owner-only, marked `noindex` and `referrer: no-referrer` like the admin page.
- [Layout reading cookies makes the home page dynamic] → The cost is small. Only the header depends on the session.
- [Shared computers keep a 30-day session] → Sign out is always in the header.

## Migration Plan

1. Add the models and columns, then run `prisma migrate dev --name add_auth`. All new columns are nullable or in new tables, so existing polls and votes stay valid. No data backfill is needed.
2. Set `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL` in Vercel (Production and Preview) before deploying. Add them to `.env.example`.
3. Deploy. The existing build already runs `prisma migrate deploy`.
4. Rollback: redeploy the previous commit. The extra tables and nullable columns are ignored by the old code, so the migration does not need to be reverted.

## Open Questions

- Which sending domain and `EMAIL_FROM` address to use in production (for example `BetterMeet <login@…>`). This is configuration only.
> hello@buildbetter.com

- For preview deployments, should `APP_URL` be the preview URL (from `VERCEL_URL`) or production? Links work either way, but they should point at the same deployment the person signed in from.
> production
