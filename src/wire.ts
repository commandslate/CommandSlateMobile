// What the computer's phone server says, as much of it as this app draws.
// The truth is CommandSlate's `client/src/shared/phone.ts` and the engine
// wire; a field not named here is simply not read.

export const PATHS = { begin: "/api/pair/begin", wait: "/api/pair/wait", act: "/api/act", live: "/api/live" } as const;
/** The pairing link's fragment. */
export const PAIR_FRAGMENT = "pair=";

export type PhoneThread = {
  /** The teammate that started it. */
  mate?: string;
  id: string;
  title: string;
  /** The space it is in; empty for a thread with none. */
  space: string;
  waiting?: "question" | "approval" | "you";
  /** `you`: what its agent said it needs. */
  note?: string;
  working: boolean;
  pinned?: true;
  away?: "snoozed" | "tidied";
  until?: number;
  group?: string;
  /** The thread it is a sub-thread of. */
  parent?: string;
  /** ISO 8601. */
  at: string;
  /** What the desktop's row says of it. */
  row?: RowFacts;
  /** The name of the other computer it runs on; absent on the operator's own. */
  computer?: string;
  /** What its agent left running after its turn; the thread counts as working for it. */
  watching?: Watching;
  /** It goes to another computer, waits to, or stopped part way. */
  moving?: Moving;
};

export type Making = { id: string; name: string; state: "cloning" | "done" | "failed"; project?: string; why?: string };
/** [to]: the other computer's name. */
export type Moving = { to: string; state: "waiting" | "moving" | "failed"; why?: string };
/** What moving a thread would take along, and where it can go. [why] at the top: nowhere at all. */
export type MovePlan = { from: string; running: boolean; subs: number; repos: { name: string; uncommitted: number }[]; targets: { id: string; name: string; ok: boolean; why?: string }[]; why?: string };

/** Work that runs on between turns: how much of it, how much of that is agents, the first one's name, and since when. */
export type Watching = { count: number; agents?: number; label: string; since: number };
/** A command or monitor an agent runs in the background. */
export type BackgroundWork = { id: string; kind: "command" | "monitor"; label: string; status: string; startedAt: number; endedAt?: number };

export type RowFacts = {
  provider?: string;
  model?: string;
  repo?: string;
  moreRepos?: number;
  branch?: string;
  diff?: { added: number; removed: number };
  ci?: "failed" | "running" | "passed";
  request?: { label: string; merged: boolean };
  ticket?: string;
  state?: { kind: string; count?: number };
  asleep?: boolean;
  workedMs?: number;
};
export type RowPart = "provider" | "title" | "agentState" | "ci" | "diff" | "state" | "repo" | "branch" | "request" | "ticket" | "time" | "active" | "model";
/** The thread row layout picked on the computer, in Settings > Sidebar. */
export type Rows = { lines: { start: RowPart[]; end: RowPart[] }[]; density: "compact" | "comfortable" | "roomy"; fill: "none" | "soft" | "card" | "tone" };
export const STANDARD_ROWS: Rows = {
  lines: [
    { start: ["title"], end: ["ci", "diff"] },
    { start: ["provider", "state", "branch"], end: ["ticket", "request", "agentState"] },
  ],
  density: "comfortable",
  fill: "none",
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
  fatal?: boolean;
  limit?: boolean;
  auth?: boolean;
  compacting?: boolean;
  turnId?: string;
  diffStat?: { added: number; removed: number };
  plan?: ChatTodo[];
  planUpdate?: boolean;
  threadRefs?: { threadId: string; title: string }[];
  switched?: { provider: string; model?: string; effort?: string };
  handoff?: { from: string; to: string };
  forkedFrom?: { threadId: string; title: string };
  brought?: { kind: "side" | "fork"; title: string };
  /** A file the agent showed here; its bytes come when asked for. */
  shown?: { title: string; kind: ShownKind };
};

export type ShownKind = "image" | "page" | "text";
/** A shown file's bytes, base64. */
export type Shown = { title: string; kind: ShownKind; mime: string; data: string };

