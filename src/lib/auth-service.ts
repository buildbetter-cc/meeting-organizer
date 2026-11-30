import type { AuthRepository, Mailer, UserRecord } from "./auth-types";
import { safeNextPath } from "./auth-paths";
import { ServiceError } from "./errors";
import { generateToken, hashToken } from "./tokens";
import { validateEmail } from "./validation";

const MINUTE = 60 * 1000;
export const LOGIN_LINK_TTL_MS = 15 * MINUTE;
export const LOGIN_REQUEST_WINDOW_MS = 15 * MINUTE;
export const LOGIN_REQUEST_LIMIT = 5;
export const SESSION_TTL_MS = 30 * 24 * 60 * MINUTE;

export interface AuthServiceOptions {
  appUrl: string;
  now?: () => Date;
  newToken?: () => string;
}

export interface SignedIn {
  user: UserRecord;
  sessionToken: string;
  expiresAt: Date;
  next: string;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function signInEmail(to: string, link: string) {
  return {
    to,
    subject: "Sign in to BetterMeet",
    text: [
      "Use this link to sign in to BetterMeet:",
      "",
      link,
      "",
      "The link works once and expires in 15 minutes.",
      "If you didn't ask to sign in, you can ignore this email.",
    ].join("\n"),
    html: [
      "<p>Use this link to sign in to BetterMeet:</p>",
      `<p><a href="${escapeHtml(link)}">Sign in to BetterMeet</a></p>`,
      "<p>The link works once and expires in 15 minutes.<br>If you didn't ask to sign in, you can ignore this email.</p>",
    ].join("\n"),
  };
}

export function createAuthService(repo: AuthRepository, mailer: Mailer, options: AuthServiceOptions) {
  const now = options.now ?? (() => new Date());
  const newToken = options.newToken ?? generateToken;

  return {
    /** Emails a one-time sign-in link. Resolves the same way whether or not an account exists. */
    async requestLink(input: unknown): Promise<void> {
      const email = validateEmail(input);
      if (!email.ok) throw new ServiceError("validation", "Check the highlighted fields.", email.errors);
      const next = safeNextPath(isRecord(input) ? input.next : undefined);
      const at = now();

      const recent = await repo.countLoginTokensSince(email.value, new Date(at.getTime() - LOGIN_REQUEST_WINDOW_MS));
      if (recent >= LOGIN_REQUEST_LIMIT) {
        throw new ServiceError("rate_limited", "Too many sign-in links were requested for this email. Try again in 15 minutes.");
      }

      const token = newToken();
      await repo.insertLoginToken({
        email: email.value,
        tokenHash: hashToken(token),
        expiresAt: new Date(at.getTime() + LOGIN_LINK_TTL_MS),
        createdAt: at,
      });

      const url = new URL("/login/verify", options.appUrl);
      url.searchParams.set("token", token);
      if (next !== "/") url.searchParams.set("next", next);
      await mailer.send(signInEmail(email.value, url.toString()));
    },

    /** Uses up a sign-in link, creating the account on first sign-in, and starts a session. */
    async verifyLink(input: unknown): Promise<SignedIn> {
      const body = isRecord(input) ? input : {};
      const token = typeof body.token === "string" ? body.token : "";
      const invalid = new ServiceError("validation", "This sign-in link is no longer valid. Request a new one.");
      if (!token) throw invalid;

      const at = now();
      const tokenHash = hashToken(token);
      const consumed = await repo.consumeLoginToken(tokenHash, at);
      if (!consumed) {
        const existing = await repo.findLoginToken(tokenHash);
        if (existing && !existing.usedAt && existing.expiresAt <= at) {
          throw new ServiceError("validation", "This sign-in link has expired. Request a new one.");
        }
        throw invalid;
      }

      const user = await repo.upsertUserByEmail(consumed.email);
      const sessionToken = newToken();
      const expiresAt = new Date(at.getTime() + SESSION_TTL_MS);
      await repo.insertSession({ userId: user.id, tokenHash: hashToken(sessionToken), expiresAt });
      return { user, sessionToken, expiresAt, next: safeNextPath(body.next) };
    },

    /** The signed-in user for a session cookie value, or null. */
    async getUserBySessionToken(token: string | null | undefined): Promise<UserRecord | null> {
      if (!token) return null;
      return repo.findSessionUser(hashToken(token), now());
    },

    async logout(token: string | null | undefined): Promise<void> {
      if (token) await repo.deleteSession(hashToken(token));
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
