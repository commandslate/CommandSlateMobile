// What the paired screens share: the thread list, the open thread's chat,
// and whether the computer is there. One stream feeds all of it, opened
// again for each thread looked at.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { AppState } from "react-native";

import { alertsWanted, clearAlerts, listenOffScreen, newsOf, raise, wantAlerts } from "./alerts";
import { applyUpdate, prependPage } from "./chatSync";
import { NotDone } from "./client";
import { carry } from "./kept";
import type { Link } from "./link";
import { STANDARD_ROWS, type Rows } from "./wire";
import type { Act, Chat, Confirm, Done, Making, PhoneAgent, PhoneEnvironment, PhoneProject, PhoneThread, Start } from "./wire";

export type Session = {
  demo: boolean;
  threads: PhoneThread[] | null;
  /** Where a thread can be started; none from a computer that does not take one from a phone. */
  projects: PhoneProject[];
  /** The agents a thread can be started on; none from a computer that leaves the pick to itself. */
  agents: PhoneAgent[];
  /** The computers a thread can run on, the operator's own first; none from a computer that does not say. */
  environments: PhoneEnvironment[];
  /** The clones the computer makes; null from one that makes no project from a phone. */
  making: Making[] | null;
  /** The open thread's chat; null until it is read. */
  chat: Chat | null;
  /** How a thread's row is laid out, as the computer's Settings has it. */
  rows: Rows;
  /** The push, merge, pull request, land or release that waits on a yes. */
  confirm: Confirm | null;
  /** The open thread is not one this phone can open. */
  gone: boolean;
  /** Each thread that went to another computer while the app was open, and its id there. */
  moved: ReadonlyMap<string, string>;
  offline: boolean;
  /** False while CommandSlate restarts on the computer. */
  engine: boolean;
  /** Whether this phone raises a notice when a thread needs the operator while the app is off screen. */
  alerts: boolean;
  /** Turns alerts on or off; false when the system would not allow them. */
  setAlerts: (on: boolean) => Promise<boolean>;
  /** Looks at [thread]'s chat, or at none. */
  look: (thread: string | null) => void;
  /** Asks the computer; throws a `NotDone` when it said no. */
  ask: (asked: Act) => Promise<Done>;
  /** Starts a thread in [project] with [text], on [agent] when one is picked; its id. Throws a `NotDone` when the computer said no. */
  start: (project: string, what: Start) => Promise<string>;
};

/** [threads] with [from] as the [to] it has become; the computer's own next list says the rest. */
function renamed(threads: PhoneThread[], from: string, to: string): PhoneThread[] {
  if (threads.some((one) => one.id === to)) return threads.filter((one) => one.id !== from);
  return threads.map((one) => (one.id === from ? { ...one, id: to, computer: one.moving?.to ?? one.computer, moving: undefined } : one.parent === from ? { ...one, parent: to } : one));
}

const Context = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(Context);
  if (!session) throw new Error("no session");
  return session;
}

/** The id [thread] has now, wherever it has moved to since. */
export function useMoved(thread: string): string {
  const { moved } = useSession();
  const past = new Set<string>();
  let now = thread;
  // One moved there and back may come home to an id it had.
  while (moved.has(now) && !past.has(now)) {
    past.add(now);
    now = moved.get(now)!;
  }
  return now;
}

