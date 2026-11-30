import type { PrismaClient } from "@prisma/client";
import type { AuthRepository } from "./auth-types";

const userSelect = { id: true, email: true, createdAt: true } as const;

export function createPrismaAuthRepo(db: PrismaClient): AuthRepository {
  return {
    async countLoginTokensSince(email, since) {
      return db.loginToken.count({ where: { email, createdAt: { gte: since } } });
    },

    async insertLoginToken(data) {
      await db.loginToken.create({ data });
    },

    async consumeLoginToken(tokenHash, now) {
      // A conditional update, so two concurrent clicks cannot both use the same link.
      const { count } = await db.loginToken.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (count !== 1) return null;
      return db.loginToken.findUnique({ where: { tokenHash }, select: { email: true } });
    },

    async findLoginToken(tokenHash) {
      return db.loginToken.findUnique({
        where: { tokenHash },
        select: { email: true, expiresAt: true, usedAt: true },
      });
    },

    async upsertUserByEmail(email) {
      return db.user.upsert({ where: { email }, create: { email }, update: {}, select: userSelect });
    },

    async insertSession(data) {
      await db.session.create({ data });
    },

    async findSessionUser(tokenHash, now) {
      const row = await db.session.findUnique({ where: { tokenHash }, include: { user: { select: userSelect } } });
      if (!row || row.expiresAt <= now) return null;
      return row.user;
    },

    async deleteSession(tokenHash) {
      await db.session.deleteMany({ where: { tokenHash } });
    },
  };
}
