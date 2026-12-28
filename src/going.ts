// What runs in a thread now: the turn under way, and what its agent left
// running behind it. The desktop says so of a whole thread (`watching`);
// an open chat says it in full.
import { liveActivity, stepKind } from "./timeline";
import type { Chat, ChatMessage, PhoneThread, SubAgent, Watching } from "./wire";
import { words as t } from "./words";

/** One thing that runs beside the turn. */
export type Going = { id: string; kind: "agent" | "workflow" | "command" | "monitor"; name: string; doing?: string; since?: number; agent?: SubAgent };

/**
 * [chat] with nothing said to run in a session that is over: an agent cut
 * off with its session never says that it ended, and would seem to work for
 * good. A computer that does not say whether the session lives is believed.
 */
export function settled(chat: Chat): Chat {
  if (chat.live !== false || chat.working || chat.watching) return chat;
  return {
    ...chat,
    subAgents: chat.subAgents?.map((one) => (one.status === "running" ? { ...one, status: "aborted" } : one)),
    workflowRuns: chat.workflowRuns?.map((one) => (one.status === "running" ? { ...one, status: "stopped" as const, endedAt: one.endedAt ?? one.startedAt } : one)),
    backgroundWork: chat.backgroundWork?.map((one) => (one.status === "running" ? { ...one, status: "stopped" } : one)),
  };
}

/** What runs beside [chat]'s turn, agents first; [chat] is `settled`. */
export function goingOn(chat: Chat): Going[] {
  return [
    ...(chat.subAgents ?? []).filter((one) => one.status === "running").map((one): Going => ({ id: one.id, kind: "agent", name: one.description || one.name || t.subAgent, doing: one.lastActivity, since: one.startedAt, agent: one })),
    ...(chat.workflowRuns ?? []).filter((one) => one.status === "running").map((one): Going => ({ id: one.id, kind: "workflow", name: one.name || t.workflowStarting, doing: one.agents.length > 0 ? t.workflowAgents(one.agents.length) : undefined, since: one.startedAt })),
    ...(chat.backgroundWork ?? []).filter((one) => one.status === "running").map((one): Going => ({ id: one.id, kind: one.kind, name: one.label, since: one.startedAt })),
  ];
}

/** "2 agents working", "Watching the deploy log", "2 agents, 1 other task". */
export function goingWords(count: number, agents: number, name: string): string {
  const others = Math.max(0, count - agents);
  if (agents === 0) return others <= 1 && name ? t.goingRuns(name) : t.goingTasks(others);
  return others === 0 ? t.goingAgents(agents) : t.goingMixed(agents, others);
}

export const watchWords = (watching: Watching): string => goingWords(watching.count, watching.agents ?? 0, watching.label);

/** Whether anything runs in [thread]: its turn, or what the turn left behind it. An older computer says the second only in the row's state. */
export const busy = (thread: PhoneThread): boolean => thread.working || thread.watching !== undefined || thread.row?.state?.kind === "watching";

/** What the live turn does at this moment, in words; undefined when there is nothing to add to "working". */
export function doingNow(messages: ChatMessage[], working: boolean): string | undefined {
  const activity = liveActivity(messages, working);
  if (!activity) return undefined;
  if (activity.kind === "thinking") return t.foldThinking;
  const { step } = activity;
  const verb = stepKind(step) === "shell" ? t.runningStep : step.text;
  return step.detail ? t.foldDoingWith(verb, step.detail) : t.foldDoing(verb);
}
