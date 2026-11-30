# Tasks

Each group ends with a commit, as `CLAUDE.md` requires. Every new function gets unit tests in the same group.

## 1. Database schema

- [x] 1.1 Add `User`, `LoginToken` and `Session` models to `prisma/schema.prisma`. Add nullable `ownerId` (with index) to `Poll` and nullable `userId` to `Vote`, with `@@unique([pollId, userId])` and `onDelete: SetNull` (design §2). Verify `npx prisma validate` passes.
- [x] 1.2 Generate the migration with `npx prisma migrate dev --name add_auth`. Verify the new folder under `prisma/migrations/` only creates tables and adds nullable columns, and `npx prisma generate` succeeds.
- [x] 1.3 Commit the schema and migration.

## 2. Token helpers and error codes

- [ ] 2.1 Add `hashToken()` to `src/lib/tokens.ts`. Verify `src/lib/tokens.test.ts` covers deterministic output, different inputs giving different hashes, and hex format.
- [ ] 2.2 Add `unauthorized` (401), `conflict` (409) and `rate_limited` (429) to `ServiceErrorCode` in `src/lib/errors.ts`. Verify `src/lib/errors.test.ts` asserts each status.
- [ ] 2.3 Add `normalizeEmail()` and `validateEmail()` to `src/lib/validation.ts`, and `safeNextPath()` in a new `src/lib/auth-paths.ts`. Verify with tests for case and whitespace, invalid emails, and `//evil`, `/\evil`, `https://…`, empty and valid `/p/abc` paths.
- [ ] 2.4 Commit.

## 3. Auth service and storage

- [ ] 3.1 Define `AuthRepository`, `Mailer` and the user and session record types in `src/lib/types.ts` (or a new `src/lib/auth-types.ts`). Verify `npx tsc --noEmit` passes.
- [ ] 3.2 Add an in-memory `AuthRepository` at `src/test/memory-auth-repo.ts` and a fake mailer that records sent messages.
- [ ] 3.3 Implement `createAuthService(repo, mailer, { now, appUrl })` in `src/lib/auth-service.ts` with `requestLink`, `verifyLink`, `getUserBySessionToken` and `logout` (design §4). Verify `src/lib/auth-service.test.ts` covers every `user-auth` scenario at service level: sending a link, an invalid email, the same response for new and existing emails, case-insensitive emails, the 6th request in 15 minutes rejected, expiry at 15 minutes, single use, first sign-in creating a user, the session valid at 29 days and invalid at 31, and logout ending the session.
- [ ] 3.4 Implement the Prisma `AuthRepository` in `src/lib/prisma-auth-repo.ts`, with token consumption as an atomic `updateMany` (design §4). Verify `src/lib/prisma-auth-repo.test.ts` checks the queries against a mocked client, following the style of `prisma-repo.test.ts`.
- [ ] 3.5 Implement `ResendMailer` and `ConsoleMailer` in `src/lib/mailer.ts`, plus `getAuthService()` wiring in `src/lib/service.ts` that throws if `RESEND_API_KEY` is missing in production (design §6). Verify tests with a stubbed `fetch` check the Resend request body and headers, and that the fallback is chosen correctly.
- [ ] 3.6 Commit.

## 4. Session plumbing and auth API routes

- [ ] 4.1 Add `src/lib/session.ts` with `readSessionToken(req)`, `sessionCookie(token, expiresAt)`, `clearSessionCookie()` (design §5) and `getCurrentUser()` using `next/headers`. Verify tests for cookie parsing (missing, multiple cookies, malformed) and cookie attributes (`HttpOnly`, `SameSite=Lax`, `Max-Age`, `Secure` only in production).
- [ ] 4.2 Add `POST /api/auth/request-link`, `POST /api/auth/verify` and `POST /api/auth/logout` under `src/app/api/auth/`. Verify `src/app/api/auth/auth-api.test.ts` covers 200, 400 and 429 for request-link; 200 with `Set-Cookie` and a safe `next`, and 400 for bad, expired or used tokens, for verify; and a 303 to `/` with a cleared cookie for logout.
- [ ] 4.3 Commit.

## 5. Sign-in pages and header

