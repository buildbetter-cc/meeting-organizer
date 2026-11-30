import { ALREADY_VOTED, ServiceError } from "@/lib/errors";
import type { PollRecord, PollRepository, VoteRecord } from "@/lib/types";

/** In-memory PollRepository for unit tests. */
export function createMemoryRepo(): PollRepository & { polls: Map<string, PollRecord> } {
  const polls = new Map<string, PollRecord>();
  let seq = 0;
  let clock = Date.UTC(2026, 0, 1);
  const nextId = (prefix: string) => `${prefix}${++seq}`;
  const now = () => new Date((clock += 1000));
  const clone = <T>(v: T): T => structuredClone(v);

  function findVote(id: string): VoteRecord | undefined {
    for (const p of polls.values()) {
      const v = p.votes.find((x) => x.id === id);
      if (v) return v;
    }
    return undefined;
  }

  return {
    polls,
    async insertPoll(data) {
      const id = nextId("poll");
      polls.set(id, {
        id,
        title: data.title,
        description: data.description,
        location: data.location,
        organizerName: data.organizerName,
        adminToken: data.adminToken,
        status: "open",
        finalSlotId: null,
        createdAt: now(),
        ownerId: data.ownerId ?? null,
        slots: data.slots.map((s) => ({ id: nextId("slot"), startAt: s.startAt, endAt: s.endAt })),
        votes: [],
      });
      return { id };
    },
    async findPollById(id) {
      const p = polls.get(id);
      return p ? clone(p) : null;
    },
    async listPollsByOwner(ownerId) {
      return [...polls.values()]
        .filter((p) => p.ownerId === ownerId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((p) => ({
          id: p.id, title: p.title, status: p.status, createdAt: p.createdAt, adminToken: p.adminToken,
          voteCount: p.votes.length,
        }));
    },
    async insertVote(pollId, data) {
      const poll = polls.get(pollId)!;
      const userId = data.userId ?? null;
      // Mirrors the database's unique (pollId, userId) index.
      if (userId && poll.votes.some((v) => v.userId === userId)) {
        throw new ServiceError("conflict", ALREADY_VOTED);
      }
      const id = nextId("vote");
      poll.votes.push({ id, pollId, createdAt: now(), ...clone(data), userId });
      return { id };
    },
    async findVoteByUser(pollId, userId) {
      const v = polls.get(pollId)?.votes.find((x) => x.userId === userId);
      return v ? clone(v) : null;
    },
    async findVoteById(id) {
      const v = findVote(id);
      return v ? clone(v) : null;
    },
    async updateVote(id, data) {
      const v = findVote(id)!;
      v.participantName = data.participantName;
      v.choices = clone(data.choices);
    },
    async closePoll(pollId, finalSlotId) {
      const p = polls.get(pollId)!;
      p.status = "closed";
      p.finalSlotId = finalSlotId;
    },
  };
}
