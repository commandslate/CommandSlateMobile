import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { NotDone } from "../client";
import { useSession } from "../session";
import { space, TOUCH, type, useTheme } from "../theme";
import { Composer, type TunePick } from "../ui/Composer";
import { ProjectTile } from "../ui/Marks";
import { Banner } from "../ui/parts";
import { words as t } from "../words";

/** A new thread: an empty chat, with its project and what it runs on picked in the box a reply is written in. */
export function NewThreadScreen(props: { project?: string; onBack: () => void; onStarted: (thread: string) => void }) {
  const { c } = useTheme();
  const { projects, agents, start, ask, offline, engine } = useSession();
  const [picked, setPicked] = useState<string | undefined>(props.project ?? projects[0]?.id);
  const project = projects.find((one) => one.id === picked) ?? projects[0];
  const [local, setLocal] = useState(false);
  /** Undefined leaves the pick to the computer. */
  const [tuned, setTuned] = useState<{ agent?: string; model?: string; effort?: string; boost?: true }>({});
  const [refused, setRefused] = useState<string | null>(null);
  const away = offline || !engine;

  // Another agent has other models, so its pick starts over.
  const tune = (pick: TunePick) => setTuned((was) => (pick.agent !== undefined ? (pick.agent === null ? {} : { agent: pick.agent, ...(pick.model ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}) }) : { ...was, ...(pick.model ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}), ...(pick.boost === undefined ? {} : { boost: pick.boost ? (true as const) : undefined }) }));

  const go = async (reply: { text: string; research?: true; diagram?: true; photos?: string[] }): Promise<boolean> => {
    if (!project) return false;
    setRefused(null);
    // It works in every repo of its project.
    const repos = (project.repos ?? []).map((one) => one.id);
    try {
      props.onStarted(await start(project.id, { ...reply, ...tuned, ...(repos.length > 0 ? { repos, ...(local ? { local: true as const } : {}) } : {}) }));
      return true;
    } catch (error) {
      setRefused(error instanceof NotDone && error.message ? t.notStarted(error.message) : t.notStartedUnknown);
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
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xl, padding: space.xxl, overflow: "hidden" }}>
          {project ? <ProjectTile project={project} size={56} round={16} /> : null}
          <Text style={{ color: c.text, fontSize: type.title, fontWeight: "600", textAlign: "center" }}>{t.newThreadAsk}</Text>
        </View>
        {/* By the box, where it is seen with the keyboard up. */}
        {refused ? <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, textAlign: "center", paddingHorizontal: space.xl, paddingBottom: space.md }}>{refused}</Text> : null}
        <Composer
          fresh
          thread="new"
          working={false}
          away={away || !project}
          commands={[]}
          others={[]}
          placeholder={t.newThreadPlaceholder}
          where={{ projects, picked: project?.id, local, onPick: setPicked, onLocal: setLocal }}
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