export type WorkflowAgent = { label: string; phase?: string; state: "queued" | "running" | "done" | "failed"; activity?: string; error?: string; tokens: number; model?: string };
/** A workflow an agent launched: many agents run to one script. */
export type WorkflowRun = { id: string; messageId?: string; name?: string; summary?: string; status: "running" | "completed" | "failed" | "stopped"; detail?: string; result?: string; startedAt: number; endedAt?: number; durationMs?: number; phases: string[]; totalTokens: number; agents: WorkflowAgent[] };

export type ChatTodo = { text: string; status: "pending" | "inProgress" | "completed"; activeForm?: string };
export type TurnEnd = { endedAt: number; outputTokens?: number };
export type UsageLimit = { status: "allowed" | "warning" | "reached"; resetsAt?: number; resetLabel?: string; window?: string; phase?: string };
export type ChatGoal = { objective: string; status: "pursuing" | "paused" | "blocked" | "complete"; note?: string; elapsedMs: number };
/** An agent the thread's agent started. */
export type SubAgent = { id: string; messageId?: string; name?: string; description?: string; prompt?: string; answer?: string; model?: string; status: string; startedAt?: number; endedAt?: number; lastActivity?: string; toolCalls: number; tokens?: number; todos?: ChatTodo[]; feed?: ChatMessage[] };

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
  slashCommands?: string[] | null;
  turns?: TurnEnd[] | null;
  turnOutputTokens?: number | null;
  usageLimit?: UsageLimit | null;
  goal?: ChatGoal | null;
  subAgents?: SubAgent[] | null;
  workflowRuns?: WorkflowRun[] | null;
  live?: boolean | null;
  watching?: Watching | null;
  backgroundWork?: BackgroundWork[] | null;
};

/** A project a thread can be started in. Its id is the computer's own; an empty name is the home of threads with no project. */
export type PhoneProject = { id: string; name: string; icon?: string; hue?: number; repos?: { id: string; name: string }[]; /** The computer a new thread in it starts on by default; absent for the operator's own. */ environment?: string };
/** The operator's own computer among the environments: always the first. */
export const LOCAL = "local";
/** A computer a thread can run on. `agents`: what that one can run, in place of the session's; `photos`: it can be sent pictures. */
export type PhoneEnvironment = { id: string; name: string; ready: boolean; agents?: PhoneAgent[]; photos?: true };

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
  /** The `/` commands this chat offers a phone, without the slash. */
  slashCommands?: string[];
  turns?: TurnEnd[];
  turnOutputTokens?: number;
  usageLimit?: UsageLimit;
  goal?: ChatGoal;
  subAgents?: SubAgent[];
  workflowRuns?: WorkflowRun[];
  /** Whether its agent's session is up; a computer may not say. */
  live?: boolean;
  /** Sent between turns alone, while something its agent started still runs. */
  watching?: Watching;
  backgroundWork?: BackgroundWork[];
  sync?: { epoch: number; version: number; cursor?: string };
};

/** An agent a new thread can run on: one installed on the computer. */
export type PhoneAgent = { id: string; name: string; models?: { id: string; name: string; description?: string; more?: true }[]; efforts?: string[]; model?: string; effort?: string; boost?: string };

/** What a thread runs on. */
export type PhoneTuning = { agent: string; model?: string; effort?: string; boost?: boolean };

/** A new thread, beside its project: its words, what it runs on, the repos it works in and whether in place. */
export type Start = { text: string; agent?: string; model?: string; effort?: string; boost?: true; repos?: string[]; local?: true; research?: true; diagram?: true; photos?: string[]; /** Left out for the operator's own computer: an older desktop refuses a field it does not know. */ environment?: string };

/** A turn that changed files, and how much in each repo. */
export type PhoneTurn = {
  id: string;
  number: number;
  prompt?: string;
  /** Epoch ms; 0 while it runs. */
  endedAt: number;
  live?: boolean;
  repos: { name: string; files: number; added: number; removed: number; failed?: boolean }[];
};

/** One file a turn changed; each line of `hunks` is led by `+`, `-` or two spaces. */
export type PhoneDiffFile = { path: string; oldPath?: string; change: string; added: number; removed: number; binary?: boolean; hunks?: string };

