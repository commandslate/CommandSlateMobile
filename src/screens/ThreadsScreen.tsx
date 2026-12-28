import { FolderPlus, Search, Users } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, SectionList, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ComputerBar } from "../ui/ComputerBar";
import { Rail } from "../ui/Rail";
import { TabBar, useTabBarSpace, type Tab } from "../ui/TabBar";
import { useSession } from "../session";
import { tap } from "../touch";
import { MakingRows } from "../ui/MakingRows";
import { SearchSheet } from "../ui/MoreSheets";
import { BotsFold, ProjectHead } from "../ui/ProjectHead";
import { TeamSheet } from "../ui/TeamSheet";
import { ArchiveFold, ShelfBar, wakeTime, type Shelf } from "../ui/Shelves";
import { ThreadActions } from "../ui/ThreadActions";
import { MARK_COLUMN, MARK_GAP, ROW_PAD, ThreadRow } from "../ui/ThreadRow";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { Banner, Skeleton } from "../ui/parts";
import { LOCAL, type Mate, type PhoneThread } from "../wire";
import { words as t } from "../words";

/** [id]: the project a thread can be started in from this part's heading. [shelf]: it is out of the list, under a bar at its foot; [note], what that says while shut. */
type Part = { key: string; title: string; project: boolean; id?: string; shelf?: Exclude<Shelf, "archive">; note?: string; count: number; data: PhoneThread[] };

/** The top thread [one] is listed under. Snoozing and tidying are kept on it alone, so its sub-threads stand wherever it does. */
function topOf(one: PhoneThread, byId: ReadonlyMap<string, PhoneThread>): PhoneThread {
  const seen = new Set([one.id]);
  let at = one;
  for (;;) {
    const up = at.parent ? byId.get(at.parent) : undefined;
    if (!up || seen.has(up.id)) return at;
    seen.add(up.id);
    at = up;
  }
}

