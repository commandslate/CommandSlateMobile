// A new project, begun from the phone: a name and what to build, which an
// agent starts on at once, or a repo to clone. The computer does both; a
// clone takes a while, so it can be left to itself and is found in the
// thread list.
import { ChevronLeft, ChevronRight, Monitor, Sparkles } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { NotDone } from "../client";
import { hideMaking, projectAsked, projectDraft } from "../kept";
import { useRuns } from "../runs";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import { GrowingInput } from "../ui/GrowingInput";
import { AgentMark } from "../ui/Marks";
import { ModelSheet, tuningWords } from "../ui/ModelSheet";
import { Banner, Button } from "../ui/parts";
import { Sheet, SheetGroup, SheetRow } from "../ui/Sheet";
import { LOCAL } from "../wire";
import { words as t } from "../words";

/** The name a clone would take from [link], as git has it: the last part, without its ".git". */
const nameOf = (link: string): string => (/([^/:\s]+?)(?:\.git)?\/*$/.exec(link.trim())?.[1] ?? "").slice(0, 80);
/** Plainly no link to a repo. Anything else is the computer's to judge. */
const badLink = (link: string): boolean => /\s/.test(link.trim()) || !/[^/:\s][/:]+[^/:\s]/.test(link.trim());

/** [retry]: a clone that failed, tried again with what was asked of it. */
export function NewProjectScreen(props: { retry?: string; onBack: () => void; onStarted: (thread: string) => void; onCloned: (project: string) => void }) {
  const { c } = useTheme();
  const { ask, making, projects, offline, engine } = useSession();
  // What was typed is there again on coming back, as a new thread's is; a failed clone brings its own.
  const [draft, setDraft] = useState(() => {
    const failed = props.retry ? making?.find((one) => one.id === props.retry) : undefined;
    return props.retry ? { ...projectDraft.now, way: "clone" as const, ...(projectAsked.get(props.retry) ?? { link: "", cloneName: failed?.name ?? "", named: true }) } : projectDraft.now;
  });
  const sent = useRef(false);
  const runs = useRuns(undefined, draft);
  useEffect(() => {
    if (!sent.current) projectDraft.now = { ...draft, tuned: runs.tuned };
  });
  const clone = draft.way === "clone";
  const name = clone ? draft.cloneName : draft.name;
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [linkBad, setLinkBad] = useState(false);
  // What was wrong may be put right by any change.
  const change = (next: Partial<typeof draft>) => (setRefused(null), setDraft((was) => ({ ...was, ...next })));
  const [picker, setPicker] = useState<"computer" | "model" | null>(null);

  // The clone this screen set going, followed for as long as it is looked at.
  const [going, setGoing] = useState<{ id: string; name: string } | null>(null);
  const state = going ? making?.find((one) => one.id === going.id) : undefined;
  const { onCloned } = props;
  // The project may be listed a moment after its clone is done; a thread can only be started in one that is.
  const ready = state?.state === "done" ? projects.find((one) => (state.project ? one.id === state.project : one.name === state.name))?.id : undefined;
  useEffect(() => {
    if (!going || !ready) return;
    hideMaking(going.id);
    onCloned(ready);
  }, [going, ready, onCloned]);
  useEffect(() => {
    if (!going || state?.state !== "failed") return;
    setRefused(state.why ? t.projectNotCloned(state.why) : t.projectNotClonedUnknown);
    hideMaking(going.id);
    projectDraft.now = draft;
    sent.current = false;
    setGoing(null);
  }, [going, state, draft]);

  const away = offline || !engine;
  const enough = clone ? draft.link.trim() !== "" : draft.name.trim() !== "" && draft.text.trim() !== "";
  const off = away || busy || !enough || runs.blocked !== undefined;
  const go = async () => {
    if (off) return;
    if (clone && badLink(draft.link)) return setLinkBad(true);
    setBusy(true);
    setRefused(null);
    const place = runs.environment ? { environment: runs.environment } : {};
    try {
      const called = name.trim() || nameOf(draft.link);
      const done = await ask(clone ? { verb: "projectNew", name: called, clone: draft.link.trim(), ...place } : { verb: "projectNew", name: called, text: draft.text.trim(), ...runs.tuned, ...place });
      if (!done.thread && !done.making) throw new NotDone("failed");
      if (props.retry) hideMaking(props.retry);
      // Sent, so the form starts empty next time.
      sent.current = true;
      projectDraft.clear();
      if (done.thread) return props.onStarted(done.thread);
      projectAsked.set(done.making!, { link: draft.link, cloneName: called, named: true, environment: runs.environment });
      setGoing({ id: done.making!, name: called });
    } catch (error) {
      setRefused(error instanceof NotDone && error.refused === "offline" ? t.projectUnheard : error instanceof NotDone && error.message ? t.projectNotMade(error.message) : t.projectNotMadeUnknown);
    }
    setBusy(false);
  };

  // With the keyboard up, the field typed in is brought to where it can be seen.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const tops = useRef<Record<string, number>>({});
  const toField = (key: string) => setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, (tops.current[key] ?? 0) - space.md), animated: true }), 300);
  const field = (key: string, label: string, box: ReactNode, under?: ReactNode) => (
    <View onLayout={(e) => (tops.current[key] = e.nativeEvent.layout.y)} style={{ gap: space.md }}>
      <Text style={{ color: c.text2, fontSize: type.small, fontWeight: "600", paddingHorizontal: space.sm }}>{label}</Text>
      {box}
      {under}
    </View>
  );
  const line = { minHeight: TOUCH + 6, color: c.text, fontSize: 17, backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: 14, paddingHorizontal: space.xl } as const;
  const pickRow = (icon: ReactNode, words: string, label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${words}`} onPress={() => (tap(), onPress())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 6, paddingHorizontal: space.xl, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
      {icon}
      <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base }}>{words}</Text>
      <ChevronRight size={16} color={c.textOff} />
    </Pressable>
  );
  const tuning = { agents: runs.agents, ...runs.tuned, pickAgent: true };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingRight: space.xl, paddingLeft: space.sm, minHeight: TOUCH + 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={6} onPress={props.onBack} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <ChevronLeft size={24} color={c.text} />
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base, fontWeight: "600" }}>
          {t.newProject}
        </Text>
      </View>
      {offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}

      {going ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xl, padding: space.xxl }}>
          <ActivityIndicator size="large" color={c.accent} />
          <Text style={{ color: c.text, fontSize: type.title, fontWeight: "600", textAlign: "center" }}>{t.cloning(going.name)}</Text>
          <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22, textAlign: "center", maxWidth: 420 }}>{t.cloningNote}</Text>
          <Button kind="plain" label={t.cloningLeave} onPress={props.onBack} />
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView ref={scroll} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.xl, gap: space.xl, width: "100%", maxWidth: 640, alignSelf: "center" }}>
            <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 3, gap: 3, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
              {(["fresh", "clone"] as const).map((way) => (
                <Pressable key={way} accessibilityRole="tab" accessibilityState={{ selected: draft.way === way }} onPress={() => (tap(), change({ way }))} style={({ pressed }) => ({ flex: 1, minHeight: TOUCH - 2, alignItems: "center", justifyContent: "center", borderRadius: radius.lg + 1, backgroundColor: draft.way === way ? c.accentSubtle : "transparent", opacity: pressed ? 0.6 : 1 })}>
                  <Text style={{ color: draft.way === way ? c.text : c.text3, fontSize: type.small + 1, fontWeight: "600" }}>{t.projectWay[way]}</Text>
                </Pressable>
              ))}
            </View>
            {clone
              ? field(
                  "link",
                  t.projectLink,
                  <TextInput
                    key="link"
                    value={draft.link}
                    // The name follows the link until it is given one of its own.
                    onChangeText={(link) => (setLinkBad(false), change({ link, ...(draft.named ? {} : { cloneName: nameOf(link) }) }))}
                    onFocus={() => toField("link")}
                    accessibilityLabel={t.projectLink}
                    placeholder={t.projectLinkHint}
                    placeholderTextColor={c.textOff}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    style={{ ...line, ...(linkBad ? { borderColor: c.warning } : {}) }}
                  />,
                  linkBad ? <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{t.projectLinkBad}</Text> : null,
                )
              : null}
            {field(
              "name",
              t.projectName,
              <TextInput
                key="name"
                value={name}
                // Emptied, a clone's name is the link's again.
                onChangeText={(next) => change(clone ? { cloneName: next, named: next !== "" } : { name: next })}
                onFocus={() => toField("name")}
                accessibilityLabel={t.projectName}
                placeholder={clone ? nameOf(draft.link) || t.projectNameHint : t.projectNameHint}
                placeholderTextColor={c.textOff}
                autoCorrect={false}
                maxLength={80}
                style={line}
              />,
            )}
            {clone
              ? null
              : field(
                  "text",
                  t.projectBuild,
                  <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: 14, paddingHorizontal: space.md }}>
                    <GrowingInput value={draft.text} onChangeText={(text) => change({ text })} onFocus={() => toField("text")} accessibilityLabel={t.projectBuild} placeholder={t.projectBuildHint} />
                  </View>,
                )}
            {runs.choice ? field("computer", t.envPick, pickRow(<Monitor size={17} color={runs.on?.ready ? c.text2 : c.warning} />, runs.on?.name ?? t.envGone, t.envPick, () => setPicker("computer")), runs.blocked ? <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{runs.blocked}</Text> : null) : null}
            {!clone && runs.agents.length > 0 ? field("model", t.newThreadAgent, pickRow(runs.tuned.agent ? <AgentMark id={runs.tuned.agent} size={17} /> : <Sparkles size={17} color={c.text2} />, tuningWords(tuning) ?? t.agentDefault, t.tunePick, () => setPicker("model"))) : null}
          </ScrollView>
          {/* Outside what scrolls, so the button is there with the keyboard up. */}
          <View style={{ gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.lg, borderTopWidth: 1, borderTopColor: c.border, width: "100%", maxWidth: 640, alignSelf: "center" }}>
            {refused ? <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, lineHeight: 18 }}>{refused}</Text> : null}
            <Button label={busy ? t.projectAsking : clone ? t.projectClone : t.projectStart} disabled={off} onPress={() => void go()} />
          </View>
        </KeyboardAvoidingView>
      )}
      {picker === "computer" ? (
        <Sheet title={t.envPick} onClose={() => setPicker(null)}>
          <SheetGroup>
            {runs.all.map((one, at) => (
              <SheetRow key={one.id} first={at === 0} off={!one.ready} icon={<Monitor size={17} color={one.ready ? c.text2 : c.textOff} />} label={one.name} detail={!one.ready ? t.envOffline : one.id === LOCAL ? t.envOwn : undefined} onPress={() => (runs.pickComputer(one.id), change({ environment: one.id }), setPicker(null))} />
            ))}
          </SheetGroup>
        </Sheet>
      ) : null}
      {picker === "model" ? <ModelSheet tuning={tuning} onPick={runs.tune} onClose={() => setPicker(null)} /> : null}
    </SafeAreaView>
  );
}
