// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createPrismaAuthRepo } from "./prisma-auth-repo";

const now = new Date("2026-12-01T09:00:00Z");
const later = new Date("2026-12-01T09:15:00Z");
const user = { id: "u1", email: "ann@example.com", createdAt: now };

function fakeDb() {
  const db = {
    loginToken: { count: vi.fn(async () => 3), create: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn() },
    user: { upsert: vi.fn(async () => user) },
    session: { create: vi.fn(), findUnique: vi.fn(), deleteMany: vi.fn() },
  };
  return { db, repo: createPrismaAuthRepo(db as unknown as PrismaClient) };
}

describe("createPrismaAuthRepo", () => {
  it("counts recent tokens for an email", async () => {
    const { db, repo } = fakeDb();
    expect(await repo.countLoginTokensSince("ann@example.com", now)).toBe(3);
    expect(db.loginToken.count).toHaveBeenCalledWith({ where: { email: "ann@example.com", createdAt: { gte: now } } });
  });

  it("inserts a login token", async () => {
    const { db, repo } = fakeDb();
    const data = { email: "ann@example.com", tokenHash: "h", expiresAt: later, createdAt: now };
    await repo.insertLoginToken(data);
    expect(db.loginToken.create).toHaveBeenCalledWith({ data });
  });

  it("consumes a token with a conditional update", async () => {
    const { db, repo } = fakeDb();
    db.loginToken.updateMany.mockResolvedValue({ count: 1 });
    db.loginToken.findUnique.mockResolvedValue({ email: "ann@example.com" });
    expect(await repo.consumeLoginToken("h", now)).toEqual({ email: "ann@example.com" });
    expect(db.loginToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: "h", usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
  });

  it("returns null when no token was updated", async () => {
    const { db, repo } = fakeDb();
    db.loginToken.updateMany.mockResolvedValue({ count: 0 });
    expect(await repo.consumeLoginToken("h", now)).toBeNull();
    expect(db.loginToken.findUnique).not.toHaveBeenCalled();
  });

  it("finds a token by hash", async () => {
    const { db, repo } = fakeDb();
    db.loginToken.findUnique.mockResolvedValue({ email: "a", expiresAt: later, usedAt: null });
    expect(await repo.findLoginToken("h")).toEqual({ email: "a", expiresAt: later, usedAt: null });
  });

  it("upserts a user by email", async () => {
    const { db, repo } = fakeDb();
    expect(await repo.upsertUserByEmail("ann@example.com")).toEqual(user);
    expect(db.user.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: "ann@example.com" }, create: { email: "ann@example.com" }, update: {} }),
    );
  });

  it("inserts a session", async () => {
    const { db, repo } = fakeDb();
    await repo.insertSession({ userId: "u1", tokenHash: "s", expiresAt: later });
    expect(db.session.create).toHaveBeenCalledWith({ data: { userId: "u1", tokenHash: "s", expiresAt: later } });
  });

  it("returns the user for a live session only", async () => {
    const { db, repo } = fakeDb();
    db.session.findUnique
      .mockResolvedValueOnce({ expiresAt: later, user })
      .mockResolvedValueOnce({ expiresAt: now, user })
      .mockResolvedValueOnce(null);
    expect(await repo.findSessionUser("s", now)).toEqual(user);
    expect(await repo.findSessionUser("s", now)).toBeNull();
    expect(await repo.findSessionUser("s", now)).toBeNull();
  });

  it("deletes a session by hash", async () => {
    const { db, repo } = fakeDb();
    await repo.deleteSession("s");
    expect(db.session.deleteMany).toHaveBeenCalledWith({ where: { tokenHash: "s" } });
  });
});
