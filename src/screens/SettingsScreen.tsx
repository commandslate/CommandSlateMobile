import { Archive, BarChart3, Check, ChevronRight, LogOut } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { version } from "../../package.json";
import { canAlert } from "../alerts";
import type { Computer } from "../client";
import { useSession } from "../session";
import { setLook, space, TOUCH, type, useLook, useTheme, type Look } from "../theme";
import { AgentMark, ProjectTile } from "../ui/Marks";
import { ArchiveSheet, InsightsSheet, UsageLines } from "../ui/MoreSheets";
import { Banner } from "../ui/parts";
import { TabBar, useTabBarSpace, type Tab } from "../ui/TabBar";
import type { Act, SpacePrefs } from "../wire";
import { words as t } from "../words";

function Group(props: { title: string; note?: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <Text style={{ color: c.textOff, fontSize: type.tiny, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase", paddingHorizontal: space.md }}>{props.title}</Text>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}>{props.children}</View>
      {props.note ? <Text style={{ color: c.textOff, fontSize: type.tiny, lineHeight: 17, paddingHorizontal: space.sm }}>{props.note}</Text> : null}
    </View>
  );
}

function Line(props: { first?: boolean; title: string; value?: string; icon?: ReactNode; end?: ReactNode; danger?: boolean; onPress?: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable disabled={!props.onPress} accessibilityRole={props.onPress ? "button" : undefined} onPress={props.onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH, paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: props.first ? 0 : 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
      {props.icon}
      <Text numberOfLines={1} style={{ flexShrink: 1, color: props.danger ? c.danger : c.text, fontSize: type.base }}>
        {props.title}
      </Text>
      <View style={{ flex: 1 }} />
      {props.value ? (
        <Text numberOfLines={1} selectable style={{ flexShrink: 1, color: c.text3, fontSize: type.small, textAlign: "right" }}>
          {props.value}
        </Text>
      ) : null}
      {props.end}
    </Pressable>
  );
}

/** The app's settings: the computer it is paired with, alerts, how it looks, and what the computer has. */
export function SettingsScreen(props: { computer: Computer | null; onTab: (tab: Tab) => void; onNew: () => void; onLeave: () => void }) {
  const { c } = useTheme();
  const foot = useTabBarSpace();
  const { demo, offline, engine, alerts, setAlerts, agents, projects, threads, rows, ask } = useSession();
  // A project's settings are reached through one of its threads: a phone names no folder.
  const spaces = useMemo(() => {
    const seen = new Map<string, string>();
    for (const one of threads ?? []) if (!seen.has(one.space ?? "")) seen.set(one.space ?? "", one.id);
    return [...seen].map(([name, thread]) => ({ name, thread }));
  }, [threads]);
  const [spaceAt, setSpaceAt] = useState(0);
  const space1 = spaces[Math.min(spaceAt, spaces.length - 1)];
  const [prefs, setPrefs] = useState<SpacePrefs | null>(null);
  const [prefRefused, setPrefRefused] = useState(false);
  const [archive, setArchive] = useState(false);
  const [spend, setSpend] = useState(false);
  const via = space1?.thread;
  useEffect(() => {
    setPrefs(null);
    if (!via) return;
    let live = true;
    ask({ verb: "prefs", thread: via }).then((done) => live && setPrefs(done.prefs?.space ?? null), () => undefined);
    return () => void (live = false);
  }, [via, ask]);
  const set = useCallback(
    (pref: Extract<Act, { verb: "prefSet" }>["pref"], value: string | boolean | null, of: "app" | "space") => {
      setPrefRefused(false);
      ask({ verb: "prefSet", pref, value, ...(of === "space" && via ? { thread: via } : {}) }).then((done) => done.prefs?.space && setPrefs(done.prefs.space), () => setPrefRefused(true));
    },
    [ask, via],
  );
  const sure = (words: string, yes: () => void) => {
    if (Platform.OS === "web") return void (globalThis.confirm?.(words) && yes());
    Alert.alert(t.setSpace, words, [{ text: t.cancel, style: "cancel" }, { text: t.sureYes, style: "destructive", onPress: yes }]);
  };
  const next = <T,>(all: readonly T[], now: T): T => all[(all.indexOf(now) + 1) % all.length]!;
  const agentIds = [null, ...agents.map((one) => one.id)];
  const look = useLook();
  const [refused, setRefused] = useState(false);
  const waiting = (threads ?? []).filter((one) => one.waiting).length;
  const leave = () => {
    if (demo) return props.onLeave();
    // The web has no alert with buttons; its own confirm stands in.
    if (Platform.OS === "web") return void (globalThis.confirm?.(t.forgetAsk) && props.onLeave());
    Alert.alert(t.forget, t.forgetAsk, [{ text: t.cancel, style: "cancel" }, { text: t.forgetYes, style: "destructive", onPress: props.onLeave }]);
  };
  const looks: [Look, string][] = [["system", t.lookSystem], ["light", t.lookLight], ["dark", t.lookDark]];
  const named = projects.filter((one) => one.name);

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: c.list }}>
      {demo ? <Banner tone="note" words={t.demoBanner} /> : offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: space.xl, paddingTop: space.lg, gap: space.xl, paddingBottom: foot }}>
        <Text accessibilityRole="header" style={{ color: c.text, fontSize: type.large, fontWeight: "600" }}>
          {t.settings}
        </Text>

        <Group title={t.setComputer}>
          {props.computer ? <Line first title={t.setAddress} value={props.computer.address} /> : null}
          <Line first={!props.computer} title={t.setVia} value={demo ? t.viaDemo : props.computer?.pin ? t.viaLan : t.viaTailscale} />
          <Line title={t.setState} value={demo ? t.viaDemo : offline ? t.stateOff : engine ? t.stateOn : t.stateRestart} />
          <Line danger title={demo ? t.leaveDemo : t.forget} end={<LogOut size={18} color={c.danger} />} onPress={leave} />
        </Group>

        <Group title={t.setAlerts} note={!canAlert ? t.setAlertsNone : refused ? t.alertsRefused : t.setAlertsNote}>
          <Line first title={t.alertsChannel} end={<Switch accessibilityLabel={alerts ? t.alertsOff : t.alertsOn} disabled={!canAlert || demo} value={alerts} onValueChange={(on) => void setAlerts(on).then((done) => setRefused(!done))} trackColor={{ true: c.accent, false: c.borderStrong }} />} />
        </Group>

        <Group title={t.setLook}>
          {looks.map(([id, label], index) => (
            <Line key={id} first={index === 0} title={label} end={look === id ? <Check size={18} color={c.accent} /> : null} onPress={() => setLook(id)} />
          ))}
        </Group>

        <Group title={t.threads}>
          <Line first icon={<Archive size={18} color={c.text2} />} title={t.archiveList} value={t.archiveListAbout} end={<ChevronRight size={16} color={c.textOff} />} onPress={() => setArchive(true)} />
          <Line icon={<BarChart3 size={18} color={c.text2} />} title={t.spend} value={t.spendAbout} end={<ChevronRight size={16} color={c.textOff} />} onPress={() => setSpend(true)} />
        </Group>

        <Group title={t.setUsage}>
          <UsageLines />
        </Group>

        <Group title={t.setList} note={prefRefused ? t.prefRefused : t.setListNote}>
          <Line first title={t.listFill} value={t.fills[rows.fill]} onPress={() => set("rowFill", next(["none", "soft", "card", "tone"] as const, rows.fill), "app")} />
          <Line title={t.listDensity} value={t.densities[rows.density]} onPress={() => set("rowDensity", next(["compact", "comfortable", "roomy"] as const, rows.density), "app")} />
        </Group>

        {space1 && prefs ? (
          <Group title={t.setSpace} note={t.setSpaceNote}>
            <Line first title={t.spaceProject} value={space1.name || t.spaceNoProject} onPress={spaces.length > 1 ? () => setSpaceAt((at) => (at + 1) % spaces.length) : undefined} />
            <Line title={t.spaceAccess} value={prefs.access === "full" ? t.accessFull : t.accessAsk} onPress={() => (prefs.access === "full" ? set("access", "ask", "space") : sure(t.sureFull, () => set("access", "full", "space")))} />
            <Line title={t.spaceAway} value={prefs.away === "allow" ? t.awayAllow : t.awayWait} onPress={() => (prefs.away === "allow" ? set("away", "wait", "space") : sure(t.sureAllow, () => set("away", "allow", "space")))} />
            <Line title={t.spaceQuestions} end={<Switch accessibilityLabel={t.spaceQuestions} value={prefs.questions} onValueChange={(on) => set("questions", on, "space")} />} />
            <Line title={t.spaceDiff} value={prefs.diffBase === "local" ? t.diffLocal : t.diffRemote} onPress={() => set("diffBase", prefs.diffBase === "local" ? "remote" : "local", "space")} />
            <Line title={t.spaceAgent} value={agents.find((one) => one.id === prefs.agent)?.name ?? t.agentAuto} onPress={() => set("agent", next(agentIds, prefs.agent), "space")} />
          </Group>
        ) : null}

        <Group title={t.setAgents} note={agents.length === 0 ? t.setAgentsNone : undefined}>
          {agents.map((one, index) => (
            <Line key={one.id} first={index === 0} icon={<AgentMark id={one.id} size={20} />} title={one.name} value={one.models?.length ? t.modelsCount(one.models.length) : undefined} />
          ))}
        </Group>

        {named.length > 0 ? (
          <Group title={t.setProjects}>
            {named.map((one, index) => (
              <Line key={one.id} first={index === 0} icon={<ProjectTile project={one} size={24} />} title={one.name} value={one.repos ? t.reposCount(one.repos.length) : undefined} />
            ))}
          </Group>
        ) : null}

        <Group title={t.setAbout}>
          <Line first title={t.appName} value={`${t.setVersion} ${version}`} />
        </Group>
      </ScrollView>
      {spend ? <InsightsSheet onClose={() => setSpend(false)} /> : null}
      {archive ? <ArchiveSheet onClose={() => setArchive(false)} /> : null}
      <TabBar at="settings" waiting={waiting} canNew={projects.length > 0} onTab={props.onTab} onNew={props.onNew} />
    </SafeAreaView>
  );
}