export function SessionProvider(props: { link: Link; onShut: (why: "revoked" | "unpaired") => void; children: ReactNode }) {
  const { link } = props;
  const [thread, setThread] = useState<string | null>(null);
  const [threads, setThreads] = useState<PhoneThread[] | null>(null);
  const [projects, setProjects] = useState<PhoneProject[]>([]);
  const [agents, setAgents] = useState<PhoneAgent[]>([]);
  const [environments, setEnvironments] = useState<PhoneEnvironment[]>([]);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [rows, setRows] = useState<Rows>(STANDARD_ROWS);
  const [chat, setChat] = useState<Chat | null>(null);
  const [gone, setGone] = useState(false);
  const [offline, setOffline] = useState(false);
  const [engine, setEngine] = useState(true);
  const [making, setMaking] = useState<Making[] | null>(null);
  const [moved, setMoved] = useState<ReadonlyMap<string, string>>(new Map());
  const [again, setAgain] = useState(0);
  const shut = useRef(props.onShut);
  shut.current = props.onShut;
  // Read by the stream's handler, which outlives a render.
  const held = useRef<Chat | null>(null);
  const hold = (next: Chat | null) => {
    held.current = next;
    setChat(next);
  };

  const [alerts, setAlertsOn] = useState(false);
  // The list as last heard, which the next is held against.
  const listed = useRef<PhoneThread[] | null>(null);
  const alerting = useRef(false);
  alerting.current = alerts && !link.demo;
  useEffect(() => {
    if (link.demo) return;
    void alertsWanted().then(setAlertsOn);
  }, [link]);
  useEffect(() => {
    if (!alerts || link.demo) return;
    listenOffScreen(true);
    // Back on screen, the operator sees the threads themselves.
    const seen = AppState.addEventListener("change", (state) => state === "active" && clearAlerts());
    return () => {
      seen.remove();
      listenOffScreen(false);
    };
  }, [alerts, link]);
  const setAlerts = useCallback(async (on: boolean) => {
    const done = await wantAlerts(on);
    if (done) setAlertsOn(on);
    return done;
  }, []);
  const heardThreads = (now: PhoneThread[]) => {
    if (alerting.current && listed.current && AppState.currentState !== "active") raise(newsOf(listed.current, now));
    listed.current = now;
    setThreads(now);
  };

  const look = useCallback((next: string | null) => {
    hold(null);
    setGone(false);
    setThread(next);
  }, []);

  useEffect(
    () =>
      link.follow(thread, {
        state: (state) => (state === "unpaired" ? shut.current("unpaired") : setOffline(state === "offline")),
        news: (news) => {
          if (news.event === "revoked") shut.current("revoked");
          else if (news.event === "engine") setEngine(news.data.ready);
          else if (news.event === "threads") heardThreads(news.data);
          else if (news.event === "projects") setProjects(news.data);
          else if (news.event === "agents") setAgents(news.data);
          else if (news.event === "environments") setEnvironments(news.data);
          else if (news.event === "making") setMaking(news.data);
          else if (news.event === "confirm") setConfirm(news.data);
          else if (news.event === "rows") setRows(news.data);
          else if (news.event === "moved") {
            carry(news.data.from, news.data.to);
            // Its row is the new one's at once, whichever list comes first.
            if (listed.current) heardThreads(renamed(listed.current, news.data.from, news.data.to));
            setMoved((was) => new Map(was).set(news.data.from, news.data.to));
          } else if (news.event === "gone") setGone(true);
          // An event a newer computer sends and this app does not know is passed over.
          else if (news.event === "chat") {
            // One on another computer is back when that computer is.
            setGone(false);
            const next = applyUpdate(held.current, news.data);
            // It does not follow from what is held, so the stream starts over with a whole one.
            if (next) hold(next);
            else setAgain((n) => n + 1);
          }
        },
      }),
    [link, thread, again],
  );

  const ask = useCallback(
    async (asked: Act) => {
      try {
        const done = await link.act(asked);
        if (done.page && asked.verb === "earlier" && held.current?.threadId === asked.thread) hold(prependPage(held.current, done.page, asked.before));
        return done;
      } catch (error) {
        if (error instanceof NotDone && error.refused === "unpaired") shut.current("unpaired");
        throw error;
      }
    },
    [link],
  );

  const start = useCallback(
    async (project: string, what: Start) => {
      try {
        const { thread } = await link.act({ verb: "start", project, ...what });
        if (!thread) throw new NotDone("failed");
        return thread;
      } catch (error) {
        if (error instanceof NotDone && error.refused === "unpaired") shut.current("unpaired");
        throw error;
      }
    },
    [link],
  );

  const session = useMemo<Session>(() => ({ demo: link.demo, threads, projects, agents, environments, making, rows, confirm, chat, gone, moved, offline, engine, alerts, setAlerts, look, ask, start }), [link, threads, projects, agents, environments, making, rows, confirm, chat, gone, moved, offline, engine, alerts, setAlerts, look, ask, start]);
  return <Context.Provider value={session}>{props.children}</Context.Provider>;
}
