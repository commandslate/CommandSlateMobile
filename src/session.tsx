// What the paired screens share: the thread list, the open thread's chat,
// and whether the computer is there. One stream feeds all of it, opened
// again for each thread looked at.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { applyUpdate, prependPage } from "./chatSync";
import { NotDone } from "./client";
import type { Link } from "./link";
import type { Act, Chat, PhoneProject, PhoneThread } from "./wire";

export type Session = {
  demo: boolean;
  threads: PhoneThread[] | null;
  /** Where a thread can be started; none from a computer that does not take one from a phone. */
  projects: PhoneProject[];
  /** The open thread's chat; null until it is read. */
  chat: Chat | null;
  /** The open thread is not one this phone can open. */
  gone: boolean;
  offline: boolean;
  /** False while CommandSlate restarts on the computer. */
  engine: boolean;
  /** Looks at [thread]'s chat, or at none. */
  look: (thread: string | null) => void;
  /** Asks the computer; throws a `NotDone` when it said no. */
  ask: (asked: Act) => Promise<void>;
  /** Starts a thread in [project] with [text]; its id. Throws a `NotDone` when the computer said no. */
  start: (project: string, text: string) => Promise<string>;
};

const Context = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(Context);
  if (!session) throw new Error("no session");
  return session;
}

export function SessionProvider(props: { link: Link; onShut: (why: "revoked" | "unpaired") => void; children: ReactNode }) {
  const { link } = props;
  const [thread, setThread] = useState<string | null>(null);
  const [threads, setThreads] = useState<PhoneThread[] | null>(null);
  const [projects, setProjects] = useState<PhoneProject[]>([]);
  const [chat, setChat] = useState<Chat | null>(null);
  const [gone, setGone] = useState(false);
  const [offline, setOffline] = useState(false);
  const [engine, setEngine] = useState(true);
  const [again, setAgain] = useState(0);
  const shut = useRef(props.onShut);
  shut.current = props.onShut;
  // Read by the stream's handler, which outlives a render.
  const held = useRef<Chat | null>(null);
  const hold = (next: Chat | null) => {
    held.current = next;
    setChat(next);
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
          else if (news.event === "threads") setThreads(news.data);
          else if (news.event === "projects") setProjects(news.data);
          else if (news.event === "gone") setGone(true);
          // An event a newer computer sends and this app does not know is passed over.
          else if (news.event === "chat") {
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
        const { page } = await link.act(asked);
        if (page && asked.verb === "earlier" && held.current?.threadId === asked.thread) hold(prependPage(held.current, page, asked.before));
      } catch (error) {
        if (error instanceof NotDone && error.refused === "unpaired") shut.current("unpaired");
        throw error;
      }
    },
    [link],
  );

  const start = useCallback(
    async (project: string, text: string) => {
      try {
        const { thread } = await link.act({ verb: "start", project, text });
        if (!thread) throw new NotDone("failed");
        return thread;
      } catch (error) {
        if (error instanceof NotDone && error.refused === "unpaired") shut.current("unpaired");
        throw error;
      }
    },
    [link],
  );

  const session = useMemo<Session>(() => ({ demo: link.demo, threads, projects, chat, gone, offline, engine, look, ask, start }), [link, threads, projects, chat, gone, offline, engine, look, ask, start]);
  return <Context.Provider value={session}>{props.children}</Context.Provider>;
}
