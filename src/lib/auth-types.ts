export interface UserRecord {
  id: string;
  email: string;
  createdAt: Date;
}

export interface LoginTokenRecord {
  email: string;
  expiresAt: Date;
  usedAt: Date | null;
}

/** Storage used by the auth service. Implemented with Prisma in production and in memory in tests. */
export interface AuthRepository {
  /** How many sign-in links were requested for this email at or after `since`. */
  countLoginTokensSince(email: string, since: Date): Promise<number>;
  insertLoginToken(data: { email: string; tokenHash: string; expiresAt: Date; createdAt: Date }): Promise<void>;
  /**
   * Atomically marks an unused, unexpired token as used at `now`.
   * Returns the token's email, or null if it is unknown, used or expired.
   */
  consumeLoginToken(tokenHash: string, now: Date): Promise<{ email: string } | null>;
  findLoginToken(tokenHash: string): Promise<LoginTokenRecord | null>;
  /** Returns the user with this (normalized) email, creating one if none exists. */
  upsertUserByEmail(email: string): Promise<UserRecord>;
  insertSession(data: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  /** The user for a session that has not expired at `now`, or null. */
  findSessionUser(tokenHash: string, now: Date): Promise<UserRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}
