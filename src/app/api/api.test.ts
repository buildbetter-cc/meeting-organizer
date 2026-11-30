// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPollService, type PollService } from "@/lib/poll-service";
import type { AuthService } from "@/lib/auth-service";
import { createTestAuth } from "@/test/auth-helpers";
import { createMemoryRepo } from "@/test/memory-repo";

const holder = vi.hoisted(() => ({
  service: undefined as unknown as PollService,
  auth: undefined as unknown as AuthService,
}));
vi.mock("@/lib/service", () => ({ getPollService: () => holder.service, getAuthService: () => holder.auth }));

import { POST as createPoll } from "./polls/route";
import { GET as getPoll } from "./polls/[id]/route";
import { POST as castVote } from "./polls/[id]/votes/route";
import { POST as finalize } from "./polls/[id]/finalize/route";
import { PUT as updateVote } from "./votes/[voteId]/route";
import { GET as myPolls } from "./me/polls/route";

const json = (body: unknown, method = "POST", cookie?: string) =>
  new Request("http://localhost/api", {
    method,
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: cookie ? { cookie } : {},
  });
const getReq = (cookie?: string) => new Request("http://localhost/api", cookie ? { headers: { cookie } } : {});
let signIn: ReturnType<typeof createTestAuth>["signIn"];
const params = <T>(p: T) => ({ params: Promise.resolve(p) });

const pollBody = {
  title: "Retro",
  organizerName: "Ann",
  slots: [{ startAt: "2026-12-01T03:00:00Z", endAt: "2026-12-01T04:00:00Z" }],
};

async function newPoll() {
  const res = await createPoll(json(pollBody));
  const { pollId, adminToken } = await res.json();
  const poll = await (await getPoll(getReq(), params({ id: pollId }))).json();
  return { pollId, adminToken, slotId: poll.slots[0].id as string };
}

let repo: ReturnType<typeof createMemoryRepo>;

beforeEach(() => {
  repo = createMemoryRepo();
  holder.service = createPollService(repo);
  const testAuth = createTestAuth();
  holder.auth = testAuth.auth;
  signIn = testAuth.signIn;
});

describe("POST /api/polls", () => {
  it("creates a poll and returns 201", async () => {
    const res = await createPoll(json(pollBody));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ pollId: expect.any(String), adminToken: expect.any(String) });
  });

  it("returns 400 with field errors for invalid input", async () => {
    const res = await createPoll(json({ ...pollBody, slots: [] }));
    expect(res.status).toBe(400);
    expect((await res.json()).fields).toEqual({ slots: "Add at least one time slot." });
  });

  it("returns 400 for malformed JSON", async () => {
    expect((await createPoll(json("{"))).status).toBe(400);
  });
});

