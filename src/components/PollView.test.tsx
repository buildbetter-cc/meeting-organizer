import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { queueFetch } from "@/test/next-mocks";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makePoll } from "@/test/fixtures";
import { saveMyVote } from "@/lib/vote-storage";
import { PollView } from "./PollView";

vi.mock("next/navigation", async () => {
  const { router } = await import("@/test/next-mocks");
  return { useRouter: () => router };
});

afterEach(() => window.localStorage.clear());

describe("PollView", () => {
  it("shows the results and a blank vote form", () => {
    render(<PollView poll={makePoll()} />);
    expect(screen.getByRole("heading", { name: "Who can make it" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Add your availability" })).toBeInTheDocument();
  });

  it("recognises this browser's stored vote", () => {
    saveMyVote("poll1", { voteId: "v2", editToken: "t" });
    render(<PollView poll={makePoll()} />);
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Edit your availability" })).toBeInTheDocument();
  });

  it("recognises the signed-in person's linked vote on a new device", () => {
    render(<PollView poll={makePoll()} linkedVoteId="v1" />);
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Edit your availability" })).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toHaveValue("Bo");
  });

  it("prefers the linked vote over this browser's stored vote", () => {
    saveMyVote("poll1", { voteId: "v2", editToken: "t" });
    render(<PollView poll={makePoll()} linkedVoteId="v1" />);
    expect(screen.getByLabelText("Your name")).toHaveValue("Bo");
  });

  it("keeps the form filled in after saving a new vote", async () => {
    queueFetch({ status: 201, body: { voteId: "v9", editToken: "t9" } });
    render(<PollView poll={makePoll()} />);
    await userEvent.type(screen.getByLabelText("Your name"), "Dee");
    await userEvent.click(screen.getAllByRole("checkbox")[0]);
    await userEvent.click(screen.getByRole("button", { name: "Save my availability" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    expect(screen.getByRole("heading", { name: "Edit your availability" })).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toHaveValue("Dee");
    expect(screen.getAllByRole("checkbox")[0]).toBeChecked();
    vi.unstubAllGlobals();
  });

  it("hides the vote form when the poll is closed", () => {
    render(<PollView poll={makePoll({ status: "closed", finalSlotId: "s1" })} />);
    expect(screen.queryByRole("heading", { name: /your availability/ })).toBeNull();
  });
});
