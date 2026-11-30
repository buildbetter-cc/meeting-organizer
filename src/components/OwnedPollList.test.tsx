import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatDate } from "@/lib/format";
import type { OwnedPoll } from "@/lib/types";
import { OwnedPollList } from "./OwnedPollList";

const polls: OwnedPoll[] = [
  { id: "p2", title: "Retro", status: "open", createdAt: "2026-11-30T10:00:00.000Z", adminToken: "a2", voteCount: 3 },
  { id: "p1", title: "Kickoff", status: "closed", createdAt: "2026-11-24T10:00:00.000Z", adminToken: "a1", voteCount: 1 },
];

describe("OwnedPollList", () => {
  it("lists polls in the given order with status, date, votes and links", () => {
    render(<OwnedPollList polls={polls} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => within(li).getByRole("heading").textContent)).toEqual(["Retro", "Kickoff"]);

    const retro = within(items[0]);
    expect(retro.getByText("Open")).toBeInTheDocument();
    expect(retro.getByText(/3 votes/)).toBeInTheDocument();
    expect(retro.getByText(formatDate("2026-11-30T10:00:00.000Z"))).toHaveAttribute("datetime", "2026-11-30T10:00:00.000Z");
    expect(retro.getByRole("link", { name: "Participant link" })).toHaveAttribute("href", "/p/p2");
    expect(retro.getByRole("link", { name: "Admin link" })).toHaveAttribute("href", "/p/p2/admin/a2");

    const kickoff = within(items[1]);
    expect(kickoff.getByText("Closed")).toBeInTheDocument();
    expect(kickoff.getByText(/1 vote$/)).toBeInTheDocument();
  });

  it("shows an empty state with a link to create a poll", () => {
    render(<OwnedPollList polls={[]} />);
    expect(screen.getByText(/haven't created any polls/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a poll" })).toHaveAttribute("href", "/");
  });
});