describe("GET /api/polls/:id", () => {
  it("returns the public poll", async () => {
    const { pollId } = await newPoll();
    const res = await getPoll(getReq(), params({ id: pollId }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.title).toBe("Retro");
    expect(body).not.toHaveProperty("adminToken");
  });

  it("returns 404 for an unknown poll", async () => {
    expect((await getPoll(getReq(), params({ id: "nope" }))).status).toBe(404);
  });
});

describe("POST /api/polls/:id/votes and PUT /api/votes/:voteId", () => {
  it("casts and then edits a vote", async () => {
    const { pollId, slotId } = await newPoll();
    const cast = await castVote(json({ participantName: "Bo", choices: [{ slotId, answer: "no" }] }), params({ id: pollId }));
    expect(cast.status).toBe(201);
    const { voteId, editToken } = await cast.json();

    const edit = await updateVote(
      json({ editToken, participantName: "Bo", choices: [{ slotId, answer: "yes" }] }, "PUT"),
      params({ voteId }),
    );
    expect(edit.status).toBe(200);
    const poll = await (await getPoll(getReq(), params({ id: pollId }))).json();
    expect(poll.votes[0].choices).toEqual([{ slotId, answer: "yes" }]);
  });

  it("returns 403 when editing with the wrong token", async () => {
    const { pollId, slotId } = await newPoll();
    const choices = [{ slotId, answer: "no" }];
    const { voteId } = await (await castVote(json({ participantName: "Bo", choices }), params({ id: pollId }))).json();
    const res = await updateVote(json({ editToken: "wrong", participantName: "Bo", choices }, "PUT"), params({ voteId }));
    expect(res.status).toBe(403);
  });
});

describe("POST /api/polls/:id/finalize", () => {
  it("closes the poll, after which votes get 409", async () => {
    const { pollId, adminToken, slotId } = await newPoll();
    const res = await finalize(json({ adminToken, slotId }), params({ id: pollId }));
    expect(res.status).toBe(200);
    const vote = await castVote(json({ participantName: "Bo", choices: [{ slotId, answer: "yes" }] }), params({ id: pollId }));
    expect(vote.status).toBe(409);
  });

  it("returns 403 for the wrong admin token", async () => {
    const { pollId, slotId } = await newPoll();
    expect((await finalize(json({ adminToken: "wrong", slotId }), params({ id: pollId }))).status).toBe(403);
  });
});

describe("poll ownership", () => {
  it("owns a poll created with a session, and not one created without", async () => {
    const ann = await signIn("ann@example.com");
    const owned = await (await createPoll(json(pollBody, "POST", ann.cookie))).json();
    const anonymous = await (await createPoll(json(pollBody))).json();
    expect(repo.polls.get(owned.pollId)!.ownerId).toBe(ann.userId);
    expect(repo.polls.get(anonymous.pollId)!.ownerId).toBeNull();
    expect(owned).toEqual({ pollId: expect.any(String), adminToken: expect.any(String) });
  });

  it("treats an unknown session as signed out", async () => {
    const res = await createPoll(json(pollBody, "POST", "bm_session=bogus"));
    expect(res.status).toBe(201);
    expect(repo.polls.get((await res.json()).pollId)!.ownerId).toBeNull();
  });

  it("never exposes the owner in the public poll", async () => {
    const ann = await signIn("ann@example.com");
    const { pollId } = await (await createPoll(json(pollBody, "POST", ann.cookie))).json();
    const body = await (await getPoll(getReq(), params({ id: pollId }))).json();
    expect(body).not.toHaveProperty("ownerId");
    expect(JSON.stringify(body)).not.toContain(ann.userId);
  });
});

describe("GET /api/me/polls", () => {
  it("lists only the signed-in person's polls, newest first", async () => {
    const ann = await signIn("ann@example.com");
    const bob = await signIn("bob@example.com");
    const first = await (await createPoll(json({ ...pollBody, title: "Kickoff" }, "POST", ann.cookie))).json();
    const second = await (await createPoll(json({ ...pollBody, title: "Retro" }, "POST", ann.cookie))).json();
    await createPoll(json({ ...pollBody, title: "Bob's" }, "POST", bob.cookie));

    const res = await myPolls(getReq(ann.cookie));
    expect(res.status).toBe(200);
    const { polls } = await res.json();
    expect(polls.map((p: { title: string }) => p.title)).toEqual(["Retro", "Kickoff"]);
    expect(polls[0]).toEqual({
      id: second.pollId, title: "Retro", status: "open", createdAt: expect.any(String),
      adminToken: second.adminToken, voteCount: 0,
    });
    expect(polls[1].adminToken).toBe(first.adminToken);
  });

  it("returns 401 without a valid session", async () => {
    expect((await myPolls(getReq())).status).toBe(401);
    expect((await myPolls(getReq("bm_session=bogus"))).status).toBe(401);
  });
});

describe("account-linked votes over the API", () => {
  const ballot = (slotId: string, answer = "no") => ({ participantName: "Bob", choices: [{ slotId, answer }] });

  it("links a signed-in vote and rejects a second one with 409", async () => {
    const bob = await signIn("bob@example.com");
    const { pollId, slotId } = await newPoll();
    const first = await castVote(json(ballot(slotId), "POST", bob.cookie), params({ id: pollId }));
    expect(first.status).toBe(201);
    expect(await first.json()).toEqual({ voteId: expect.any(String), editToken: expect.any(String) });

    const second = await castVote(json(ballot(slotId), "POST", bob.cookie), params({ id: pollId }));
    expect(second.status).toBe(409);
    expect((await second.json()).error).toMatch(/already voted/);
  });

  it("lets the signed-in voter edit by session, and refuses another account", async () => {
    const bob = await signIn("bob@example.com");
    const ann = await signIn("ann@example.com");
    const { pollId, slotId } = await newPoll();
    const { voteId, editToken } = await (await castVote(json(ballot(slotId), "POST", bob.cookie), params({ id: pollId }))).json();

    const own = await updateVote(json(ballot(slotId, "yes"), "PUT", bob.cookie), params({ voteId }));
    expect(own.status).toBe(200);

    const other = await updateVote(json(ballot(slotId, "no"), "PUT", ann.cookie), params({ voteId }));
    expect(other.status).toBe(403);

    const signedOut = await updateVote(json({ ...ballot(slotId, "no"), editToken }, "PUT"), params({ voteId }));
    expect(signedOut.status).toBe(200);
  });

  it("does not expose the voter's account in the public poll", async () => {
    const bob = await signIn("bob@example.com");
    const { pollId, slotId } = await newPoll();
    await castVote(json(ballot(slotId), "POST", bob.cookie), params({ id: pollId }));
    const body = await (await getPoll(getReq(), params({ id: pollId }))).json();
    expect(body.votes[0]).toEqual({ id: expect.any(String), participantName: "Bob", choices: [{ slotId, answer: "no" }] });
    expect(JSON.stringify(body)).not.toContain(bob.userId);
  });
});
