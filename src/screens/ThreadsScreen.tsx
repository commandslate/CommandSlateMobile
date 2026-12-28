import { Check, ChevronDown, ChevronRight, FolderPlus, GitBranch, GitPullRequest, Moon, Timer, MessagesSquare, Monitor, Pin, Plus, Search, Users } from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, SectionList, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { busy, watchWords } from "../going";
import { span } from "../ui/ChatParts";
import { AgentMark, ProjectTile } from "../ui/Marks";
import { TabBar, useTabBarSpace, type Tab } from "../ui/TabBar";
import { useSession } from "../session";
import { tap } from "../touch";
import { MakingRows } from "../ui/MakingRows";
import { SearchSheet } from "../ui/MoreSheets";
import { Face } from "../ui/Face";
import { Sheet, SheetGroup, SheetRow } from "../ui/Sheet";
import { TeamSheet } from "../ui/TeamSheet";
import { ThreadActions } from "../ui/ThreadActions";
import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import { Banner, Mark, Skeleton } from "../ui/parts";
import type { Mate, PhoneThread, RowPart, Rows } from "../wire";
import { words as t } from "../words";

/** How long ago [iso] was, in the fewest letters. */
export function ago(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (!(minutes >= 1)) return t.now;
  if (minutes < 60) return t.minutes(minutes);
  return minutes < 60 * 24 ? t.hours(Math.floor(minutes / 60)) : t.days(Math.floor(minutes / (60 * 24)));
}

/** How long something has run, to the minute: a row is not read by the second. */
const forHow = (ms: number): string => (ms < 3_600_000 ? t.minutes(Math.max(1, Math.floor(ms / 60_000))) : t.spanHours(Math.floor(ms / 3_600_000), Math.floor((ms % 3_600_000) / 60_000)));

function stateOf(thread: PhoneThread, now: number): string | null {
  if (thread.waiting === "question") return t.asksQuestion;
  if (thread.waiting === "approval") return t.asksApproval;
  if (thread.waiting === "you") return thread.note || t.needsYou;
  if (thread.moving) return t.moveState[thread.moving.state](thread.moving.to);
  if (thread.watching) return t.rowGoing(watchWords(thread.watching), forHow(now - thread.watching.since));
  return thread.working ? t.working : null;
}

const PAD = { compact: 7, comfortable: 10, roomy: 14 } as const;
const WAITS = new Set(["questions", "needsYou", "waiting", "conflicts"]);

/** One part of a row, or null when the thread has nothing to say for it. */
function Part(props: { part: RowPart; thread: PhoneThread; now: number }): ReactNode {
  const { c } = useTheme();
  const { thread, part } = props;
  const row = thread.row ?? {};
  const quiet = { color: c.text3, fontSize: type.small } as const;
  switch (part) {
    case "title":
      return (
        <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.base, fontWeight: "500" }}>
          {thread.pinned ? <Pin size={12} color={c.text3} /> : null}
          {thread.pinned ? " " : ""}
          {thread.title || t.untitled}
          {thread.group ? <Text style={{ color: c.textOff, fontWeight: "400" }}>{`  ${thread.group}`}</Text> : null}
        </Text>
      );
    case "provider":
      return row.provider ? <AgentMark id={row.provider} size={14} /> : null;
    case "agentState":
      return busy(thread) || thread.moving?.state === "moving" ? <Mark state="working" /> : row.asleep ? <Moon accessibilityLabel={t.rowAsleep} size={13} color={c.textOff} /> : null;
    case "ci":
      return row.ci ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: row.ci === "failed" ? c.danger : row.ci === "passed" ? c.success : c.warning }} /> : null;
    case "diff":
      return row.diff ? (
        <Text style={{ fontSize: type.tiny, fontFamily: mono, fontVariant: ["tabular-nums"] }}>
          <Text style={{ color: c.success }}>+{row.diff.added}</Text>
          <Text style={{ color: c.danger }}> -{row.diff.removed}</Text>
        </Text>
      ) : null;
    case "state": {
      const words = stateOf(thread, props.now) ?? (row.state ? t.rowState[row.state.kind] : "");
      const waits = thread.waiting || thread.moving?.state === "failed" || (!busy(thread) && row.state && WAITS.has(row.state.kind));
      return words ? (
        <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: type.small, fontWeight: waits ? "600" : "400", color: waits ? c.warning : busy(thread) || thread.moving ? c.accent : row.state?.kind === "ready" ? c.success : c.text2 }}>
          {words}
        </Text>
      ) : null;
    }
    case "repo":
      return row.repo ? (
        <Text numberOfLines={1} style={{ ...quiet, flexShrink: 1 }}>
          {row.moreRepos ? t.rowMoreRepos(row.repo, row.moreRepos) : row.repo}
        </Text>
      ) : null;
    case "branch":
      return row.branch ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 3, flexShrink: 4 }}>
          <GitBranch size={12} color={c.textOff} />
          <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
            {row.branch}
          </Text>
        </View>
      ) : null;
    case "request":
      return row.request ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
          <GitPullRequest size={12} color={row.request.merged ? c.accent : c.text3} />
          <Text style={{ color: row.request.merged ? c.accent : c.text3, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{row.request.label}</Text>
        </View>
      ) : null;
    case "ticket":
      return row.ticket ? (
        <Text numberOfLines={1} style={{ maxWidth: 110, color: c.text2, fontSize: type.tiny, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.sm, backgroundColor: c.raised, overflow: "hidden" }}>
          {row.ticket}
        </Text>
      ) : null;
    case "time":
      return row.workedMs ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
          <Timer size={12} color={c.textOff} />
          <Text style={{ color: c.text3, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{span(row.workedMs)}</Text>
        </View>
      ) : null;
    case "active":
      return <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{ago(thread.at, props.now)}</Text>;
    case "model":
      return row.model ? (
        <Text numberOfLines={1} style={{ ...quiet, fontSize: type.tiny, flexShrink: 1 }}>
          {row.model}
        </Text>
      ) : null;
  }
}

