// This app's side of the computer's phone server (`client/src/main/phone/
// server.ts` in CommandSlate): POSTs of JSON, and one stream of events that
// is opened again whenever it ends.
//
// The server was written for its own page in a phone's browser, and checks
// what a browser would send, so every ask names the computer as its Origin.
//
// There are two ways to a computer:
//
// - over Tailscale, at its tailnet name, whose certificate the system trusts.
//   The key the computer hands out at pairing stays in the system's cookie
//   store, where this code cannot read it;
// - on the local network, at a private address, whose certificate is the
//   computer's own. The pairing link carries its SHA-256 (the pin), and
//   `modules/pinned-http` talks only to a server that shows exactly that one.
//   Here the key is kept beside the pin, in the keychain (`saved.ts`).
import { fetch } from "expo/fetch";
import { AppState, Platform } from "react-native";

import { pinnedHttp } from "../modules/pinned-http";
import { PAIR_FRAGMENT, PATHS, type Act, type Done, type News, type Refusal } from "./wire";

/** The server beats every 20 seconds; this long with nothing and the stream is dead. */
const SILENT_MS = 45_000;
const FIRST_WAIT_MS = 1_000;
const LONGEST_WAIT_MS = 15_000;
const ASK_MS = 40_000;
/** A start answers only once every repo has its worktree, which a large project takes a while over. */
const START_MS = 180_000;
/** The cookie the computer keeps a phone's key in. */
const COOKIE = "__Host-cs-phone";

/** A no from the computer, by its reason; `offline` when it gave no answer of its own. */
export class NotDone extends Error {
  readonly refused: Refusal | "offline";
  constructor(refused: Refusal | "offline", why = "") {
    super(why);
    this.refused = refused;
  }
}

/** A paired computer: where it is and, on the local network, the certificate it must show and this phone's key. */
export type Computer = { address: string; pin?: string; key?: string };

/** What a pairing link holds: where the computer is, the single-use code, and on the local network its pin. */
export type PairLink = { address: string; code: string; pin?: string };

/** 10/8, 172.16/12 or 192.168/16, with a port: where a computer is on a network of one's own. */
function isPrivateAddress(address: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):\d{1,5}$/.exec(address);
  if (!match) return false;
  const [a, b, c, d] = match.slice(1).map(Number) as [number, number, number, number];
  if ([a, b, c, d].some((part) => part > 255)) return false;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

/**
 * A pairing link read. The address comes off a camera or a clipboard, so
 * nothing but these two shapes is ever opened: an https name with a code,
 * which the system's own trust vouches for, or a private address with a code
 * and a pin, which the pin vouches for. A pin with a public address, or a
 * bare address with no pin, is neither.
 */
export function readPairLink(text: string): PairLink | null {
  const match = /^https:\/\/([a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?)\/?#(.*)$/i.exec(text.trim());
  if (!match) return null;
  const address = match[1].toLowerCase();
  const parts = /^pair=([^&]+)(?:&pin=([0-9a-f]{64}))?$/i.exec(match[4]);
  if (!parts || !match[4].startsWith(PAIR_FRAGMENT)) return null;
  let code: string;
  try {
    code = decodeURIComponent(parts[1]);
  } catch {
    return null;
  }
  const pin = parts[2]?.toLowerCase();
  const numbered = /^[\d.]+(:\d+)?$/.test(address);
  if (pin ? !isPrivateAddress(address) : numbered) return null;
  return { address, code, ...(pin ? { pin } : {}) };
}

/** How the computer names a phone it has no browser's words for. */
const DEVICE = Platform.OS === "ios" ? (Platform.isPad ? "iPad" : "iPhone") : Platform.OS === "android" ? "Android" : "";
const headers = (address: string): Record<string, string> => ({
  "Content-Type": "application/json",
  Origin: `https://${address}`,
  ...(Platform.OS === "web" ? {} : { "User-Agent": `CommandSlateMobile (${DEVICE})` }),
});

/** An answer under way: its status, the key it handed over if it did, and its body as it comes. */
type Answer = { status: number; key?: string; body: AsyncGenerator<string> };

async function overTailscale(address: string, path: string, body: string, signal: AbortSignal): Promise<Answer> {
  const response = await fetch(`https://${address}${path}`, { method: "POST", headers: headers(address), body, signal });
  async function* read() {
    if (!response.body) return;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      yield decoder.decode(value, { stream: true });
    }
  }
  return { status: response.status, body: read() };
}

let calls = 0;