- [ ] 5.1 Build `/login` (email form, then a "check your inbox" state, with field and rate-limit errors) as a client component plus a page. Verify component tests for submit, the sent state, the invalid email error, the 429 message, and `next` passed through.
- [ ] 5.2 Build `/login/verify` with a "Sign in" button that posts the token and then navigates to the returned `next`, and shows the expired or invalid message with a link back to `/login`. Verify tests that rendering does not call the API, that clicking calls verify and navigates, and that the error state appears.
- [ ] 5.3 Update `SiteHeader` to take the current user (from the layout through `getCurrentUser()`). Show "Sign in" (linking to `/login?next=<current path>`), or the email, "My polls" and a sign-out form. Verify `SiteHeader` tests for both states, and that `src/app/pages.test.tsx` still passes with `@/lib/session` mocked.
- [ ] 5.4 Commit.

## 6. Poll ownership and My polls

- [ ] 6.1 Extend `PollRepository`, `prisma-repo.ts` and `memory-repo.ts` with `ownerId` on insert and `listPollsByOwner(userId)` (newest first, with vote counts). Verify repo tests, including that `toPublicPoll` output has no `ownerId`.
- [ ] 6.2 Add `viewer` to `createPoll` and add `listOwnedPolls(userId)` in `poll-service.ts` (design §7). Verify `poll-service.test.ts` covers an owned versus an unowned poll and that the listing returns only that user's polls.
- [ ] 6.3 Make `POST /api/polls` pass the session user, and add `GET /api/me/polls` (401 without a session). Verify `src/app/api/api.test.ts` covers creating a poll with and without a cookie, the listing, and 401.
- [ ] 6.4 Build the `/my` page (redirect to `/login?next=/my` when signed out, an empty state, rows with status, date, vote count, participant link and admin link; `noindex`, `no-referrer`). Verify page tests for the redirect, the empty list and populated rows in order.
- [ ] 6.5 Commit.

## 7. Account-linked votes

- [ ] 7.1 Extend the repos with `userId` on `insertVote` and `findVoteByUser(pollId, userId)`. In the Prisma repo, map a unique-constraint error (P2002) on `(pollId, userId)` to `ServiceError("conflict")`. Verify repo tests, including that public poll output has no `userId`.
- [ ] 7.2 Add `viewer` to `castVote` (409 `conflict` when the account already voted) and `updateVote` (allow by edit token OR matching `userId`; closed polls still rejected) in `poll-service.ts`. Verify service tests for every `account-votes` scenario.
- [ ] 7.3 Make `POST /api/polls/:id/votes` and `PUT /api/votes/:voteId` pass the session user. Verify API tests for a linked vote, a second vote returning 409, editing by session without a token, another account getting 403, and a signed-out edit with a token still working.
- [ ] 7.4 Make `StoredVote.editToken` optional. The participant page loads the user's linked vote id and passes it to `PollView`, which prefers it over localStorage, and `VoteForm` omits `editToken` when it has none (design §8). Verify `PollView` and `VoteForm` tests for the "new device" scenario (form pre-filled and row marked as yours) and a PUT body without `editToken`, plus a `pages.test.tsx` case with a signed-in user.
- [ ] 7.5 Commit.

## 8. Docs and config

- [ ] 8.1 Add `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL` with comments to `.env.example`. Update `README.md` setup (local email falls back to logging the link in the console) and the code layout. Verify by following the README from a fresh `.env`: `npm run dev` starts, and a sign-in link is printed to the console.
- [ ] 8.2 Update `spec.md`: remove "User accounts and login" from out of scope, describe optional email login, ownership and linked votes, and add the new tables and routes to the data model and API table. Verify the doc matches the routes in `src/app/api/`.
- [ ] 8.3 Commit.

## 9. Integration check

- [ ] 9.1 Run `npm test`, `npm run lint` and `npx tsc --noEmit`, and verify all pass.
- [ ] 9.2 Manually verify end to end with `npm run dev` against a dev database: sign in from a poll page (returned to it), create a poll and see it in My polls, vote, then sign in from a second browser and edit the same vote, sign out, and confirm the anonymous create, vote, edit and finalize flow still works.

## Workflow follow-up

- Set `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL` in Vercel before deploying (see design Open Questions for the preview `APP_URL`).
- Archive the change after review.
