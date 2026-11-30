import type { AuthRepository, LoginTokenRecord, MailMessage, Mailer, UserRecord } from "@/lib/auth-types";

interface StoredToken extends LoginTokenRecord {
  tokenHash: string;
  createdAt: Date;
}

/** In-memory AuthRepository for unit tests. */
export function createMemoryAuthRepo() {
  const users = new Map<string, UserRecord>();
  const tokens: StoredToken[] = [];
  const sessions = new Map<string, { userId: string; expiresAt: Date }>();
  let seq = 0;

  const repo: AuthRepository = {
    async countLoginTokensSince(email, since) {
      return tokens.filter((t) => t.email === email && t.createdAt >= since).length;
    },
    async insertLoginToken(data) {
      tokens.push({ ...data, usedAt: null });
    },
    async consumeLoginToken(tokenHash, now) {
      const t = tokens.find((x) => x.tokenHash === tokenHash);
      if (!t || t.usedAt || t.expiresAt <= now) return null;
      t.usedAt = now;
      return { email: t.email };
    },
    async findLoginToken(tokenHash) {
      const t = tokens.find((x) => x.tokenHash === tokenHash);
      return t ? { email: t.email, expiresAt: t.expiresAt, usedAt: t.usedAt } : null;
    },
    async upsertUserByEmail(email) {
      for (const u of users.values()) if (u.email === email) return { ...u };
      const user = { id: `user${++seq}`, email, createdAt: new Date() };
      users.set(user.id, user);
      return { ...user };
    },
    async insertSession(data) {
      sessions.set(data.tokenHash, { userId: data.userId, expiresAt: data.expiresAt });
    },
    async findSessionUser(tokenHash, now) {
      const s = sessions.get(tokenHash);
      if (!s || s.expiresAt <= now) return null;
      const u = users.get(s.userId);
      return u ? { ...u } : null;
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash);
    },
  };
  return { repo, users, tokens, sessions };
}

/** A Mailer that records messages instead of sending them. */
export function createFakeMailer(): Mailer & { sent: MailMessage[] } {
  const sent: MailMessage[] = [];
  return {
    sent,
    async send(message) {
      sent.push(message);
    },
  };
}

/** Pulls the sign-in link out of a recorded email. */
export function linkFrom(message: MailMessage): URL {
  const match = message.text.match(/https?:\/\/\S+/);
  if (!match) throw new Error("No link in email");
  return new URL(match[0]);
}
