import { Bell, BellOff, ChevronDown, ChevronRight, Folder, LogOut, MessageSquare, MessagesSquare, Plus, Search, SquarePen } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, SectionList, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { canAlert } from "../alerts";
import { ProjectTile } from "../ui/Marks";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { Banner, Mark } from "../ui/parts";
import type { PhoneThread } from "../wire";
import { words as t } from "../words";

/** How long ago [iso] was, in the fewest letters. */
export function ago(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (!(minutes >= 1)) return t.now;
  if (minutes < 60) return t.minutes(minutes);
  return minutes < 60 * 24 ? t.hours(Math.floor(minutes / 60)) : t.days(Math.floor(minutes / (60 * 24)));
}

function stateOf(thread: PhoneThread): string | null {
  if (thread.waiting === "question") return t.asksQuestion;
  if (thread.waiting === "approval") return t.asksApproval;
  if (thread.waiting === "you") return thread.note || t.needsYou;
  return thread.working ? t.working : null;
}

function Row(props: { thread: PhoneThread; now: number; first: boolean; last: boolean; inProject: boolean; onOpen: () => void }) {
  const { c } = useTheme();
  const { thread } = props;
  const state = stateOf(thread);
  // Under its project's own heading a thread does not name it again.
  const project = props.inProject ? "" : thread.space;
  const about = [state, project].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onOpen}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space.lg,
        minHeight: TOUCH + 16,
        paddingVertical: space.lg,
        paddingHorizontal: space.xl,
        backgroundColor: pressed ? c.raised : c.surface,
        borderColor: c.border,
        borderWidth: 1,
        borderTopWidth: props.first ? 1 : 0,
        borderTopLeftRadius: props.first ? radius.xl : 0,
        borderTopRightRadius: props.first ? radius.xl : 0,
        borderBottomLeftRadius: props.last ? radius.xl : 0,
        borderBottomRightRadius: props.last ? radius.xl : 0,
      })}
    >
      <Mark state={thread.waiting ? "waiting" : thread.working ? "working" : "idle"} />
      <View style={{ flex: 1, gap: space.xs + 1 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: "500" }}>
          {thread.title || t.untitled}
        </Text>
        {about.length > 0 ? (
          <Text numberOfLines={1} style={{ fontSize: type.small, color: c.text3 }}>
            {state ? <Text style={{ color: thread.waiting ? c.warning : c.text2 }}>{state}</Text> : null}
            {state && project ? "  ·  " : null}
            {project}
          </Text>
        ) : null}
      </View>
      <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{ago(thread.at, props.now)}</Text>
    </Pressable>
  );
}

/** One round button on the rail: squarer when it is the one shown, with a mark at its edge, and a dot when a thread of it waits on the operator. */
function RailButton(props: { label: string; on: boolean; waiting: boolean; tile?: boolean; children: React.ReactNode; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={props.label} accessibilityState={{ selected: props.on }} onPress={props.onPress} style={{ width: RAIL, height: 52, alignItems: "center", justifyContent: "center" }}>
      {props.on ? <View style={{ position: "absolute", left: 0, width: 3, height: 28, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: c.text }} /> : null}
      {props.tile ? <View style={{ opacity: props.on ? 1 : 0.82 }}>{props.children}</View> : <View style={{ width: 44, height: 44, borderRadius: props.on ? 14 : 22, alignItems: "center", justifyContent: "center", backgroundColor: props.on ? c.raised : c.surface, borderWidth: 1, borderColor: c.border }}>{props.children}</View>}
      {props.waiting ? <View style={{ position: "absolute", right: 8, top: 4, width: 12, height: 12, borderRadius: 6, backgroundColor: c.warning, borderWidth: 2, borderColor: c.bg }} /> : null}
    </Pressable>
  );
}
const RAIL = 64;

/** [id]: the project a thread can be started in from this part's heading. */
type Part = { key: string; title: string; project: boolean; id?: string; count: number; data: PhoneThread[] };

