// What the app keeps of a thread while it is open, by the thread's id: the
// words not yet sent, the chat as it last stood and what it runs on. A
// thread that moves to another computer gets a new id, and all of it goes
// along.
import type { Photo } from "./photos";
import type { Chat, PhoneTuning } from "./wire";

export type Draft = { text: string; research: boolean; diagram: boolean; refs: string[]; photos: Photo[] };
/** Each thread's words not yet sent. */
export const drafts = new Map<string, Draft>();
/** The last few threads opened, as they last stood: opening one again starts from that, not from nothing. */
export const seenChats = new Map<string, Chat>();
export const seenTuning = new Map<string, PhoneTuning>();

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
}
