import { ChevronLeft } from "lucide-react-native";
import { useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { begin, type Begun } from "../begun";
import { NotDone } from "../client";
import { useRuns } from "../runs";
import { useSession } from "../session";
import { space, TOUCH, type, useTheme } from "../theme";
import { Composer } from "../ui/Composer";
import { ProjectTile } from "../ui/Marks";
import { Banner } from "../ui/parts";
import { Starting, type StartStage } from "../ui/Starting";
import { words as t } from "../words";

/** A new thread: an empty chat, with its project and what it runs on picked in the box a reply is written in. */
export function NewThreadScreen(props: { project?: string; /** The computer whose threads the list showed alone. */ computer?: string; onBack: () => void; onNewProject: () => void; onStarted: (thread: string) => void }) {
  const { c } = useTheme();
  const { projects, making, start, ask, offline, engine } = useSession();
  const [picked, setPicked] = useState<string | undefined>(props.project ?? projects[0]?.id);
  const project = projects.find((one) => one.id === picked) ?? projects[0];
  const [local, setLocal] = useState(false);
  // The project's own computer, until one is picked by hand.
  const runs = useRuns(project?.environment, props.computer ? { environment: props.computer } : undefined);
  const [refused, setRefused] = useState<string | null>(null);
  /** What was sent and how far it has got, until the thread opens or is refused. */
  const [sent, setSent] = useState<{ begun: Begun; stage: StartStage } | null>(null);
  const begun = useRef<Begun | null>(null);
  const away = offline || !engine;

  // It starts on no repo, as on the desktop, and its agent adds the ones the work needs; only in place are they named here.
  const repos = (project?.repos ?? []).map((one) => one.id);
  const inPlace = local && repos.length > 0;
  const onBegin = (text: string, photos: number) => {
    Keyboard.dismiss();
    setRefused(null);
    begun.current = { text, at: Date.now(), photos, finding: !inPlace && repos.length > 0 };
    setSent({ begun: begun.current, stage: photos > 0 ? "photos" : "thread" });
  };

  const go = async (reply: { text: string; research?: true; diagram?: true; photos?: string[] }): Promise<boolean> => {
    if (!project || runs.blocked) return (setSent(null), false);
    setSent((was) => was && { ...was, stage: "thread" });
    try {
      const thread = await start(project.id, { ...reply, ...runs.tuned, ...(runs.environment ? { environment: runs.environment } : {}), ...(inPlace ? { repos, local: true as const } : {}) });
      if (begun.current) begin(thread, begun.current);
      props.onStarted(thread);
      return true;
    } catch (error) {
      setSent(null);
      setRefused(error instanceof NotDone && error.refused === "offline" ? t.startUnheard : error instanceof NotDone && error.message ? t.notStarted(error.message) : t.notStartedUnknown);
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
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xl, padding: space.xxl, overflow: "hidden" }}>
          {project ? <ProjectTile project={project} size={56} round={16} /> : null}
          <Text style={{ color: c.text, fontSize: type.title, fontWeight: "600", textAlign: "center" }}>{t.newThreadAsk}</Text>
        </View>
        )}
        {/* By the box, where it is seen with the keyboard up. */}
        {refused ? <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, textAlign: "center", paddingHorizontal: space.xl, paddingBottom: space.md }}>{refused}</Text> : null}
        {/* Kept while the send is on its way, out of sight: it holds the words should the computer say no. */}
        <View style={{ display: sent ? "none" : "flex" }}>
        <Composer
          fresh
          thread="new"
          working={false}
          away={away || !project}
          commands={[]}
          others={[]}
          placeholder={t.newThreadPlaceholder}
          where={{ projects, picked: project?.id, local, onPick: setPicked, onLocal: setLocal, ...(making ? { onNew: props.onNewProject } : {}) }}
          computers={runs.choice ? { all: runs.all, on: runs.on, onPick: runs.pickComputer } : undefined}
          blocked={runs.blocked}
          tuning={runs.agents.length > 0 ? { agents: runs.agents, ...runs.tuned, pickAgent: true } : undefined}
          onTune={runs.tune}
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
