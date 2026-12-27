// This app's side of the computer's phone server (`client/src/main/phone/
// server.ts` in CommandSlate): POSTs of JSON, and one stream of events that
// is opened again whenever it ends.
//
// The server was written for its own page in a phone's browser, and checks
// what a browser would send. So every ask names the computer as its Origin,
// and the key the computer hands out at pairing stays in the system's cookie
// store, where this code cannot read it.
import { fetch } from "expo/fetch";
import { AppState } from "react-native";

import { PAIR_FRAGMENT, PATHS, type Act, type ChatUpdate, type News, type Refusal } from "./wire";

/** The server beats every 20 seconds; this long with nothing and the stream is dead. */
const SILENT_MS = 45_000;
const FIRST_WAIT_MS = 1_000;
const LONGEST_WAIT_MS = 15_000;
const ASK_MS = 40_000;

/** A no from the computer, by its reason; `offline` when it gave no answer of its own. */
export class NotDone extends Error {
  readonly refused: Refusal | "offline";
  constructor(refused: Refusal | "offline", why = "") {
    super(why);
    this.refused = refused;
  }
}

/** What a pairing link holds: where the computer is, and the single-use code. */
export type PairLink = { address: string; code: string };

/**
 * A pairing link read. Null for anything but an https link with a code: the
 * address comes off a camera or a clipboard, so nothing else is ever opened.
 */
export function readPairLink(text: string): PairLink | null {
  const match = /^https:\/\/([a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?)\/?#(.*)$/i.exec(text.trim());
  if (!match) return null;
  const fragment = match[4];
  if (!fragment.startsWith(PAIR_FRAGMENT)) return null;
  let code: string;
  try {
    code = decodeURIComponent(fragment.slice(PAIR_FRAGMENT.length));
  } catch {
    return null;
  }
  return code ? { address: match[1].toLowerCase(), code } : null;
}

const headers = (address: string) => ({ "Content-Type": "application/json", Origin: `https://${address}` });

export async function post<T>(address: string, path: string, body: unknown): Promise<T> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), ASK_MS);
  try {
    const response = await fetch(`https://${address}${path}`, { method: "POST", headers: headers(address), body: JSON.stringify(body), signal: timeout.signal }).catch(() => null);
    const said = (await response?.json().catch(() => null)) as (T & { refused?: Refusal; why?: string }) | null;
    if (!response || !said) throw new NotDone("offline");
    if (!response.ok) throw new NotDone(said.refused ?? "failed", said.why);
    return said;
  } finally {
    clearTimeout(timer);
  }
}

export const act = (address: string, asked: Act): Promise<{ page?: ChatUpdate }> => post(address, PATHS.act, asked);

/** The events in [text] that are whole, and what is left of the next. */
export function events(text: string): { news: News[]; rest: string } {
  const blocks = text.split("\n\n");
  const rest = blocks.pop() ?? "";
  const news = blocks.flatMap((block) => {
    const event = /^event: (.*)$/m.exec(block)?.[1];
    const data = /^data: (.*)$/m.exec(block)?.[1];
    if (!event || !data) return [];
    try {
      return [{ event, data: JSON.parse(data) } as News];
    } catch {
      return [];
    }
  });
  return { news, rest };
}

export type Listener = { news: (news: News) => void; state: (state: "online" | "offline" | "unpaired") => void };

/** Follows the thread list, and [thread]'s chat, until the answer is called. `unpaired` ends it. */
export function follow(address: string, thread: string | null, on: Listener): () => void {
  let over = false;
  let wait = FIRST_WAIT_MS;
  let now: AbortController | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const open = async () => {
    clearTimeout(retry);
    now?.abort();
    const mine = (now = new AbortController());
    let quiet = setTimeout(() => mine.abort(), SILENT_MS);
    try {
      const response = await fetch(`https://${address}${PATHS.live}`, { method: "POST", headers: headers(address), body: JSON.stringify(thread ? { thread } : {}), signal: mine.signal });
      if (over || now !== mine) return;
      if (response.status === 401) return on.state("unpaired");
      if (response.ok && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let held = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (over || now !== mine) return;
          if (done) break;
          clearTimeout(quiet);
          quiet = setTimeout(() => mine.abort(), SILENT_MS);
          wait = FIRST_WAIT_MS;
          on.state("online");
          const read = events(held + decoder.decode(value, { stream: true }));
          held = read.rest;
          for (const news of read.news) on.news(news);
        }
      }
    } catch {
      // Out of reach, or silent for too long: tried again below.
    } finally {
      clearTimeout(quiet);
    }
    if (over || now !== mine) return;
    on.state("offline");
    retry = setTimeout(() => void open(), wait);
    wait = Math.min(wait * 2, LONGEST_WAIT_MS);
  };

  // A phone freezes an app in the background, and its stream dies unheard: brought back, it starts afresh.
  let leftAt = 0;
  const seen = AppState.addEventListener("change", (state) => {
    if (state !== "active") leftAt = leftAt || Date.now();
    else {
      if (Date.now() - leftAt > 5_000) void open();
      leftAt = 0;
    }
  });
  void open();
  return () => {
    over = true;
    clearTimeout(retry);
    now?.abort();
    seen.remove();
  };
}