/** A card that waits on a yes before an agent's work leaves the thread. */
export type Confirm = { id: string; kind: "land" | "request" | "push" | "merge" | "release"; by: string; title: string; detail: string[] };

export type News =
  | { event: "confirm"; data: Confirm | null }
  | { event: "rows"; data: Rows }
  | { event: "engine"; data: { ready: boolean } }
  | { event: "threads"; data: PhoneThread[] }
  | { event: "projects"; data: PhoneProject[] }
  | { event: "agents"; data: PhoneAgent[] }
  | { event: "environments"; data: PhoneEnvironment[] }
  | { event: "chat"; data: ChatUpdate }
  /** Clones under way and lately ended; sent on listening, even empty, by a computer that makes projects from a phone. */
  | { event: "making"; data: Making[] }
  /** A thread went to another computer, and has another id there. */
  | { event: "moved"; data: { from: string; to: string } }
  | { event: "gone"; data: { thread: string } }
  | { event: "revoked"; data: Record<string, never> };

export type Refusal = "unpaired" | "pairingClosed" | "tooMany" | "refused" | "failed";

export type Act =
  | { verb: "earlier"; thread: string; before: string }
  | { verb: "reply"; thread: string; text: string; research?: true; diagram?: true; refs?: string[]; photos?: string[] }
  | { verb: "photo"; data: string }
  | { verb: "unqueue"; thread: string; queued: string }
  | { verb: "sendNow"; thread: string; queued: string }
  | { verb: "stopTurn"; thread: string }
  | { verb: "answer"; thread: string; requestId: string; dismissed: true }
  | { verb: "answer"; thread: string; requestId: string; selected: string[]; freeText?: string }
  | { verb: "approve"; thread: string; requestId: string; allow: boolean }
  | ({ verb: "start"; project: string } & Start)
  | { verb: "tuning"; thread: string }
  | { verb: "tune"; thread: string; agent?: string; model?: string; effort?: string; boost?: boolean }
  | { verb: "rename"; thread: string; title: string }
  | { verb: "archive"; thread: string }
  /** Exactly one of [text], which starts a thread on it, and [clone]; the agent's part only with [text]. */
  | { verb: "projectNew"; name: string; text?: string; clone?: string; environment?: string; agent?: string; model?: string; effort?: string; boost?: true }
  | { verb: "movePlan"; thread: string }
  /** [environment] may be `LOCAL`; [when] is said only of a thread that runs. */
  | { verb: "moveThread"; thread: string; environment: string; when?: "stop" | "wait" }
  | { verb: "moveCancel"; thread: string }
  | { verb: "changes"; thread: string }
  | { verb: "shown"; thread: string; message: string }
  | { verb: "files"; thread: string; repo: string; path?: string }
  | { verb: "file"; thread: string; repo: string; path: string }
  | { verb: "fileSave"; thread: string; repo: string; path: string; text: string; version: string }
  | { verb: "checks"; thread: string }
  | { verb: "prs"; thread: string }
  | { verb: "sides"; thread: string }
  | { verb: "sideAsk"; thread: string; text: string; side?: string }
  | { verb: "terms"; thread: string }
  | { verb: "term"; thread: string; term: string }
  | { verb: "termOpen"; thread: string }
  | { verb: "retitle"; thread: string }
  | { verb: "snooze"; thread: string; hours: 0 | 1 | 3 | 24 | 72 | 168 }
  | { verb: "tidy"; thread: string; tidied: boolean }
  | { verb: "groups"; thread: string }
  | { verb: "group"; thread: string; group?: string }
  | { verb: "insights" }
  | { verb: "mateForm"; mate?: string }
  | { verb: "mateSave"; threadStart?: "propose" | "auto"; mayDo?: string; style?: string; mate?: string; project?: string; name: string; role?: string; job?: string; hue: number; agent: string; face: Record<string, string | number> }
  | { verb: "mateRemove"; mate: string }
  | { verb: "team" }
  | { verb: "mate"; mate: string }
  | { verb: "mateSay"; mate: string; text: string; photos?: string[]; refs?: string[] }
  | { verb: "mateTune"; mate: string; agent?: string; model?: string; effort?: string }
  | { verb: "mateClear"; mate: string }
  | { verb: "mateAccess"; mate: string; access: "ask" | "full" }
  | { verb: "mateAutoSave"; mate: string; automation?: string; name: string; prompt: string; when?: WhenSet }
  | { verb: "mateAutoRemove"; mate: string; automation: string }
  | { verb: "mateShown"; mate: string; message: string }
  | { verb: "mateAccounts"; mate: string }
  | { verb: "mateAccount"; mate: string; agent: string; slot: string }
  | { verb: "mateHome"; mate: string }
  | { verb: "mateAuto"; mate: string; automation: string; paused?: boolean; run?: true }
  | { verb: "mateMemory"; mate: string }
  | { verb: "mateMemorySave"; mate: string; text?: string; undo?: true }
  | { verb: "mateRefused"; mate: string; refused: string; allow?: true }
  | { verb: "mateApprove"; mate: string; requestId: string; allow: boolean }
  | { verb: "mateProposal"; mate: string; proposal: string; start: boolean; title?: string; brief?: string }
  | { verb: "accounts"; thread: string }
  | { verb: "account"; thread: string; agent: string; slot: string; all?: true }
  | { verb: "stash" }
  | { verb: "stashKeep"; text: string }
  | { verb: "stashDrop"; stash: string }
  | { verb: "mateStop"; mate: string }
  | { verb: "archived" }
  | { verb: "restore"; thread: string }
  | { verb: "pin"; thread: string; pinned: boolean }
  | { verb: "search"; text: string }
  | { verb: "usage" }
  | { verb: "prefs"; thread?: string }
  | { verb: "prefSet"; pref: "rowFill" | "rowDensity" | "access" | "away" | "questions" | "diffBase" | "agent"; value: string | boolean | null; thread?: string }
  | { verb: "termEnd"; thread: string; term: string }
  | { verb: "termType"; thread: string; term: string; text?: string; key?: TermKey }
  | { verb: "git"; thread: string }
  | { verb: "gitDo"; thread: string; repo: string; op: GitOp; message?: string }
  | { verb: "mergeBase"; thread: string }
  | { verb: "repos"; thread: string }
  | { verb: "repoSet"; thread: string; repo: string; on: boolean }
  | { verb: "runs"; thread: string }
  | { verb: "preview"; thread: string; run: string }
  | { verb: "confirm"; confirm: string; approve: boolean }
  | { verb: "diff"; thread: string; turn: string; repo: string };

