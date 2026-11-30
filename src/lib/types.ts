export type AnswerValue = "yes" | "no";
export type PollStatusValue = "open" | "closed";

export interface Choice {
  slotId: string;
  answer: AnswerValue;
}

export interface SlotRecord {
  id: string;
  startAt: Date;
  endAt: Date;
}

export interface VoteRecord {
  id: string;
  pollId: string;
  participantName: string;
  editToken: string;
  createdAt: Date;
  choices: Choice[];
}

export interface PollRecord {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  organizerName: string;
  adminToken: string;
  status: PollStatusValue;
  finalSlotId: string | null;
  createdAt: Date;
  /** The account that created the poll while signed in. Never exposed publicly. */
  ownerId: string | null;
  slots: SlotRecord[];
  votes: VoteRecord[];
}

/** A poll as anyone with the participant link may see it: no tokens, ISO date strings. */
export interface PublicPoll {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  organizerName: string;
  status: PollStatusValue;
  finalSlotId: string | null;
  createdAt: string;
  slots: { id: string; startAt: string; endAt: string }[];
  votes: { id: string; participantName: string; choices: Choice[] }[];
}

export interface NewPollData {
  title: string;
  description: string | null;
  location: string | null;
  organizerName: string;
  adminToken: string;
  ownerId?: string | null;
  slots: { startAt: Date; endAt: Date }[];
}

/** The signed-in person making a request. */
export interface Viewer {
  userId: string;
}

/** A row on the owner's "My polls" page, as stored. */
export interface OwnedPollRow {
  id: string;
  title: string;
  status: PollStatusValue;
  createdAt: Date;
  adminToken: string;
  voteCount: number;
}

/** A row on the owner's "My polls" page, as sent to the owner. */
export interface OwnedPoll {
  id: string;
  title: string;
  status: PollStatusValue;
  createdAt: string;
  adminToken: string;
  voteCount: number;
}

export interface NewVoteData {
  participantName: string;
  editToken: string;
  choices: Choice[];
}

/** Storage used by the poll service. Implemented with Prisma in production and in memory in tests. */
export interface PollRepository {
  insertPoll(data: NewPollData): Promise<{ id: string }>;
  findPollById(id: string): Promise<PollRecord | null>;
  /** Polls owned by an account, newest first. */
  listPollsByOwner(ownerId: string): Promise<OwnedPollRow[]>;
  insertVote(pollId: string, data: NewVoteData): Promise<{ id: string }>;
  findVoteById(id: string): Promise<VoteRecord | null>;
  updateVote(id: string, data: { participantName: string; choices: Choice[] }): Promise<void>;
  closePoll(pollId: string, finalSlotId: string): Promise<void>;
}
