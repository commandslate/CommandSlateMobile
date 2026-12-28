// What the app keeps of a thread while it is open, by the thread's id: the
// words not yet sent, the chat as it last stood and what it runs on. A
// thread that moves to another computer gets a new id, and all of it goes
// along.
import { useSyncExternalStore } from "react";

import type { Photo } from "./photos";
import type { Tuned } from "./runs";
import type { Chat, GitRepo, PhoneTuning } from "./wire";

/** [repos]: the ones a new thread is tagged with, by id. */
export type Draft = { text: string; research: boolean; diagram: boolean; refs: string[]; repos: string[]; photos: Photo[] };
/** Each thread's words not yet sent. */
export const drafts = new Map<string, Draft>();
/** The last few threads opened, as they last stood: opening one again starts from that, not from nothing. */
export const seenChats = new Map<string, Chat>();
export const seenTuning = new Map<string, PhoneTuning>();
export const seenRepos = new Map<string, GitRepo[]>();

export function remember<T>(kept: Map<string, T>, thread: string, value: T): void {
  kept.delete(thread);
  kept.set(thread, value);
  if (kept.size > 12) kept.delete(kept.keys().next().value!);
}

/** The thread [from] is [to] now. */
export function carry(from: string, to: string): void {
  const draft = drafts.get(from);
  // Words already written to the new one are newer.
  if (draft && !drafts.has(to)) drafts.set(to, draft);
  drafts.delete(from);
  const chat = seenChats.get(from);
  // Another projection: the first read of the new one replaces it whole.
  if (chat && !seenChats.has(to)) remember(seenChats, to, { ...chat, threadId: to, sync: undefined });
  seenChats.delete(from);
  const tuning = seenTuning.get(from);
  if (tuning && !seenTuning.has(to)) remember(seenTuning, to, tuning);
  seenTuning.delete(from);
  // Its repos are other clones there, so they are read anew.
  seenRepos.delete(from);
}

/** A new project's form. [named]: the clone's name is the operator's own, not the link's. */
export type ProjectForm = { way: "fresh" | "clone"; name: string; text: string; link: string; cloneName: string; named: boolean; environment?: string; tuned?: Tuned };
const BLANK: ProjectForm = { way: "fresh", name: "", text: "", link: "", cloneName: "", named: false };
/** The form as it was left, not yet sent. */
export const projectDraft = { now: BLANK, clear: () => void (projectDraft.now = BLANK) };
/** What each clone asked from this phone was asked with, to try it again. */
export const projectAsked = new Map<string, Pick<ProjectForm, "link" | "cloneName" | "named" | "environment">>();

/** Clones the operator has seen to: tried again, gone into, or put out of sight. */
let hidden: ReadonlySet<string> = new Set();
const heard = new Set<() => void>();
export function hideMaking(id: string): void {
  hidden = new Set(hidden).add(id);
  heard.forEach((tell) => tell());
}
export const useHiddenMaking = (): ReadonlySet<string> => useSyncExternalStore((tell) => (heard.add(tell), () => void heard.delete(tell)), () => hidden);
