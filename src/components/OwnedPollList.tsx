import Link from "next/link";
import type { OwnedPoll } from "@/lib/types";
import { Button } from "./Button";
import { Pill } from "./Pill";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The owner's polls with their participant and admin links. */
export function OwnedPollList({ polls }: { polls: OwnedPoll[] }) {
  if (polls.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-lg border border-dashed border-line p-6">
        <p className="m-0 text-ink-muted">You haven&apos;t created any polls while signed in yet.</p>
        <Button href="/" variant="secondary">Create a poll</Button>
      </div>
    );
  }

  return (
    <ul className="m-0 flex list-none flex-col gap-4 p-0">
      {polls.map((poll) => {
        const votes = `${poll.voteCount} ${poll.voteCount === 1 ? "vote" : "votes"}`;
        return (
          <li key={poll.id} className="flex flex-col gap-3 rounded-lg border border-line bg-surface-raised p-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="m-0 font-display text-heading-3 text-ink">{poll.title}</h2>
              <Pill tone={poll.status === "open" ? "accent" : "neutral"}>{poll.status === "open" ? "Open" : "Closed"}</Pill>
            </div>
            <p className="m-0 text-body-sm text-ink-muted">
              Created <time dateTime={poll.createdAt}>{dateFmt.format(new Date(poll.createdAt))}</time> · {votes}
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <Link href={`/p/${poll.id}`} className="text-accent underline-offset-4 hover:underline">
                Participant link
              </Link>
              <Link href={`/p/${poll.id}/admin/${poll.adminToken}`} className="text-accent underline-offset-4 hover:underline">
                Admin link
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
