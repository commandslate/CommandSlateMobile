import { Check, ChevronLeft, GitBranch, Square, SquareCheck } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { NotDone } from "../client";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { Composer, type TunePick } from "../ui/Composer";
import { ProjectTile } from "../ui/Marks";
import { Banner } from "../ui/parts";
import { words as t } from "../words";

function Row(props: { first: boolean; on: boolean; title: string; note?: string; icon: ReactNode; mark: ReactNode; role: "radio" | "checkbox"; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole={props.role}
      accessibilityState={props.role === "radio" ? { selected: props.on } : { checked: props.on }}
      onPress={props.onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 4, paddingHorizontal: space.xl, paddingVertical: space.md, backgroundColor: pressed ? c.raised : c.surface, borderTopWidth: props.first ? 0 : 1, borderTopColor: c.border })}
    >
      {props.icon}
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={{ color: props.on ? c.text : c.text2, fontSize: type.base, fontWeight: props.on ? "600" : "400" }}>
          {props.title}
        </Text>
        {props.note ? <Text style={{ color: c.text3, fontSize: type.tiny }}>{props.note}</Text> : null}
      </View>
      {props.mark}
    </Pressable>
  );
}

function Group(props: { title: string; note?: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <Text style={{ color: c.text3, fontSize: type.small, fontWeight: "600", paddingHorizontal: space.sm }}>{props.title}</Text>
      <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}>{props.children}</View>
      {props.note ? <Text style={{ color: c.textOff, fontSize: type.tiny, paddingHorizontal: space.sm }}>{props.note}</Text> : null}
    </View>
  );
}

/** A new thread: where it works, what it runs on, and the same box a reply is written in. */
export function NewThreadScreen(props: { project?: string; onBack: () => void; onStarted: (thread: string) => void }) {
  const { c } = useTheme();
  const { projects, agents, start, ask, offline, engine } = useSession();
  const [picked, setPicked] = useState<string | undefined>(props.project ?? projects[0]?.id);
  const project = projects.find((one) => one.id === picked) ?? projects[0];
  const repos = project?.repos ?? [];
  /** The repos left out; every repo of the project is in until unticked. */
  const [out, setOut] = useState<string[]>([]);
  useEffect(() => setOut([]), [project?.id]);
  const [local, setLocal] = useState(false);
  /** Undefined leaves the pick to the computer. */
  const [tuned, setTuned] = useState<{ agent?: string; model?: string; effort?: string; boost?: true }>({});
  const [refused, setRefused] = useState<string | null>(null);
  const away = offline || !engine;
  const working = repos.filter((one) => !out.includes(one.id));

  // Another agent has other models, so its pick starts over.
  const tune = (pick: TunePick) => setTuned((was) => (pick.agent !== undefined ? (pick.agent === null ? {} : { agent: pick.agent }) : { ...was, ...(pick.model ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}), ...(pick.boost === undefined ? {} : { boost: pick.boost ? (true as const) : undefined }) }));

  const go = async (reply: { text: string; research?: true; diagram?: true; photos?: string[] }): Promise<boolean> => {
    if (!project) return false;
    setRefused(null);
    try {
      props.onStarted(await start(project.id, { ...reply, ...tuned, ...(working.length > 0 ? { repos: working.map((one) => one.id), ...(local ? { local: true as const } : {}) } : {}) }));
      return true;
    } catch (error) {
      setRefused(error instanceof NotDone && error.message ? t.notStarted(error.message) : t.notStartedUnknown);
      return false;
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingRight: space.xl, paddingLeft: space.sm, minHeight: TOUCH + 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={6} onPress={props.onBack} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <ChevronLeft size={24} color={c.text} />
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base, fontWeight: "600" }}>
          {project?.name ? t.newThreadIn(project.name) : t.newThread}
        </Text>
      </View>
      {offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.xl, gap: space.xl }}>
          <Group title={t.newThreadWhere}>
            {projects.map((one, index) => {
              const on = one.id === project?.id;
              return <Row key={one.id} role="radio" first={index === 0} on={on} title={one.name || t.noProject} icon={<ProjectTile project={one} size={24} />} mark={on ? <Check size={18} color={c.accent} /> : null} onPress={() => setPicked(one.id)} />;
            })}
          </Group>

          {repos.length > 0 ? (
            <Group title={t.newThreadRepos} note={working.length === 0 ? t.newThreadNoRepos : undefined}>
              {repos.map((one, index) => {
                const on = !out.includes(one.id);
                return (
                  <Row key={one.id} role="checkbox" first={index === 0} on={on} title={one.name} icon={<GitBranch size={16} color={on ? c.text : c.text3} />} mark={on ? <SquareCheck size={20} color={c.accent} /> : <Square size={20} color={c.text3} />} onPress={() => setOut((was) => (on ? [...was, one.id] : was.filter((id) => id !== one.id)))} />
                );
              })}
            </Group>
          ) : null}

          {working.length > 0 ? (
            <Group title={t.newThreadHow}>
              <Row role="radio" first on={!local} title={t.worktree} note={t.worktreeNote} icon={null} mark={!local ? <Check size={18} color={c.accent} /> : null} onPress={() => setLocal(false)} />
              <Row role="radio" first={false} on={local} title={t.inPlace} note={t.inPlaceNote} icon={null} mark={local ? <Check size={18} color={c.accent} /> : null} onPress={() => setLocal(true)} />
            </Group>
          ) : null}
          {refused ? <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{refused}</Text> : null}
        </ScrollView>
        <Composer
          fresh
          thread={`new:${project?.id ?? ""}`}
          working={false}
          away={away || !project}
          commands={[]}
          others={[]}
          placeholder={t.newThreadAsk}
          tuning={agents.length > 0 ? { agents, ...tuned, pickAgent: true } : undefined}
          onTune={tune}
          onPhoto={(data) => ask({ verb: "photo", data }).then((done) => done.photo ?? null, () => null)}
          onSend={go}
          onStop={() => undefined}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