/** Every open thread: those waiting on the operator first, then each project's, as the desktop's side rail has them. */
export function ThreadsScreen(props: { onOpen: (thread: string) => void; onNew: (project?: string) => void; onLeave: () => void }) {
  const { c } = useTheme();
  const { threads, projects, offline, engine, demo, alerts, setAlerts } = useSession();
  const [alertsRefused, setAlertsRefused] = useState(false);
  const bell = () => void setAlerts(!alerts).then((done) => setAlertsRefused(!done));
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
  const sections = useMemo(() => {
    const all = (threads ?? []).filter((one) => shown === null || one.space === shown).filter((one) => !sought || one.title.toLowerCase().includes(sought) || one.space.toLowerCase().includes(sought));
    const waiting = all.filter((one) => one.waiting);
    // The list comes newest first, so a project is placed by its newest thread.
    const byName = new Map<string, PhoneThread[]>();
    for (const one of all) byName.set(one.space, [...(byName.get(one.space) ?? []), one]);
    // A project with no open thread is still a place to start one.
    if (threads && !sought) for (const one of projects) if ((shown === null ? one.name : one.name === shown) && !byName.has(one.name)) byName.set(one.name, []);
    const parts: Part[] = waiting.length > 0 ? [{ key: "waiting", title: t.waitingOnYou, project: false, count: waiting.length, data: waiting }] : [];
    for (const [name, its] of byName) {
      const key = `project:${name}`;
      parts.push({ key, title: name || t.noProject, project: true, id: projects.find((one) => one.name === name)?.id, count: its.length, data: shut.has(key) ? [] : its });
    }
    return parts;
  }, [threads, projects, shut, sought, shown]);
  const toggle = (key: string) =>
    setShut((was) => {
      const next = new Set(was);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const leave = () => {
    if (demo) return props.onLeave();
    // The web has no alert with buttons; its own confirm stands in.
    if (Platform.OS === "web") return void (globalThis.confirm?.(t.forgetAsk) && props.onLeave());
    Alert.alert(t.forget, t.forgetAsk, [{ text: t.cancel, style: "cancel" }, { text: t.forgetYes, style: "destructive", onPress: props.onLeave }]);
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: c.list }}>
      {demo ? <Banner tone="note" words={t.demoBanner} /> : offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}
      <View style={{ flex: 1, flexDirection: "row" }}>
      {rail.length > 1 ? (
        <ScrollView accessibilityRole="tablist" showsVerticalScrollIndicator={false} style={{ flexGrow: 0, width: RAIL, backgroundColor: c.bg, borderRightWidth: 1, borderRightColor: c.border }} contentContainerStyle={{ paddingVertical: space.md, gap: space.sm }}>
          <RailButton label={t.allThreads} on={shown === null} waiting={false} onPress={() => setPicked(null)}>
            <MessagesSquare size={20} color={shown === null ? c.text : c.text3} />
          </RailButton>
          <View style={{ alignSelf: "center", width: 28, height: 1, backgroundColor: c.border, marginVertical: space.sm }} />
          {rail.map((one) => (
            <RailButton key={one.name} label={t.showProject(one.name || t.noProject)} on={shown === one.name} waiting={one.waiting} tile onPress={() => setPicked(one.name)}>
              <ProjectTile project={one.project} size={44} round={shown === one.name ? 14 : 22} />
            </RailButton>
          ))}
        </ScrollView>
      ) : null}
      <SectionList
        style={{ flex: 1 }}
        sections={sections}
        keyExtractor={(thread, index) => `${index}:${thread.id}`}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xxl * 2 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: space.xl, paddingBottom: space.md }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.headline, fontWeight: "600" }}>
              {shown === null ? t.threads : shown || t.noProject}
            </Text>
            <View style={{ flex: 1 }} />
            {projects.length > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t.newThread} hitSlop={8} onPress={() => props.onNew()} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
                <SquarePen size={20} color={c.text} />
              </Pressable>
            ) : null}
            {canAlert && !demo ? (
              <Pressable accessibilityRole="switch" accessibilityState={{ checked: alerts }} accessibilityLabel={alerts ? t.alertsOff : t.alertsOn} hitSlop={8} onPress={bell} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
                {alerts ? <Bell size={20} color={c.accent} /> : <BellOff size={20} color={c.text3} />}
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={demo ? t.leaveDemo : t.forget} hitSlop={8} onPress={leave} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
              <LogOut size={20} color={c.text3} />
            </Pressable>
          </View>
          {alertsRefused ? <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, lineHeight: 19, paddingBottom: space.md, paddingHorizontal: space.sm }}>{t.alertsRefused}</Text> : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.xl }}>
            <Search size={16} color={c.text3} />
            <TextInput value={query} onChangeText={setQuery} placeholder={t.search} accessibilityLabel={t.search} placeholderTextColor={c.textOff} autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={{ flex: 1, color: c.text, fontSize: type.base, paddingVertical: 0 }} />
          </View>
          </View>
        }
        ListEmptyComponent={<Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22, paddingTop: space.xxl }}>{!threads ? t.loading : sought ? t.noMatches : t.noThreads}</Text>}
        renderSectionHeader={({ section }) =>
          section.project ? (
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
          ) : (
            <Text style={{ color: c.warning, fontSize: type.small, fontWeight: "600", paddingTop: space.xl + 2, paddingBottom: space.md, paddingHorizontal: space.sm }}>{section.title}</Text>
          )
        }
        renderItem={({ item, index, section }) => <Row thread={item} now={now} first={index === 0} last={index === section.data.length - 1} inProject={section.project || shown !== null} onOpen={() => props.onOpen(item.id)} />}
      />
      </View>
    </SafeAreaView>
  );
}
