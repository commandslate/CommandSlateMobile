import { ChevronLeft } from "lucide-react-native";
import { useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { begin, type Begun } from "../begun";
import { NotDone } from "../client";
import { useSession } from "../session";
import { space, TOUCH, type, useTheme } from "../theme";
import { Composer, type TunePick } from "../ui/Composer";
import { ProjectTile } from "../ui/Marks";
import { Banner } from "../ui/parts";
import { Starting, type StartStage } from "../ui/Starting";
import { LOCAL } from "../wire";
import { words as t } from "../words";

/** A new thread: an empty chat, with its project and what it runs on picked in the box a reply is written in. */
export function NewThreadScreen(props: { project?: string; computer?: string; onBack: () => void; onStarted: (thread: string) => void }) {
  const { c } = useTheme();
  const { projects, agents: ours, environments, start, ask, offline, engine } = useSession();
  const [picked, setPicked] = useState<string | undefined>(props.project ?? projects[0]?.id);
  const project = projects.find((one) => one.id === picked) ?? projects[0];
  // The project's own computer unless another is picked; a thread with no project stays on the paired one.
  const [on, setOn] = useState<string | undefined>(props.computer);
  const wanted = project?.name ? (on ?? project.environment ?? LOCAL) : LOCAL;
  const computer = environments.some((one) => one.id === wanted) ? wanted : LOCAL;
  const there = computer === LOCAL ? undefined : environments.find((one) => one.id === computer);
  const agents = there ? (there.agents ?? []) : ours;
  const [local, setLocal] = useState(false);
  /** Undefined leaves the pick to the computer. */
  const [tuned, setTuned] = useState<{ agent?: string; model?: string; effort?: string; boost?: true }>({});
  const [refused, setRefused] = useState<string | null>(null);
  /** What was sent and how far it has got, until the thread opens or is refused. */
  const [sent, setSent] = useState<{ begun: Begun; stage: StartStage } | null>(null);
  const begun = useRef<Begun | null>(null);
  const away = offline || !engine;

  // Another agent has other models, so its pick starts over.
  const tune = (pick: TunePick) => setTuned((was) => (pick.agent !== undefined ? (pick.agent === null ? {} : { agent: pick.agent }) : { ...was, ...(pick.model ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}), ...(pick.boost === undefined ? {} : { boost: pick.boost ? (true as const) : undefined }) }));

  // It works in every repo of its project.
  const repos = (project?.repos ?? []).map((one) => one.id);
  const worktrees = local ? 0 : repos.length;
  const onBegin = (text: string, photos: number) => {
    Keyboard.dismiss();
    setRefused(null);
    begun.current = { text, at: Date.now(), photos, worktrees };
    setSent({ begun: begun.current, stage: photos > 0 ? "photos" : "thread" });
  };

  const go = async (reply: { text: string; research?: true; diagram?: true; photos?: string[] }): Promise<boolean> => {
    if (!project) return false;
    setSent((was) => was && { ...was, stage: "thread" });
    try {
      const thread = await start(project.id, { ...reply, ...tuned, ...(there ? { environment: there.id } : {}), ...(repos.length > 0 ? { repos, ...(local ? { local: true as const } : {}) } : {}) });
      if (begun.current) begin(thread, begun.current);
      props.onStarted(thread);
      return true;
    } catch (error) {
      setSent(null);
      setRefused(!(error instanceof NotDone) ? t.notStartedUnknown : error.refused === "offline" ? t.notStartedSilent : error.message ? t.notStarted(error.message) : t.notStartedUnknown);
      return false;
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingRight: space.xl, paddingLeft: space.sm, minHeight: TOUCH + 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={6} onPress={props.onBack} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <ChevronLeft size={24} color={c.text} />
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base, fontWeight: "600" }}>
          {t.newThread}
        </Text>
      </View>
      {offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {sent ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: space.xl }}>
            <Starting begun={sent.begun} stage={sent.stage} />
          </ScrollView>
        ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xl, padding: space.xxl }}>
          {project ? <ProjectTile project={project} size={56} round={16} /> : null}
          <Text style={{ color: c.text, fontSize: type.title, fontWeight: "600", textAlign: "center" }}>{t.newThreadAsk}</Text>
          {there ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center" }}>{`${t.runsOn} ${there.name}`}</Text> : null}
          {refused ? <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, textAlign: "center" }}>{refused}</Text> : null}
        </View>
        )}
        {/* Kept while the send is on its way, out of sight: it holds the words should the computer say no. */}
        <View style={{ display: sent ? "none" : "flex" }}>
        <Composer
          fresh
          thread={`new:${project?.id ?? ""}`}
          working={false}
          away={away || !project}
          commands={[]}
          others={[]}
          placeholder={t.newThreadPlaceholder}
          where={{ projects, picked: project?.id, local, onPick: setPicked, onLocal: setLocal, ...(environments.length > 1 ? { computers: environments, computer, onComputer: (id: string) => (setOn(id), setTuned({})) } : {}) }}
          tuning={agents.length > 0 ? { agents, ...tuned, pickAgent: true } : undefined}
          onTune={tune}
          onPhoto={(data) => ask({ verb: "photo", data }).then((done) => done.photo ?? null, () => null).then((id) => (id === null && setSent(null), id))}
          onBegin={onBegin}
          onSend={go}
          onStop={() => undefined}
        />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
