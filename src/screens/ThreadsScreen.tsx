import { Check, ChevronDown, MessagesSquare, Search, Users } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, SectionList, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ProjectTile } from "../ui/Marks";
import { TAB_BAR_SPACE, TabBar, type Tab } from "../ui/TabBar";
import { useSession } from "../session";
import { tap } from "../touch";
import { SearchSheet } from "../ui/MoreSheets";
import { BotsFold, ProjectHead } from "../ui/ProjectHead";
import { Sheet, SheetGroup, SheetRow } from "../ui/Sheet";
import { TeamSheet } from "../ui/TeamSheet";
import { ThreadActions } from "../ui/ThreadActions";
import { ROW_PAD, ThreadRow } from "../ui/ThreadRow";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { Banner, Skeleton } from "../ui/parts";
import type { Mate, PhoneThread } from "../wire";
import { words as t } from "../words";

/** [id]: the project a thread can be started in from this part's heading. */
type Part = { key: string; title: string; project: boolean; id?: string; count: number; data: PhoneThread[] };

/** Every open thread: those waiting on the operator first, then each project's, as the desktop's side rail has them. */
export function ThreadsScreen(props: { onOpen: (thread: string) => void; onNew: (project?: string) => void; onTab: (tab: Tab) => void }) {
  const { c } = useTheme();
  const { threads, projects, rows, offline, engine, demo } = useSession();
  const [held, setHeld] = useState<string | null>(null);
  const heldThread = held ? threads?.find((one) => one.id === held) : undefined;
  const [now] = useState(Date.now);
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
    const waiting = all.filter((one) => one.waiting);
    // One that waits is at the top already; said twice, the list would be mostly repeats.
    const all2 = all.filter((one) => !away.includes(one) && !one.waiting);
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
  }, [threads, projects, shut, sought, shown]);
  const matesOf = (project: string | undefined) => mates.filter((one, at) => one.project === project && mates.findIndex((other) => other.id === one.id) === at);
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
      <View style={{ flex: 1, flexDirection: "row" }}>
      <SectionList
        style={{ flex: 1 }}
        sections={sections}
        keyExtractor={(thread, index) => `${index}:${thread.id}`}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: TAB_BAR_SPACE }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ paddingHorizontal: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: space.xl, paddingBottom: space.md }}>
            <Pressable accessibilityRole="button" accessibilityLabel={t.pickProject} disabled={rail.length < 2} hitSlop={6} onPress={() => (tap(), setPicking(true))} style={({ pressed }) => ({ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: space.md, opacity: pressed ? 0.6 : 1 })}>
              {shown !== null ? <ProjectTile project={projects.find((one) => one.name === shown) ?? { name: shown }} size={26} /> : null}
              <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.headline, fontWeight: "600" }}>
                {shown === null ? t.threads : shown || t.noProject}
              </Text>
              {rail.length > 1 ? <ChevronDown size={18} color={c.text3} /> : null}
            </Pressable>
            <View style={{ flex: 1 }} />
            <Pressable accessibilityRole="button" accessibilityLabel={t.team} hitSlop={8} onPress={() => setTeam({ space: shown, project: projects.find((one) => one.name === shown)?.id })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 34, paddingHorizontal: space.lg, borderRadius: 17, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
              <Users size={15} color={c.text2} />
              <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.team}</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.xl }}>
            <Search size={16} color={c.text3} />
            <TextInput value={query} onChangeText={setQuery} placeholder={t.search} accessibilityLabel={t.search} placeholderTextColor={c.textOff} autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={{ flex: 1, color: c.text, fontSize: type.base, paddingVertical: 0 }} />
          </View>
          </View>
        }
        ListFooterComponent={
          sought.length >= 2 ? (
            <Pressable accessibilityRole="button" onPress={() => setSaid(query.trim())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, marginTop: space.lg, marginHorizontal: space.md, paddingHorizontal: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
              <Search size={16} color={c.text2} />
              <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.searchSaidFor(query.trim())}</Text>
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={!threads ? <View style={{ paddingHorizontal: ROW_PAD }}><Skeleton rows={6} /></View> : <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22, paddingTop: space.xxl, paddingHorizontal: ROW_PAD }}>{sought ? t.noMatches : t.noThreads}</Text>}
        renderSectionHeader={({ section }) =>
          section.project ? (
            <View>
              <ProjectHead
                project={projects.find((one) => one.name === section.title) ?? { name: section.title }}
                title={section.title}
                count={section.count}
                open={!shut.has(section.key)}
                onToggle={() => toggle(section.key)}
                onNew={section.id ? () => props.onNew(section.id) : undefined}
              />
              {shut.has(section.key) ? null : (
                <BotsFold
                  mates={matesOf(section.id)}
                  last={section.data.length === 0}
                  open={!shut.has(`bots:${section.key}`)}
                  agentName={agentName}
                  onToggle={() => toggle(`bots:${section.key}`)}
                  onOpen={(mate) => setTeam({ space: mate.space, project: section.id, first: mate.id })}
                />
              )}
            </View>
          ) : (
            <Text style={{ color: c.warning, fontSize: type.small, fontWeight: "600", paddingTop: space.xl + 2, paddingBottom: space.sm, paddingHorizontal: ROW_PAD }}>{section.title}</Text>
          )
        }
        renderItem={({ item, section, index }) => (
          <ThreadRow
            thread={item}
            rows={rows}
            now={now}
            project={section.project || shown !== null ? undefined : item.space}
            depth={section.project ? (depths.get(item.id) ?? 0) : 0}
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
      {team ? <TeamSheet space={team.space} project={team.project} first={team.first} onClose={() => setTeam(null)} /> : null}
      <TabBar at="threads" waiting={(threads ?? []).filter((one) => one.waiting).length} canNew={projects.length > 0} onTab={props.onTab} onNew={() => props.onNew(projects.find((one) => one.name === shown)?.id)} />
    </SafeAreaView>
  );
}