/** What an ask answers: the chat page an `earlier` asked for, the thread a `start` made, a thread's `changes`, or a turn's `diff`. */
/** A run of a thread that serves a web app on the computer. */
export type PhoneRun = { id: string; title: string; at: string; byAgent: boolean };

export type GitOp = "commit" | "fetch" | "pull" | "push";
/** One repo of a thread, where its agent works in it. */
export type GitRepo = { id: string; name: string; branch?: string; upstream: boolean; ahead: number; behind: number; changed: number; added: number; removed: number; conflicts: number; /** The branch its work merges into, and how many commits that has which it does not. */ base?: string; behindBase?: number; error?: string };
/** A repo of a thread's project, and whether the thread works in it. */
export type ThreadRepo = { id: string; name: string; on: boolean };
export type TermKey = "enter" | "tab" | "shift-tab" | "esc" | "up" | "down" | "left" | "right" | "home" | "end" | "pgup" | "pgdn" | "backspace" | "delete" | `ctrl-${string}`;
export type Term = { id: string; title: string; running: boolean; run: boolean };
export type PullRequest = { number?: number; title: string; url?: string; state: "open" | "merged" | "closed"; draft: boolean; mergeRequest: boolean; author?: string; into?: string; review?: string; checks?: string };
export type Requests = { name: string; branch?: string; note: string; requests: PullRequest[] };
export type SideChat = { id: string; title: string; exchanges: { id: string; question: string; answer: string; state: "running" | "answered" | "failed" | "stopped"; error?: string }[] };
export type CheckState = "failed" | "running" | "pending" | "passed" | "skipped";
export type Checks = { name: string; branch: string; note: string; state?: CheckState; checks: { name: string; state: CheckState; optional?: true }[] };
export type FileEntry = { name: string; dir: boolean; size?: number };
export type PhoneFile = { kind: "text"; text: string; version: string } | { kind: "refused"; why: string };
/** How one project's agents work, as the computer's settings hold it. */
export type SpacePrefs = { access: "full" | "ask"; away: "wait" | "allow"; questions: boolean; diffBase: "remote" | "local"; agent: string | null };
export type Spend = { turns: number; tokens: number; cost: number | null };
export type Insights = { total: Spend; models: (Spend & { model: string })[]; days: (Spend & { day: string })[]; threads: (Spend & { title: string; space: string })[] };
export type Group = { id: string; name: string; on: boolean };
export type Accounts = { agent: string; name: string; on?: string; slots: { id: string; name: string; plan?: string; signedIn: boolean; system: boolean; limited?: true }[] };
export type WhenSet = { every: "hourly" | "daily" | "weekdays" | "weekly"; at: string; day?: string } | { cron: string } | { on: "thread.finished" | "thread.blocked" | "check.failed" };
export type MateChat = { access?: "ask" | "full"; working: boolean; messages: ChatMessage[]; approvals?: ToolApproval[]; proposal?: { id: string; title: string; brief?: string; repo?: string; branch?: string; busy: boolean }; drafting?: string; commands?: string[]; workflowRuns?: WorkflowRun[]; started?: string };
export type When = { on?: string; path?: string; source?: string; cron?: string; every?: string; at?: string; day?: string };
export type MateHomeData = {
  automations: { id: string; name: string; prompt: string; when: When; paused: boolean; nextMs?: number }[];
  runs: { id: string; name: string; trigger: string; startedMs: number; endedMs?: number; status: "running" | "done" | "failed"; result?: string; late?: true }[];
  refused: { id: string; source: string; text?: string; atMs: number }[];
  threads: { thread: string; title: string; status: "finished" | "blocked" | "other"; note?: string }[];
};
export type Stashed = { id: string; text: string; at: number };
export type Mate = { waiting?: number; effort?: string; project?: string; face?: Record<string, string | number>; activity?: string; model?: string; id: string; name: string; role?: string; hue: number; agent: string; space: string; state: "needsYou" | "error" | "newReply" | "working" | "idle" | "asleep"; caption?: string };
export type Archived = { id: string; title: string; space: string; at: string; computer?: string };
export type Hit = { thread: string; title: string; space: string; mine: boolean; at: number; text: string; start: number; end: number };
export type Usage = { agent: string; name: string; known: boolean; percent?: number; window?: string; reset?: string; windows: { label: string; percent: number; reset?: string }[] };
export type Done = { project?: string; making?: string; move?: MovePlan; home?: MateHomeData; memory?: { text: string; canUndo: boolean }; accounts?: Accounts[]; stash?: Stashed[]; form?: { roles: string[]; mate?: { threadStart?: "propose" | "auto" | "never"; mayDo?: string; style?: string; name: string; role?: string; job: string; hue: number; agent: string; face: Record<string, string | number> } }; groups?: Group[]; insights?: Insights; team?: Mate[]; mate?: MateChat; archived?: Archived[]; hits?: Hit[]; more?: boolean; usage?: Usage[]; prefs?: { space?: SpacePrefs }; opened?: string; prs?: Requests[]; sides?: SideChat[]; terms?: Term[]; term?: { text: string; running: boolean }; checks?: Checks[]; folder?: { entries: FileEntry[]; cut: boolean }; file?: PhoneFile; saved?: { ok: true; version: string } | { ok: false; why: string }; git?: GitRepo[]; gitDone?: { ok: boolean; message: string }; repos?: ThreadRepo[]; runs?: PhoneRun[]; preview?: string; shown?: Shown; page?: ChatUpdate; thread?: string; photo?: string; tuning?: PhoneTuning; turns?: PhoneTurn[]; files?: PhoneDiffFile[]; cut?: boolean };

export type Answer = { dismissed: true } | { selected: string[]; freeText?: string };
