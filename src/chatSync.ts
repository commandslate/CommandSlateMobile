// The open chat as the computer pushes it: a whole read first, then only
// what moved, and older pages on request. The same folding the desktop does
// in `renderer/chat/_lib/chatSync.ts`, for the keys this app draws.
import type { Chat, ChatMessage, ChatUpdate, SubAgent, TurnEnd, WorkflowRun } from "./wire";

/** The keys an update carries only when they moved, null when they went. */
const META = ["working", "waking", "approvals", "question", "queued", "repoRequest", "slashCommands", "turns", "turnOutputTokens", "usageLimit", "goal", "subAgents", "workflowRuns", "live", "watching", "backgroundWork"] as const;

function chatOf(u: ChatUpdate): Chat {
  const chat: Chat = { threadId: u.threadId, working: u.working ?? false, more: u.more ?? false, messages: u.messages ?? [] };
  for (const key of META) {
    const v = u[key];
    if (key !== "working" && v !== undefined && v !== null) (chat as Record<string, unknown>)[key] = v;
  }
  if (typeof u.epoch === "number" && typeof u.version === "number") chat.sync = { epoch: u.epoch, version: u.version, cursor: u.cursor };
  return chat;
}

/** [held] with [moved] folded in: a held message is replaced in place, a new one goes on the end, [removed] ones go. */
function mergeMessages(held: ChatMessage[], moved: ChatMessage[], removed: readonly string[]): ChatMessage[] {
  if (!moved.length && !removed.length) return held;
  const gone = new Set(removed);
  const at = new Map(held.map((m, i) => [m.id, i]));
  let lastKnown = -1;
  moved.forEach((m, i) => {
    if (at.has(m.id)) lastKnown = i;
  });
  const out = held.slice();
  const tail = new Map<string, ChatMessage>();
  moved.forEach((m, i) => {
    const was = at.get(m.id);
    if (was !== undefined) out[was] = m;
    // One the delta puts before a held message lies in an older page not loaded yet.
    else if (i > lastKnown && !gone.has(m.id)) tail.set(m.id, m);
  });
  return out.filter((m) => !gone.has(m.id)).concat([...tail.values()]);
}

/** A full read of the same projection keeps the older pages already loaded above it. */
function keepOlder(held: Chat, next: Chat): Chat {
  if (!held.sync || !next.sync || held.sync.epoch !== next.sync.epoch || !next.messages.length) return next;
  const at = held.messages.findIndex((m) => m.id === next.messages[0].id);
  if (at <= 0) return next;
  return { ...next, messages: held.messages.slice(0, at).concat(next.messages), more: held.more, sync: { ...next.sync, cursor: held.sync.cursor } };
}

/**
 * [chat] after [u]. Undefined when [u] cannot apply to it (another
 * projection), so the caller reads afresh.
 */
export function applyUpdate(chat: Chat | null, u: ChatUpdate): Chat | undefined {
  const full = u.full === true || (u.type === "threadChat" && !u.delta);
  if (full) {
    const next = chatOf(u);
    if (chat?.threadId !== u.threadId) return next;
    if (chat.sync && next.sync && chat.sync.epoch === next.sync.epoch && next.sync.version < chat.sync.version) return chat;
    return keepOlder(chat, next);
  }
  if (!chat || chat.threadId !== u.threadId || !chat.sync || chat.sync.epoch !== u.epoch) return undefined;
  if (typeof u.version === "number" && u.version < chat.sync.version) return chat;
  const next: Chat = { ...chat, messages: mergeMessages(chat.messages, u.messages ?? [], u.removed ?? []) };
  for (const key of META) {
    const v = u[key];
    if (v === undefined) continue;
    if (v === null) delete (next as Record<string, unknown>)[key];
    // A delta names only the turns and agents that moved; the rest are kept.
    else if (key === "turns") next.turns = [...new Map([...(chat.turns ?? []), ...(v as TurnEnd[])].map((one) => [one.endedAt, one])).values()].sort((a, b) => a.endedAt - b.endedAt);
    else if (key === "subAgents") next.subAgents = [...new Map([...(chat.subAgents ?? []), ...(v as SubAgent[])].map((one) => [one.id, one])).values()];
    else if (key === "workflowRuns") next.workflowRuns = [...new Map([...(chat.workflowRuns ?? []), ...(v as WorkflowRun[])].map((one) => [one.id, one])).values()];
    else (next as Record<string, unknown>)[key] = v;
  }
  next.working = next.working ?? false;
  next.sync = { ...chat.sync, version: u.version ?? chat.sync.version };
  return next;
}

/** [chat] with [page], the turns before its oldest message, above what it holds. */
export function prependPage(chat: Chat, page: ChatUpdate, before: string): Chat {
  // A full read replaced the chat while the page was on its way: the page would leave a gap.
  if ((chat.sync?.cursor ?? chat.messages[0]?.id) !== before) return chat;
  const held = new Set(chat.messages.map((m) => m.id));
  const older = (page.messages ?? []).filter((m) => !held.has(m.id));
  return { ...chat, messages: older.concat(chat.messages), more: page.more ?? false, sync: chat.sync && { ...chat.sync, cursor: page.cursor ?? chat.sync.cursor } };
}