/** A thread's row, laid out as the computer's Settings > Sidebar > Thread rows has it: its lines, its density and its background. */
function Row(props: { thread: PhoneThread; rows: Rows; now: number; inProject: boolean; depth: number; onOpen: () => void; onHold: () => void }) {
  const { c } = useTheme();
  const { thread, rows } = props;
  const kind = thread.row?.state?.kind;
  const edge = thread.waiting || (kind && WAITS.has(kind)) ? c.warning : kind === "ready" ? c.success : kind === "merged" ? c.accent : "transparent";
  const tint = edge === c.warning ? c.warningSubtle : edge === c.success ? c.successSubtle : edge === c.accent ? c.accentSubtle : c.list;
  const card = rows.fill === "card";
  const fill = card ? c.surface : rows.fill === "soft" ? c.list : rows.fill === "tone" ? tint : "transparent";
  const sides = (parts: RowPart[]) => parts.map((part) => <Part key={part} part={part} thread={thread} now={props.now} />);
  // The phone's list has no column for it, so a thread outside its project's own list names the project last.
  const project = props.inProject ? "" : thread.space;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onOpen}
      onLongPress={() => (tap(), props.onHold())}
      delayLongPress={320}
      style={({ pressed }) => ({
        gap: rows.density === "compact" ? 2 : 4,
        paddingVertical: PAD[rows.density],
        // A sub-thread sits in under the thread it works for.
        marginLeft: Math.min(props.depth, 3) * 16,
        paddingLeft: space.lg,
        paddingRight: space.lg,
        marginBottom: rows.fill === "none" ? 0 : rows.density === "compact" ? 3 : 5,
        borderRadius: radius.lg,
        ...(card ? { borderWidth: 1, borderColor: c.border } : {}),
        backgroundColor: pressed ? c.raised : fill,
      })}
    >
      {rows.lines.map((line, at) => (
        <View key={at} style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: at === 0 ? 20 : 16 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: space.md - 1, overflow: "hidden" }}>{sides(line.start)}</View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md - 1 }}>{sides(line.end)}</View>
        </View>
      ))}
      {project || thread.computer ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          {project ? (
            <Text numberOfLines={1} style={{ flexShrink: 1, color: c.textOff, fontSize: type.tiny }}>
              {project}
            </Text>
          ) : null}
          {thread.computer ? (
            <View style={{ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 3 }}>
              <Monitor size={11} color={c.textOff} />
              <Text numberOfLines={1} accessibilityLabel={t.runsOn(thread.computer)} style={{ flexShrink: 1, color: c.textOff, fontSize: type.tiny }}>
                {thread.computer}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}


/** [id]: the project a thread can be started in from this part's heading. */
type Part = { key: string; title: string; project: boolean; id?: string; count: number; data: PhoneThread[] };

/** Every open thread: those waiting on the operator first, then each project's, as the desktop's side rail has them. */
export function ThreadsScreen(props: { onOpen: (thread: string) => void; onNew: (project?: string) => void; /** [retry]: a clone that failed, to try again. */ onNewProject: (retry?: string) => void; onTab: (tab: Tab) => void }) {
  const { c } = useTheme();
  const foot = useTabBarSpace();
  const { threads, projects, making, rows, offline, engine, demo } = useSession();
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
    return names.filter((name) => name !== "").map((name) => ({ name, project: projects.find((one) => one.name === name) ?? { name }, waiting: (threads ?? []).some((one) => one.space === name && one.waiting) }));
  }, [projects, threads]);
  const shown = picked !== null && rail.some((one) => one.name === picked) ? picked : null;
  const [query, setQuery] = useState("");
  const sought = query.trim().toLowerCase();
  const [said, setSaid] = useState<string | null>(null);
  const [team, setTeam] = useState<{ space: string | null; project?: string; first?: string } | null>(null);
  // Each project's teammates sit under it; read again when the team sheet shuts, where one may have been added.
  const [mates, setMates] = useState<Mate[]>([]);
  const [picking, setPicking] = useState(false);
  const { ask, agents } = useSession();
  useEffect(() => {
    if (team === null) ask({ verb: "team" }).then((done) => setMates(done.team ?? []), () => undefined);
  }, [ask, team]);
  const depths = useMemo(() => new Map<string, number>(), []);
  const sections = useMemo(() => {
    depths.clear();
    const all = (threads ?? []).filter((one) => shown === null || one.space === shown).filter((one) => !sought || one.title.toLowerCase().includes(sought) || one.space.toLowerCase().includes(sought));
    // Put away, for a time or until something moves: out of the lists, in a part of their own.
    const away = all.filter((one) => one.away && !one.waiting);
    // A thread a listed teammate started sits under that teammate's row.
    const owned = new Set(mates.map((one) => one.id));
    const all2 = all.filter((one) => !away.includes(one) && !(one.mate && owned.has(one.mate) && !sought));
    const waiting = all.filter((one) => one.waiting);
    // The list comes newest first, so a project is placed by its newest thread.
    const byName = new Map<string, PhoneThread[]>();
    for (const one of all2) byName.set(one.space, [...(byName.get(one.space) ?? []), one]);
    // Each sub-thread follows the thread it works for.
    for (const [name, its] of byName) {
      const ids = new Set(its.map((one) => one.id));
      const under = (parent: string, depth: number): PhoneThread[] => its.filter((one) => one.parent === parent).flatMap((one) => (depths.set(one.id, depth), [one, ...(depth < 6 ? under(one.id, depth + 1) : [])]));
      byName.set(name, its.filter((one) => !one.parent || !ids.has(one.parent)).flatMap((one) => [one, ...under(one.id, 1)]));
    }
    // A project with no open thread is still a place to start one.
    if (threads && !sought) for (const one of projects) if ((shown === null ? one.name : one.name === shown) && !byName.has(one.name)) byName.set(one.name, []);
    const parts: Part[] = waiting.length > 0 ? [{ key: "waiting", title: t.waitingOnYou, project: false, count: waiting.length, data: waiting }] : [];
    for (const [name, its] of byName) {
      const key = `project:${name}`;
      parts.push({ key, title: name || t.noProject, project: true, id: projects.find((one) => one.name === name)?.id, count: its.length, data: shut.has(key) ? [] : its });
    }
    // Shut until asked for: these are the ones set aside.
    if (away.length > 0) parts.push({ key: "away", title: t.putAway, project: false, count: away.length, data: shut.has("away") ? away : [] });
    return parts;
  }, [threads, projects, shut, sought, shown, mates]);
  const toggle = (key: string) =>
    setShut((was) => {
      const next = new Set(was);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: c.list }}>
      {demo ? <Banner tone="note" words={t.demoBanner} /> : offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}
      <View style={{ flex: 1, flexDirection: "row" }}>
      <SectionList
        style={{ flex: 1 }}
        sections={sections}
        keyExtractor={(thread, index) => `${index}:${thread.id}`}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: foot }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: space.xl, paddingBottom: space.md }}>
            <Pressable accessibilityRole="button" accessibilityLabel={t.pickProject} disabled={rail.length < 2} hitSlop={6} onPress={() => (tap(), setPicking(true))} style={({ pressed }) => ({ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: space.md, opacity: pressed ? 0.6 : 1 })}>
              {shown !== null ? <ProjectTile project={projects.find((one) => one.name === shown) ?? { name: shown }} size={26} /> : null}
              <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.headline, fontWeight: "600" }}>
                {shown === null ? t.threads : shown || t.noProject}
              </Text>
              {rail.length > 1 ? <ChevronDown size={18} color={c.text3} /> : null}
            </Pressable>
            <View style={{ flex: 1 }} />
            {making ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t.newProject} hitSlop={{ top: 8, bottom: 8, left: 8, right: 2 }} onPress={() => (tap(), props.onNewProject())} style={({ pressed }) => ({ width: 38, height: 34, alignItems: "center", justifyContent: "center", marginRight: space.md, borderRadius: 17, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
                <FolderPlus size={16} color={c.text2} />
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={t.team} hitSlop={8} onPress={() => setTeam({ space: shown, project: projects.find((one) => one.name === shown)?.id })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 34, paddingHorizontal: space.lg, borderRadius: 17, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
              <Users size={15} color={c.text2} />
              <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.team}</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.xl }}>
            <Search size={16} color={c.text3} />
            <TextInput value={query} onChangeText={setQuery} placeholder={t.search} accessibilityLabel={t.search} placeholderTextColor={c.textOff} autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={{ flex: 1, color: c.text, fontSize: type.base, paddingVertical: 0 }} />
          </View>
          <MakingRows onStart={props.onNew} onRetry={props.onNewProject} />
          </View>
        }
        ListFooterComponent={
          sought.length >= 2 ? (
            <Pressable accessibilityRole="button" onPress={() => setSaid(query.trim())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, marginTop: space.lg, paddingHorizontal: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
              <Search size={16} color={c.text2} />
              <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.searchSaidFor(query.trim())}</Text>
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={!threads ? <Skeleton rows={6} /> : <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22, paddingTop: space.xxl }}>{sought ? t.noMatches : t.noThreads}</Text>}
        renderSectionHeader={({ section }) =>
          section.project ? (
            <View>
            <View style={{ flexDirection: "row", alignItems: "center", paddingTop: space.lg }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: !shut.has(section.key) }}
              onPress={() => toggle(section.key)}
              style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.sm, opacity: pressed ? 0.6 : 1 })}
            >
              <ProjectTile project={projects.find((one) => one.name === section.title) ?? { name: section.title }} size={20} />
              <Text numberOfLines={1} style={{ flex: 1, color: c.text2, fontSize: type.small, fontWeight: "600" }}>
                {section.title}
              </Text>
              <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{section.count}</Text>
              {shut.has(section.key) ? <ChevronRight size={16} color={c.text3} /> : <ChevronDown size={16} color={c.text3} />}
            </Pressable>
            {section.id ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t.newThreadIn(section.title)} hitSlop={4} onPress={() => props.onNew(section.id)} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
                <Plus size={18} color={c.text2} />
              </Pressable>
            ) : null}
            </View>
            {!shut.has(section.key) && section.id && mates.some((one) => one.project === section.id) ? (
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: !shut.has(`bots:${section.key}`) }} onPress={() => toggle(`bots:${section.key}`)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 30, paddingHorizontal: space.sm, opacity: pressed ? 0.6 : 1 })}>
                {shut.has(`bots:${section.key}`) ? <ChevronRight size={13} color={c.textOff} /> : <ChevronDown size={13} color={c.textOff} />}
                <Text style={{ color: c.textOff, fontSize: type.tiny, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase" }}>{t.bots(mates.filter((one, at) => one.project === section.id && mates.findIndex((other) => other.id === one.id) === at).length)}</Text>
              </Pressable>
            ) : null}
            {shut.has(section.key) || shut.has(`bots:${section.key}`)
              ? null
              : mates
                  .filter((one, at) => one.project === section.id && mates.findIndex((other) => other.id === one.id) === at)
                  .map((one) => {
                    const its = sought ? [] : (threads ?? []).filter((thread) => thread.mate === one.id && !thread.away);
                    const wide = shut.has(`all:${one.id}`);
                    return (
                    <View key={one.id}>
                    <Pressable accessibilityRole="button" onPress={() => (tap(), setTeam({ space: one.space, project: section.id, first: one.id }))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.sm, borderRadius: radius.lg, backgroundColor: pressed ? c.raised : "transparent" })}>
                      <Face face={one.face} hue={one.hue} size={30} state={one.state} />
                      <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.small, fontWeight: "600" }}>{one.name}</Text>
                      {one.waiting ? <Text style={{ color: c.warning, fontSize: type.tiny, fontWeight: "700" }}>{t.mateWaiting(one.waiting)}</Text> : null}
                      <View style={{ flex: 1 }} />
                      {one.state === "working" ? <ActivityIndicator size="small" color={c.warning} /> : one.state === "newReply" || one.state === "needsYou" || one.state === "error" ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: one.state === "needsYou" ? c.warning : one.state === "error" ? c.danger : c.accent }} /> : null}
                      <AgentMark id={one.agent} size={13} />
                      <Text numberOfLines={1} style={{ maxWidth: 130, color: c.text3, fontSize: type.tiny }}>{one.model ?? agents.find((agent) => agent.id === one.agent)?.name ?? one.agent}</Text>
                    </Pressable>
                    {(wide ? its : its.slice(0, 3)).map((thread) => <Row key={thread.id} thread={thread} rows={rows} now={now} inProject depth={1} onOpen={() => props.onOpen(thread.id)} onHold={() => setHeld(thread.id)} />)}
                    {its.length > 3 ? (
                      <Pressable accessibilityRole="button" onPress={() => toggle(`all:${one.id}`)} style={{ minHeight: 32, justifyContent: "center", paddingLeft: space.xxl + space.md }}>
                        <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "600" }}>{wide ? t.mateFewerThreads : t.mateMoreThreads(its.length - 3)}</Text>
                      </Pressable>
                    ) : null}
                    </View>
                    );
                  })}
            </View>
          ) : (
            <Text style={{ color: c.warning, fontSize: type.small, fontWeight: "600", paddingTop: space.xl + 2, paddingBottom: space.md, paddingHorizontal: space.sm }}>{section.title}</Text>
          )
        }
        renderItem={({ item, section }) => <Row thread={item} rows={rows} now={now} inProject={section.project || shown !== null} depth={section.project ? (depths.get(item.id) ?? 0) : 0} onOpen={() => props.onOpen(item.id)} onHold={() => setHeld(item.id)} />}
      />
      </View>
      {said !== null ? <SearchSheet first={said} onOpen={(thread) => (setSaid(null), props.onOpen(thread))} onClose={() => setSaid(null)} /> : null}
      {picking ? (
        <Sheet onClose={() => setPicking(false)} title={t.pickProject}>
          <SheetGroup>
            <SheetRow first icon={<MessagesSquare size={18} color={c.text2} />} label={t.allThreads} end={shown === null ? <Check size={16} color={c.accent} /> : undefined} onPress={() => (setPicked(null), setPicking(false))} />
            {rail.map((one) => (
              <SheetRow key={one.name} icon={<ProjectTile project={one.project} size={22} />} label={one.name || t.noProject} detail={one.waiting ? t.needsYou : undefined} end={shown === one.name ? <Check size={16} color={c.accent} /> : undefined} onPress={() => (setPicked(one.name), setPicking(false))} />
            ))}
          </SheetGroup>
        </Sheet>
      ) : null}
      {heldThread ? <ThreadActions thread={heldThread} onClose={() => setHeld(null)} /> : null}
      {team ? <TeamSheet space={team.space} project={team.project} first={team.first} onThread={(thread) => (setTeam(null), props.onOpen(thread))} onClose={() => setTeam(null)} /> : null}
      <TabBar at="threads" waiting={(threads ?? []).filter((one) => one.waiting).length} canNew={projects.length > 0} onTab={props.onTab} onNew={() => props.onNew(projects.find((one) => one.name === shown)?.id)} />
    </SafeAreaView>
  );
}
