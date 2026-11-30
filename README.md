# BetterMeet

A group meeting scheduler, similar to Doodle. An organizer proposes time slots, participants vote, and the organizer picks the final time. No accounts needed, but people can optionally sign in by email to find their polls and edit their votes from any device.

See [spec.md](spec.md) for the MVP specification. The UI follows the buildbetter Design System.

## Stack

Next.js 15 (App Router, TypeScript), Tailwind CSS 4, Prisma 6 with Postgres (Neon), Vitest and Testing Library.

## Setup

1. Install dependencies:
   ```sh
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Neon connection strings:
   - `DATABASE_URL`: the pooled connection string (host contains `-pooler`)
   - `DIRECT_URL`: the direct connection string, used for migrations

   The email sign-in settings are optional locally. With `RESEND_API_KEY` empty, the sign-in link is printed in the dev server's console instead of being emailed. Open it in the browser to sign in.
3. Create the database tables:
   ```sh
   npx prisma migrate dev
   ```
4. Start the dev server at http://localhost:3000:
   ```sh
   npm run dev
   ```

## Deployment settings

Set these in Vercel for Production and Preview, in addition to `DATABASE_URL` and `DIRECT_URL`:

| Variable | Value |
|---|---|
| `RESEND_API_KEY` | API key from [Resend](https://resend.com). Required in production. |
| `EMAIL_FROM` | `BetterMeet <hello@buildbetter.com>` (the domain must be verified in Resend) |
| `APP_URL` | The production URL. Used for links in sign-in emails, including from preview deployments. |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm test` | Run the unit tests once |
| `npm run test:watch` | Run the tests in watch mode |
| `npm run lint` | Lint the code |
| `npm run build` | Generate the Prisma client, apply migrations, then build (used by Vercel) |

## Code layout

- `src/lib/poll-service.ts`: business rules (create, vote, edit, finalize, list an owner's polls). Talks to storage through the `PollRepository` interface in `src/lib/types.ts`.
- `src/lib/prisma-repo.ts`: the Postgres implementation of that interface.
- `src/lib/auth-service.ts`: email sign-in (request link, confirm link, sessions, sign out). Talks to storage through `AuthRepository` in `src/lib/auth-types.ts`, implemented in `src/lib/prisma-auth-repo.ts`. Emails go through `src/lib/mailer.ts`.
- `src/lib/session.ts`: the `bm_session` cookie, and finding the signed-in user for an API request or a page.
- `src/lib/validation.ts`: input validation, shared by the API and the create form.
- `src/app/api/`: JSON API routes.
- `src/app/p/[id]/`: participant page. `src/app/p/[id]/admin/[token]/`: organizer page.
- `src/app/login/`: sign-in page and link confirmation page. `src/app/my/`: the signed-in person's polls.
- `src/components/`: UI components built on the buildbetter tokens in `src/app/globals.css`.
