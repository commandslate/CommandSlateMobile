// Turns a chat's flat list of messages into what the screen draws, as the
// desktop does: each unbroken run of routine steps (reads, searches,
// commands) is one cluster headed by what it counts, and each run of a
// turn's work between what it says folds behind one row, "Worked for 3m ·
// 14 steps", shut until opened. Edits, questions and sub-agents keep rows of
// their own, and whatever asks for the operator stays out of the fold.
//
// Once a row is shown it is never taken away as the turn streams: only new
// rows come, and counts change.
import type { ChatMessage } from "./wire";

type StepKind = "shell" | "edit" | "subAgent" | "askOperator" | "board" | "generic";
export type StepCategory = "read" | "search" | "command" | "board" | "investigation" | "other";

const SHELLS = new Set(["bash", "shell", "powershell", "pwsh", "cmd", "terminal", "run_command", "run_terminal_cmd", "run_terminal_command", "execute_command", "local_shell", "exec_command", "command_execution"]);
const EDITORS = new Set(["edit", "write", "multiedit", "notebookedit", "apply_patch", "str_replace_based_edit_tool", "create_file", "write_file", "edit_file", "search_replace", "file_change"]);
const SUB_AGENTS = new Set(["task", "agent", "spawn_agent", "spawn_subagent"]);
const READS = new Set(["read", "readfile", "read_file", "view", "notebookread", "cat", "open", "readmcpresourcetool"]);
const SEARCHES = new Set(["grep", "glob", "search", "codebase_search", "find", "ls", "list", "list_files", "list_dir", "websearch", "web_search", "webfetch", "web_fetch", "fetch", "listmcpresourcestool"]);
const BOARD = new Set(["assign_task", "enqueue_task", "speak", "ask_operator"]);
/** Steps that keep a row of their own: a workflow run and a monitor outlive their turn. */
const OWN_ROW = new Set(["workflow", "monitor"]);
/** The computer's verb for a step whose tool it did not name. */
const BY_VERB: Record<string, StepKind> = { "Ran a command": "shell", "Edited a file": "edit", "Started a sub-agent": "subAgent", "Asked the operator a question": "askOperator" };

/** `mcp__server__tool` is `tool`; any other name as it is, lower-cased. */
export function bareName(tool: string): string {
  const cut = tool.lastIndexOf("__");
  return (cut >= 0 ? tool.slice(cut + 2) : tool).trim().toLowerCase();
}

export function stepKind(step: ChatMessage): StepKind {
  if (!step.tool) return BY_VERB[step.text] ?? (step.diff || step.diffStat ? "edit" : "generic");
  const bare = bareName(step.tool);
  if (bare === "ask_operator" || bare === "askuserquestion") return "askOperator";
  if (step.tool.includes("commandslate-mcp") || BOARD.has(bare)) return "board";
  if (SUB_AGENTS.has(bare)) return "subAgent";
  if (EDITORS.has(bare)) return "edit";
  if (SHELLS.has(bare)) return "shell";
  return "generic";
}

export function stepCategory(step: ChatMessage): StepCategory {
  const kind = stepKind(step);
  if (kind === "subAgent") return "investigation";
  if (kind === "shell") return "command";
  if (kind === "board" || kind === "askOperator") return "board";
  const bare = step.tool ? bareName(step.tool) : "";
  if (READS.has(bare) || step.text === "Read a file") return "read";
  if (SEARCHES.has(bare) || step.text === "Searched the code" || step.text === "Searched the web" || step.text === "Fetched a web page") return "search";
  return "other";
}

