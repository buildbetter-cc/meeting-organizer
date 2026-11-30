import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const service = vi.hoisted(() => ({ listOwnedPolls: vi.fn() }));
const session = vi.hoisted(() => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/service", () => ({ getPollService: () => service }));
vi.mock("@/lib/session", () => session);
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));

import MyPollsPage from "./page";

beforeEach(() => vi.clearAllMocks());

describe("My polls page", () => {
  it("sends signed-out visitors to sign in, returning to /my", async () => {
    session.getCurrentUser.mockResolvedValue(null);
    await expect(MyPollsPage()).rejects.toThrow("NEXT_REDIRECT /login?next=%2Fmy");
    expect(service.listOwnedPolls).not.toHaveBeenCalled();
  });

  it("lists the signed-in person's polls", async () => {
    session.getCurrentUser.mockResolvedValue({ id: "u1", email: "ann@example.com", createdAt: new Date() });
    service.listOwnedPolls.mockResolvedValue([
      { id: "p2", title: "Retro", status: "open", createdAt: "2026-11-30T10:00:00.000Z", adminToken: "a2", voteCount: 3 },
      { id: "p1", title: "Kickoff", status: "closed", createdAt: "2026-11-24T10:00:00.000Z", adminToken: "a1", voteCount: 5 },
    ]);
    render(await MyPollsPage());
    expect(service.listOwnedPolls).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading", { level: 1, name: "Your polls" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Retro", "Kickoff"]);
  });

  it("shows the empty state", async () => {
    session.getCurrentUser.mockResolvedValue({ id: "u1", email: "ann@example.com", createdAt: new Date() });
    service.listOwnedPolls.mockResolvedValue([]);
    render(await MyPollsPage());
    expect(screen.getByRole("link", { name: "Create a poll" })).toBeInTheDocument();
  });
});
