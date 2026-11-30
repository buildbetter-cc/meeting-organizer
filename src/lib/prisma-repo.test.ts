// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { createPrismaRepo, toPollRecord, toVoteRecord } from "./prisma-repo";

const date = new Date("2026-12-01T00:00:00Z");
const voteRow = {
  id: "v1", pollId: "p1", participantName: "Bo", editToken: "e", createdAt: date, userId: null,
  choices: [{ voteId: "v1", slotId: "s1", answer: "yes" as const }],
};
const pollRow = {
  id: "p1", title: "T", description: null, location: "Room", organizerName: "Ann", adminToken: "a",
  status: "open" as const, finalSlotId: null, createdAt: date, ownerId: null,
  slots: [{ id: "s1", pollId: "p1", startAt: date, endAt: date }],
  votes: [voteRow],
};

function fakeDb() {
  const db = {
    poll: { create: vi.fn(async () => ({ id: "p1" })), findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
    vote: { create: vi.fn<(args: unknown) => Promise<{ id: string }>>(async () => ({ id: "v1" })), findUnique: vi.fn(), update: vi.fn(() => "update-op") },
    voteChoice: { deleteMany: vi.fn(() => "delete-op") },
    $transaction: vi.fn(async () => []),
  };
  return { db, repo: createPrismaRepo(db as unknown as PrismaClient) };
}

describe("row mapping", () => {
  it("maps a vote row to a vote record", () => {
    expect(toVoteRecord(voteRow)).toEqual({
      id: "v1", pollId: "p1", participantName: "Bo", editToken: "e", createdAt: date, userId: null,
      choices: [{ slotId: "s1", answer: "yes" }],
    });
  });

  it("maps a poll row to a poll record", () => {
    const record = toPollRecord(pollRow);
    expect(record.slots).toEqual([{ id: "s1", startAt: date, endAt: date }]);
    expect(record.votes[0].choices).toEqual([{ slotId: "s1", answer: "yes" }]);
    expect(record.location).toBe("Room");
    expect(record.ownerId).toBeNull();
  });
});

describe("createPrismaRepo", () => {
  it("creates a poll with nested slots", async () => {
    const { db, repo } = fakeDb();
    const result = await repo.insertPoll({
      title: "T", description: null, location: null, organizerName: "Ann", adminToken: "a",
      slots: [{ startAt: date, endAt: date }],
    });
    expect(result).toEqual({ id: "p1" });
    expect(db.poll.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ slots: { create: [{ startAt: date, endAt: date }] } }),
      }),
    );
  });

  it("stores the owner, defaulting to none", async () => {
    const { db, repo } = fakeDb();
    const base = { title: "T", description: null, location: null, organizerName: "Ann", adminToken: "a", slots: [] };
    await repo.insertPoll({ ...base, ownerId: "u1" });
    await repo.insertPoll(base);
    expect(db.poll.create).toHaveBeenNthCalledWith(1, expect.objectContaining({ data: expect.objectContaining({ ownerId: "u1" }) }));
    expect(db.poll.create).toHaveBeenNthCalledWith(2, expect.objectContaining({ data: expect.objectContaining({ ownerId: null }) }));
  });

  it("lists an owner's polls newest first with vote counts", async () => {
    const { db, repo } = fakeDb();
    db.poll.findMany.mockResolvedValue([
      { id: "p2", title: "B", status: "open", createdAt: date, adminToken: "a2", _count: { votes: 3 } },
    ]);
    expect(await repo.listPollsByOwner("u1")).toEqual([
      { id: "p2", title: "B", status: "open", createdAt: date, adminToken: "a2", voteCount: 3 },
    ]);
    expect(db.poll.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ownerId: "u1" }, orderBy: { createdAt: "desc" } }),
    );
  });

  it("finds a poll, or returns null", async () => {
    const { db, repo } = fakeDb();
    db.poll.findUnique.mockResolvedValueOnce(pollRow).mockResolvedValueOnce(null);
    expect((await repo.findPollById("p1"))?.id).toBe("p1");
    expect(await repo.findPollById("nope")).toBeNull();
  });

  it("creates a vote with nested choices", async () => {
    const { db, repo } = fakeDb();
    await repo.insertVote("p1", { participantName: "Bo", editToken: "e", choices: [{ slotId: "s1", answer: "no" }] });
    expect(db.vote.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ pollId: "p1", choices: { create: [{ slotId: "s1", answer: "no" }] } }),
      }),
    );
  });

  it("stores the voter's account, defaulting to none", async () => {
    const { db, repo } = fakeDb();
    await repo.insertVote("p1", { participantName: "Bo", editToken: "e", userId: "u1", choices: [] });
    await repo.insertVote("p1", { participantName: "Cy", editToken: "e", choices: [] });
    expect(db.vote.create).toHaveBeenNthCalledWith(1, expect.objectContaining({ data: expect.objectContaining({ userId: "u1" }) }));
    expect(db.vote.create).toHaveBeenNthCalledWith(2, expect.objectContaining({ data: expect.objectContaining({ userId: null }) }));
  });

  it("turns a duplicate (pollId, userId) into a conflict error", async () => {
    const { db, repo } = fakeDb();
    db.vote.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "6" }),
    );
    await expect(repo.insertVote("p1", { participantName: "Bo", editToken: "e", userId: "u1", choices: [] }))
      .rejects.toMatchObject({ name: "ServiceError", code: "conflict" });
  });

  it("rethrows other database errors", async () => {
    const { db, repo } = fakeDb();
    db.vote.create.mockRejectedValueOnce(new Error("db down"));
    await expect(repo.insertVote("p1", { participantName: "Bo", editToken: "e", choices: [] })).rejects.toThrow("db down");
  });

  it("finds an account's vote in a poll by the unique key", async () => {
    const { db, repo } = fakeDb();
    db.vote.findUnique.mockResolvedValueOnce({ ...voteRow, userId: "u1" }).mockResolvedValueOnce(null);
    expect((await repo.findVoteByUser("p1", "u1"))?.userId).toBe("u1");
    expect(db.vote.findUnique).toHaveBeenCalledWith({
      where: { pollId_userId: { pollId: "p1", userId: "u1" } },
      include: { choices: true },
    });
    expect(await repo.findVoteByUser("p1", "u2")).toBeNull();
  });

  it("finds a vote, or returns null", async () => {
    const { db, repo } = fakeDb();
    db.vote.findUnique.mockResolvedValueOnce(voteRow).mockResolvedValueOnce(null);
    expect((await repo.findVoteById("v1"))?.participantName).toBe("Bo");
    expect(await repo.findVoteById("nope")).toBeNull();
  });

  it("replaces a vote's choices in one transaction", async () => {
    const { db, repo } = fakeDb();
    await repo.updateVote("v1", { participantName: "Bob", choices: [{ slotId: "s1", answer: "yes" }] });
    expect(db.voteChoice.deleteMany).toHaveBeenCalledWith({ where: { voteId: "v1" } });
    expect(db.$transaction).toHaveBeenCalledWith(["delete-op", "update-op"]);
  });

  it("closes only an open poll", async () => {
    const { db, repo } = fakeDb();
    await repo.closePoll("p1", "s1");
    expect(db.poll.updateMany).toHaveBeenCalledWith({
      where: { id: "p1", status: "open" },
      data: { status: "closed", finalSlotId: "s1" },
    });
  });
});