const GIT_COMMIT = /(^|[;&|]\s*)git\s+(-\S+\s+)*commit\b/;
/** A redirect into a file, a heredoc, tee or sed -i: a command that writes, which reads as an edit. */
const FILE_WRITE = /(^|[^>&0-9])>>?\s*[^\s&|>]|\btee\s|\bsed\s+-i|<<\s*['"]?\w/;

/** Whether a step folds into its turn's cluster. Edits, questions and commits are the work, so they keep their rows. */
export function foldsIntoCount(step: ChatMessage): boolean {
  if (step.kind !== "tool") return false;
  const kind = stepKind(step);
  if (kind === "edit" || kind === "askOperator" || kind === "subAgent") return false;
  if (step.tool && OWN_ROW.has(bareName(step.tool))) return false;
  if (step.plan || step.shown) return false;
  if (kind === "shell") {
    const command = step.detail ?? "";
    if (GIT_COMMIT.test(command)) return false;
    if (FILE_WRITE.test(command.replace(/2>&1|>\s*\/dev\/null/g, ""))) return false;
  }
  return true;
}

/** How long a step took, once its result came. */
export function took(step: ChatMessage): number | undefined {
  if (step.resolvedAt === undefined || step.resolvedAt <= step.at) return undefined;
  return step.resolvedAt - step.at;
}

export type Item =
  | { type: "message"; id: string; message: ChatMessage }
  /** A tool step or a thought with a row of its own. */
  | { type: "step"; id: string; message: ChatMessage }
  /** A run of routine steps; `live` while its last step still runs. */
  | { type: "cluster"; id: string; steps: ChatMessage[]; live: boolean }
  /** The sub-agents a turn started, a line each, together where the first started. */
  | { type: "subAgents"; id: string; steps: ChatMessage[] }
  /** A run's row, with the work behind it. `live` while the turn works on in it. */
  | { type: "fold"; id: string; steps: number; worked?: number; live: boolean; items: Item[] };

/** What was brought in and a fork's first line are relays that start no turn. */
export const opensTurn = (m: ChatMessage): boolean => m.kind === "user" || (m.kind === "relay" && !m.brought && !m.forkedFrom && !m.handoff);
const isStep = (m: ChatMessage): boolean => m.kind === "tool" || m.kind === "thinking";
const isSpawn = (m: ChatMessage): boolean => m.kind === "tool" && stepKind(m) === "subAgent";

function buildItems(messages: ChatMessage[], working: boolean): Item[] {
  const items: Item[] = [];
  const lastIndex = messages.length - 1;
  // Reasoning is drawn once the answer it led into has started, and not before: a block
  // shown while it streams would go again if more work came after it rather than words.
  const scratch = (index: number): boolean => {
    if (messages[index]?.kind !== "thinking") return false;
    for (let k = index + 1; k < messages.length; k++) {
      const next = messages[k]!;
      if (next.kind === "thinking") continue;
      return next.kind !== "assistant";
    }
    return true;
  };
  let i = 0;
  while (i < messages.length) {
    let end = i + 1;
    while (end < messages.length && !opensTurn(messages[end]!)) end++;
    // An error that is not fatal shows only when it came before anything the turn made.
    let made = false;
    const hidden = new Set<ChatMessage>();
    for (let k = i; k < end; k++) {
      const m = messages[k]!;
      if (m.kind === "assistant" || m.kind === "tool") made = true;
      else if (made && m.kind === "error" && !m.fatal && !m.cancelled) hidden.add(m);
    }
    // A later plan step's list is drawn by the turn's checklist, updated in place.
    const skipped = (k: number) => hidden.has(messages[k]!) || scratch(k) || messages[k]!.planUpdate === true || (messages[k]!.kind === "thinking" && messages[k]!.text.trim() === "");
    const spawns = messages.slice(i, end).filter(isSpawn);
    for (let k = i; k < end; k++) {
      if (skipped(k)) continue;
      const message = messages[k]!;
      if (isSpawn(message)) {
        // One id from the first spawn on, so one agent becoming several keeps its row.
        if (message === spawns[0]) items.push({ type: "subAgents", id: `agents:${message.id}`, steps: spawns });
        continue;
      }
      if (foldsIntoCount(message)) {
        const run = [message];
        let last = k;
        for (let j = k + 1; j < end; j++) {
          if (skipped(j)) continue;
          if (!foldsIntoCount(messages[j]!)) break;
          run.push(messages[j]!);
          last = j;
        }
        const live = working && last === lastIndex && run[run.length - 1]!.resolvedAt === undefined;
        items.push({ type: "cluster", id: message.id, steps: run, live });
        k = last;
        continue;
      }
      items.push(isStep(message) ? { type: "step", id: message.id, message } : { type: "message", id: message.id, message });
    }
    i = end;
  }
  return items;
}

type Role = "tool" | "thinking" | "reply" | "kept";
function roleOf(item: Item): Role {
  if (item.type === "cluster") return "tool";
  if (item.type === "step") {
    if (item.message.kind === "thinking") return "thinking";
    // A question to the operator stays in sight, waiting or answered, as do a workflow
    // run, which works on long after its turn, the agent's plan and a shown file's card.
    const m = item.message;
    if (stepKind(m) === "askOperator") return "kept";
    const bare = m.tool ? bareName(m.tool) : "";
    if (bare === "workflow" || bare === "show_in_chat" || m.shown || m.plan) return "kept";
    return "tool";
  }
  if (item.type === "message" && item.message.kind === "assistant") return "reply";
  return "kept";
}

function stepsOf(item: Item): ChatMessage[] {
  if (item.type === "cluster") return item.steps;
  if (item.type === "step" && item.message.kind === "tool") return [item.message];
  return [];
}

/** First call to last result; undefined when that is no time at all. */
function worked(steps: ChatMessage[]): number | undefined {
  let first = Infinity;
  let last = -Infinity;
  for (const s of steps) {
    first = Math.min(first, s.at);
    last = Math.max(last, s.resolvedAt ?? s.at);
  }
  const span = last - first;
  return Number.isFinite(span) && span > 0 ? span : undefined;
}

const isWork = (role: Role): boolean => role === "tool" || role === "thinking";

function foldTurn(turn: Item[], live: boolean, out: Item[]) {
  const roles = turn.map(roleOf);
  let k = 0;
  while (k < turn.length) {
    if (!isWork(roles[k]!)) {
      out.push(turn[k++]!);
      continue;
    }
    let end = k + 1;
    while (end < turn.length && isWork(roles[end]!)) end++;
    const items = turn.slice(k, end);
    // A thought alone is drawn as it is: a run folds only when it holds a tool step.
    if (!roles.slice(k, end).includes("tool")) out.push(...items);
    else {
      const steps = items.flatMap(stepsOf);
      // Working while nothing has come after it in the live turn.
      const running = live && end === turn.length;
      out.push({ type: "fold", id: `fold:${turn[k]!.id}`, steps: steps.length, worked: running ? undefined : worked(steps), live: running, items });
    }
    k = end;
  }
}

/** A chat's messages as the rows the screen draws. */
export function timelineOf(messages: ChatMessage[], working: boolean): Item[] {
  const items = buildItems(messages, working);
  const out: Item[] = [];
  const opens = (item: Item) => item.type === "message" && opensTurn(item.message);
  let start = 0;
  while (start < items.length) {
    let end = start + 1;
    while (end < items.length && !opens(items[end]!)) end++;
    foldTurn(items.slice(start, end), working && end === items.length, out);
    start = end;
  }
  return out;
}

/** What the live turn is doing at its foot: reasoning that streams, or the newest of its trailing steps that still runs. */
export type LiveActivity = { kind: "thinking" } | { kind: "step"; step: ChatMessage };
export function liveActivity(messages: ChatMessage[], working: boolean): LiveActivity | undefined {
  if (!working) return undefined;
  const last = messages[messages.length - 1];
  if (last?.kind === "thinking") return { kind: "thinking" };
  for (let k = messages.length - 1; k >= 0; k--) {
    const message = messages[k]!;
    if (message.kind === "thinking") continue;
    if (message.kind !== "tool") return undefined;
    if (message.resolvedAt === undefined) return { kind: "step", step: message };
  }
  return undefined;
}

/** A cluster's steps counted by what they did, in the order its heading reads them. */
export function clusterCounts(steps: ChatMessage[]): { edits: number; read: number; search: number; command: number; board: number; investigation: number; other: number } {
  const counts = { edits: 0, read: 0, search: 0, command: 0, board: 0, investigation: 0, other: 0 };
  for (const step of steps) {
    if (stepKind(step) === "edit") counts.edits++;
    else counts[stepCategory(step)]++;
  }
  return counts;
}