/** Every open thread: those waiting on the operator first, then each project's, as the desktop's side rail has them. */
export function ThreadsScreen(props: { onOpen: (thread: string) => void; onNew: (project?: string, computer?: string) => void; /** [retry]: a clone that failed, to try again. */ onNewProject: (retry?: string) => void; onTab: (tab: Tab) => void }) {
  const { c } = useTheme();
  const foot = useTabBarSpace();
  const { threads, projects, environments, making, rows, offline, engine, demo } = useSession();
  const [held, setHeld] = useState<string | null>(null);
  const heldThread = held ? threads?.find((one) => one.id === held) : undefined;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const [shut, setShut] = useState<ReadonlySet<string>>(new Set());
  /** The project the rail shows alone; null for every thread. */
  const [picked, setPicked] = useState<string | null>(null);
  // Every project, in the order the computer lists them, then any a thread names that it did not.
  const rail = useMemo(() => {
    const names = projects.map((one) => one.name);
    for (const one of threads ?? []) if (!names.includes(one.space)) names.push(one.space);
    // Threads with no project come first, as direct messages do.
    names.sort((a, b) => Number(a !== "") - Number(b !== ""));
    return names.map((name) => {
      const its = (threads ?? []).filter((one) => one.space === name);
      return { name, project: projects.find((one) => one.name === name) ?? { name }, waiting: its.some((one) => one.waiting), working: its.some((one) => one.working) };
    });
  }, [projects, threads]);
  const shown = picked !== null && rail.some((one) => one.name === picked) ? picked : null;
  // Which computer each thread runs on: a thread names a paired one, and is this one's when it names none.
  const placeOf = (one: { computer?: string }) => (one.computer === undefined ? LOCAL : (environments.find((env) => env.id !== LOCAL && env.name === one.computer)?.id ?? one.computer));
  const [on, setOn] = useState<string | null>(null);
  const computer = environments.length > 1 ? (environments.find((one) => one.id === on) ?? null) : null;
  const counts = new Map<string, number>();
  for (const one of threads ?? []) if (shown === null || one.space === shown) counts.set(placeOf(one), (counts.get(placeOf(one)) ?? 0) + 1);
  const [query, setQuery] = useState("");
  const sought = query.trim().toLowerCase();
  const [said, setSaid] = useState<string | null>(null);
  const [team, setTeam] = useState<{ space: string | null; project?: string; first?: string } | null>(null);
  // Each project's teammates sit under it; read again when the team sheet shuts, where one may have been added.
  const [mates, setMates] = useState<Mate[]>([]);
  const { ask, agents } = useSession();
  useEffect(() => {
    if (team === null) ask({ verb: "team" }).then((done) => setMates(done.team ?? []), () => undefined);
  }, [ask, team]);
  const depths = useMemo(() => new Map<string, number>(), []);
  /** The top thread of each one that is snoozed or tidied away, by itself or with the thread it works for. */
  const away = useMemo(() => {
    const byId = new Map((threads ?? []).map((one) => [one.id, one]));
    return new Map((threads ?? []).map((one) => [one.id, topOf(one, byId)] as const).filter(([, top]) => top.away));
  }, [threads]);
  /** The one shelf that is open. A search opens every one, so nothing it finds is out of sight. */
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const opens = (one: Shelf) => sought !== "" || shelf === one;
  const flip = (one: Shelf) => setShelf((was) => (was === one ? null : one));
  /** Whether the project, the computer and the search leave [one] in. */
  const keeps = (one: { title: string; space: string; computer?: string }) => (shown === null || one.space === shown) && (computer === null || placeOf(one) === computer.id) && (!sought || one.title.toLowerCase().includes(sought) || one.space.toLowerCase().includes(sought));
  const listed = useMemo(() => (threads ?? []).map((one) => one.id).sort().join(), [threads]);
  const sections = useMemo(() => {
    depths.clear();
    const all = (threads ?? []).filter(keeps);
    // A thread a listed bot started sits under that bot's row; another computer's list has no bots.
    const owned = new Set(sought || (computer !== null && computer.id !== LOCAL) ? [] : mates.map((one) => one.id));
    const waiting = all.filter((one) => one.waiting);
    // One that waits is at the top already; said twice, the list would be mostly repeats.
    const all2 = all.filter((one) => !away.has(one.id) && !one.waiting && !(one.mate && owned.has(one.mate)));
    // The list comes newest first, so a project is placed by its newest thread.
    const byName = new Map<string, PhoneThread[]>();
    for (const one of all2) byName.set(one.space, [...(byName.get(one.space) ?? []), one]);
    // Each sub-thread follows the thread it works for.
    const heads = (its: PhoneThread[]) => {
      const ids = new Set(its.map((one) => one.id));
      return its.filter((one) => !one.parent || !ids.has(one.parent));
    };
    const nested = (its: PhoneThread[]) => {
      const under = (parent: string, depth: number): PhoneThread[] => its.filter((one) => one.parent === parent).flatMap((one) => (depths.set(one.id, depth), [one, ...(depth < 6 ? under(one.id, depth + 1) : [])]));
      return heads(its).flatMap((one) => [one, ...under(one.id, 1)]);
    };
    for (const [name, its] of byName) byName.set(name, nested(its));
    // A project with no open thread is still a place to start one, but says nothing of one computer.
    if (threads && !sought && (computer === null || shown !== null)) for (const one of projects) if ((shown === null ? one.name : one.name === shown) && !byName.has(one.name)) byName.set(one.name, []);
    const parts: Part[] = waiting.length > 0 ? [{ key: "waiting", title: t.waitingOnYou, project: false, count: waiting.length, data: waiting }] : [];
    for (const [name, its] of byName) {
      const key = `project:${name}`;
      parts.push({ key, title: name || t.noProject, project: true, id: projects.find((one) => one.name === name)?.id, count: its.length, data: shown === null && shut.has(key) ? [] : its });
    }
    for (const one of ["snoozed", "tidied"] as const) {
      const its = all.filter((thread) => away.get(thread.id)?.away === one && !thread.waiting);
      if (its.length === 0) continue;
      const until = (thread: PhoneThread) => away.get(thread.id)?.until ?? 0;
      // The next to come back first.
      if (one === "snoozed") its.sort((a, b) => until(a) - until(b));
      const next = one === "snoozed" ? until(its[0]!) : 0;
      parts.push({ key: one, title: t.shelf[one], project: false, shelf: one, note: next ? t.shelfNext(wakeTime(next, now)) : undefined, count: heads(its).length, data: opens(one) ? nested(its) : [] });
    }
    return parts;
  }, [threads, projects, environments, shut, shelf, away, sought, shown, computer, mates, now]);
  // Bots run on the paired computer alone, so another one's list has none.
  const matesOf = (project: string | undefined) => (computer !== null && computer.id !== LOCAL ? [] : mates).filter((one, at) => one.project === project && mates.findIndex((other) => other.id === one.id) === at);
  const agentName = (id: string) => agents.find((agent) => agent.id === id)?.name ?? id;
  const toggle = (key: string) =>
    setShut((was) => {
      const next = new Set(was);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: c.list }}>
      {demo ? <Banner tone="note" words={t.demoBanner} /> : offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}
      <View style={{ flex: 1, flexDirection: "row", backgroundColor: c.bg }}>
      {rail.length > 1 ? <Rail items={rail} picked={shown} onPick={setPicked} /> : null}
      <SectionList
        style={{ flex: 1, backgroundColor: c.list, borderTopLeftRadius: rail.length > 1 ? radius.xl : 0 }}
        sections={sections}
        keyExtractor={(thread, index) => `${index}:${thread.id}`}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: rail.length > 1 ? space.md : space.lg, paddingBottom: foot }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ paddingHorizontal: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: space.md, paddingBottom: space.md }}>
            {/* Small: the rail's lit icon has said where this is already. */}
            <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, paddingLeft: space.sm, color: c.text, fontSize: type.large, fontWeight: "600" }}>
              {shown === null ? t.threads : shown || t.noProject}
            </Text>
            <View style={{ flex: 1 }} />
            {making ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t.newProject} hitSlop={{ top: 8, bottom: 8, left: 8, right: 2 }} onPress={() => (tap(), props.onNewProject())} style={({ pressed }) => ({ width: 34, height: 30, alignItems: "center", justifyContent: "center", marginRight: space.md, borderRadius: 15, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
                <FolderPlus size={16} color={c.text2} />
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={t.team} hitSlop={8} onPress={() => setTeam({ space: shown, project: projects.find((one) => one.name === shown)?.id })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 30, paddingHorizontal: space.lg - 2, borderRadius: 15, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
              <Users size={14} color={c.text2} />
              <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.team}</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, height: 38, paddingHorizontal: space.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.lg }}>
            <Search size={15} color={c.text3} />
            <TextInput value={query} onChangeText={setQuery} placeholder={t.search} accessibilityLabel={t.search} placeholderTextColor={c.textOff} autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={{ flex: 1, alignSelf: "stretch", color: c.text, fontSize: type.row, paddingVertical: 0 }} />
          </View>
          <MakingRows onStart={props.onNew} onRetry={props.onNewProject} />
          {environments.length > 1 ? <ComputerBar computers={environments} counts={counts} picked={computer?.id ?? null} onPick={setOn} /> : null}
          </View>
        }
        ListFooterComponent={
          <View>
          {threads ? <ArchiveFold open={opens("archive")} now={now} listed={listed} keeps={keeps} onToggle={() => flip("archive")} /> : null}
          {sought.length >= 2 ? (
            <Pressable accessibilityRole="button" onPress={() => setSaid(query.trim())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, marginTop: space.lg, marginHorizontal: space.md, paddingHorizontal: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
              <Search size={16} color={c.text2} />
              <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.searchSaidFor(query.trim())}</Text>
            </Pressable>
          ) : null}
          </View>
        }
        ListEmptyComponent={!threads ? <View style={{ paddingHorizontal: ROW_PAD }}><Skeleton rows={6} /></View> : <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22, paddingTop: space.xxl, paddingHorizontal: ROW_PAD }}>{sought ? t.noMatches : t.noThreads}</Text>}
        renderSectionHeader={({ section }) =>
          section.project ? (
            <View>
              {/* Shown alone, its name is the screen's title already. */}
              {shown !== null ? <View style={{ height: space.lg }} /> : <ProjectHead
                project={projects.find((one) => one.name === section.title) ?? { name: section.title === t.noProject ? "" : section.title }}
                title={section.title}
                count={section.count}
                open={!shut.has(section.key)}
                onToggle={() => toggle(section.key)}
                onNew={section.id ? () => props.onNew(section.id, computer?.id) : undefined}
              />}
              {shown === null && shut.has(section.key) ? null : (
                <BotsFold
                  mates={matesOf(section.id)}
                  last={section.data.length === 0}
                  open={!shut.has(`bots:${section.key}`)}
                  agentName={agentName}
                  onToggle={() => toggle(`bots:${section.key}`)}
                  onOpen={(mate) => setTeam({ space: mate.space, project: section.id, first: mate.id })}
                  under={(mate) => {
                    const its = sought ? [] : (threads ?? []).filter((thread) => thread.mate === mate.id && !away.has(thread.id) && !thread.waiting);
                    const wide = shut.has(`all:${mate.id}`);
                    return (
                      <>
                        {(wide ? its : its.slice(0, 3)).map((thread) => (
                          <ThreadRow key={thread.id} thread={thread} rows={rows} now={now} depth={1} first={false} last={false} agentName={agentName} onOpen={() => props.onOpen(thread.id)} onHold={() => setHeld(thread.id)} />
                        ))}
                        {its.length > 3 ? (
                          <Pressable accessibilityRole="button" onPress={() => toggle(`all:${mate.id}`)} style={{ minHeight: 32, justifyContent: "center", paddingLeft: ROW_PAD + 16 + MARK_COLUMN + MARK_GAP }}>
                            <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "600" }}>{wide ? t.mateFewerThreads : t.mateMoreThreads(its.length - 3)}</Text>
                          </Pressable>
                        ) : null}
                      </>
                    );
                  }}
                />
              )}
            </View>
          ) : section.shelf ? (
            <ShelfBar shelf={section.shelf} count={section.count} open={opens(section.shelf)} note={section.note} onToggle={() => flip(section.shelf!)} />
          ) : (
            <Text style={{ color: c.warning, fontSize: type.small, fontWeight: "600", paddingTop: space.lg, paddingBottom: space.sm, paddingHorizontal: ROW_PAD }}>{section.title}</Text>
          )
        }
        renderItem={({ item, section, index }) => (
          <ThreadRow
            thread={item}
            rows={rows}
            now={now}
            project={section.project || shown !== null ? undefined : item.space}
            computer={computer === null ? item.computer : undefined}
            note={section.shelf === "snoozed" && item.until ? t.snoozedUntil(wakeTime(item.until, now)) : undefined}
            depth={section.project || section.shelf ? (depths.get(item.id) ?? 0) : 0}
            first={index === 0 && (!section.project || matesOf(section.id).length === 0)}
            last={index === section.data.length - 1}
            agentName={agentName}
            onOpen={() => props.onOpen(item.id)}
            onHold={() => setHeld(item.id)}
          />
        )}
      />
      </View>
      {said !== null ? <SearchSheet first={said} onOpen={(thread) => (setSaid(null), props.onOpen(thread))} onClose={() => setSaid(null)} /> : null}
      {heldThread ? <ThreadActions thread={heldThread} onClose={() => setHeld(null)} /> : null}
      {team ? <TeamSheet space={team.space} project={team.project} first={team.first} onThread={(thread) => (setTeam(null), props.onOpen(thread))} onClose={() => setTeam(null)} /> : null}
      <TabBar at="threads" waiting={(threads ?? []).filter((one) => one.waiting).length} canNew={projects.length > 0} onTab={props.onTab} onNew={() => props.onNew(projects.find((one) => one.name === shown)?.id, computer?.id)} />
    </SafeAreaView>
  );
}
