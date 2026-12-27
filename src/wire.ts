// What the computer's phone server says, as much of it as this app draws.
// The truth is CommandSlate's `client/src/shared/phone.ts` and the engine
// wire; a field not named here is simply not read.

export const PATHS = { begin: "/api/pair/begin", wait: "/api/pair/wait", act: "/api/act", live: "/api/live" } as const;
/** The pairing link's fragment. */
export const PAIR_FRAGMENT = "pair=";

export type PhoneThread = {
  id: string;
  title: string;
  /** The space it is in; empty for a thread with none. */
  space: string;
  waiting?: "question" | "approval" | "you";
  /** `you`: what its agent said it needs. */
  note?: string;
  working: boolean;
  /** ISO 8601. */
  at: string;
};

export type ChatMessage = {
  id: string;
  seq: number;
  kind: "user" | "relay" | "assistant" | "thinking" | "tool" | "error" | "compaction";
  text: string;
  at: number;
  detail?: string;
  diff?: string;
  result?: string;
  resultIsError?: boolean;
  tool?: string;
  resolvedAt?: number;
  cancelled?: boolean;
  operatorAnswers?: { question: string; answer: string }[];
};

export type ToolApproval = {
  requestId: string;
  tool: string;
  input: Record<string, unknown>;
  reason?: string;
};

export type OperatorQuestion = {
  requestId: string;
  question: string;
  multi: boolean;
  options: { label: string; description?: string }[];
  allowFreeText: boolean;
};

export type QueuedTurn = { id: string; text: string };

/** A chat read, whole or as what moved since the last. */
export type ChatUpdate = {
  type: "threadChat" | "threadChatUpdate";
  threadId: string;
  full?: boolean;
  delta?: boolean;
  epoch?: number;
  version?: number;
  cursor?: string;
  more?: boolean;
  messages?: ChatMessage[];
  removed?: string[];
  working?: boolean | null;
  waking?: boolean | null;
  approvals?: ToolApproval[] | null;
  question?: OperatorQuestion | null;
  queued?: QueuedTurn[] | null;
  repoRequest?: { repo: string } | null;
};

/** A project a thread can be started in. Its id is the computer's own; an empty name is the home of threads with no project. */
export type PhoneProject = { id: string; name: string };

/** The chat this app holds. */
export type Chat = {
  threadId: string;
  working: boolean;
  waking?: boolean;
  more: boolean;
  messages: ChatMessage[];
  approvals?: ToolApproval[];
  question?: OperatorQuestion;
  queued?: QueuedTurn[];
  repoRequest?: { repo: string };
  sync?: { epoch: number; version: number; cursor?: string };
};

export type News =
  | { event: "engine"; data: { ready: boolean } }
  | { event: "threads"; data: PhoneThread[] }
  | { event: "projects"; data: PhoneProject[] }
  | { event: "chat"; data: ChatUpdate }
  | { event: "gone"; data: { thread: string } }
  | { event: "revoked"; data: Record<string, never> };

export type Refusal = "unpaired" | "pairingClosed" | "tooMany" | "refused" | "failed";

export type Act =
  | { verb: "earlier"; thread: string; before: string }
  | { verb: "reply"; thread: string; text: string }
  | { verb: "stopTurn"; thread: string }
  | { verb: "answer"; thread: string; requestId: string; dismissed: true }
  | { verb: "answer"; thread: string; requestId: string; selected: string[]; freeText?: string }
  | { verb: "approve"; thread: string; requestId: string; allow: boolean }
  | { verb: "start"; project: string; text: string };

/** What an ask answers: the chat page an `earlier` asked for, or the thread a `start` made. */
export type Done = { page?: ChatUpdate; thread?: string };

export type Answer = { dismissed: true } | { selected: string[]; freeText?: string };