async function pinned(computer: Computer & { pin: string }, path: string, body: string, signal: AbortSignal): Promise<Answer> {
  // A browser has nothing that can hold a server to one certificate.
  if (!pinnedHttp) throw new Error("no pinning here");
  const native = pinnedHttp;
  const id = String(++calls);
  const came: (string | null | Error)[] = [];
  let wake: (() => void) | null = null;
  const push = (next: string | null | Error) => {
    came.push(next);
    wake?.();
  };
  const heard = [native.addListener("onChunk", (said) => said.id === id && push(said.text)), native.addListener("onEnd", (said) => said.id === id && push(said.error ? new Error(said.error) : null))];
  const stop = () => {
    heard.forEach((one) => one.remove());
    native.cancel(id);
    signal.removeEventListener("abort", aborted);
  };
  const aborted = () => {
    native.cancel(id);
    push(new Error("aborted"));
  };
  signal.addEventListener("abort", aborted);
  let answer: { status: number; headers: Record<string, string> };
  try {
    answer = await native.request(id, `https://${computer.address}${path}`, { ...headers(computer.address), ...(computer.key ? { Cookie: `${COOKIE}=${computer.key}` } : {}) }, body, computer.pin);
  } catch (error) {
    stop();
    throw error;
  }
  async function* read() {
    try {
      for (;;) {
        while (came.length === 0) await new Promise<void>((woken) => (wake = woken));
        const next = came.shift()!;
        if (next === null) return;
        if (next instanceof Error) throw next;
        yield next;
      }
    } finally {
      stop();
    }
  }
  const set = (answer.headers["set-cookie"] ?? "").split("\n").find((one) => one.startsWith(`${COOKIE}=`));
  const key = set?.slice(COOKIE.length + 1).split(";")[0];
  return { status: answer.status, ...(key ? { key } : {}), body: read() };
}

const open = (computer: Computer, path: string, body: unknown, signal: AbortSignal): Promise<Answer> =>
  computer.pin ? pinned({ ...computer, pin: computer.pin }, path, JSON.stringify(body), signal) : overTailscale(computer.address, path, JSON.stringify(body), signal);

/** Asks once; the answer's JSON, and the key it handed over when it paired this phone. */
export async function post<T>(computer: Computer, path: string, body: unknown, ms = ASK_MS): Promise<T & { key?: string }> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), ms);
  try {
    // Why a computer was not reached is the one thing the screen cannot say; the log can.
    const answer = await open(computer, path, body, timeout.signal).catch((error: unknown) => (console.warn("[link] not reached:", path, String(error)), null));
    if (!answer) throw new NotDone("offline");
    let text = "";
    try {
      for await (const part of answer.body) text += part;
    } catch (error) {
      console.warn("[link] answer cut short:", path, String(error));
      throw new NotDone("offline");
    }
    let said: (T & { refused?: Refusal; why?: string }) | null = null;
    try {
      said = JSON.parse(text) as T & { refused?: Refusal; why?: string };
    } catch {
      // An answer with no JSON is not the computer's own.
    }
    if (!said) {
      console.warn("[link] answer was not the computer's:", path, answer.status, text.length);
      throw new NotDone("offline");
    }
    if (answer.status < 200 || answer.status >= 300) throw new NotDone(said.refused ?? "failed", said.why);
    return { ...said, ...(answer.key ? { key: answer.key } : {}) };
  } finally {
    clearTimeout(timer);
  }
}

export const act = (computer: Computer, asked: Act): Promise<Done> => post(computer, PATHS.act, asked, asked.verb === "start" ? START_MS : ASK_MS);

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
export function follow(computer: Computer, thread: string | null, on: Listener): () => void {
  let over = false;
  let wait = FIRST_WAIT_MS;
  let now: AbortController | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const start = async () => {
    clearTimeout(retry);
    now?.abort();
    const mine = (now = new AbortController());
    let quiet = setTimeout(() => mine.abort(), SILENT_MS);
    try {
      const answer = await open(computer, PATHS.live, thread ? { thread } : {}, mine.signal);
      if (over || now !== mine) return void answer.body.return(undefined);
      if (answer.status === 401) {
        void answer.body.return(undefined);
        return on.state("unpaired");
      }
      let held = "";
      for await (const part of answer.body) {
        if (over || now !== mine) return;
        if (answer.status !== 200) continue;
        clearTimeout(quiet);
        quiet = setTimeout(() => mine.abort(), SILENT_MS);
        wait = FIRST_WAIT_MS;
        on.state("online");
        const read = events(held + part);
        held = read.rest;
        for (const news of read.news) on.news(news);
      }
    } catch {
      // Out of reach, or silent for too long: tried again below.
    } finally {
      clearTimeout(quiet);
    }
    if (over || now !== mine) return;
    on.state("offline");
    retry = setTimeout(() => void start(), wait);
    wait = Math.min(wait * 2, LONGEST_WAIT_MS);
  };

  // A phone freezes an app in the background, and its stream dies unheard: brought back, it starts afresh.
  let leftAt = 0;
  const seen = AppState.addEventListener("change", (state) => {
    if (state !== "active") leftAt = leftAt || Date.now();
    else {
      if (Date.now() - leftAt > 5_000) void start();
      leftAt = 0;
    }
  });
  void start();
  return () => {
    over = true;
    clearTimeout(retry);
    now?.abort();
    seen.remove();
  };
}
