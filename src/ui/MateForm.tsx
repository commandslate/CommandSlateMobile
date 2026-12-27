// A teammate's form: its face, name, job, colour and the agent it runs on.
// A new one, or one being changed.
import { Dices, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";

import { NotDone } from "../client";
import { BODIES, CHEEKS, EYES, HUES, TONES, TOPS } from "../face";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Mate } from "../wire";
import { words as t } from "../words";
import { Face } from "./Face";
import { AgentMark } from "./Marks";
import { Button } from "./parts";

const LOOKS = { body: BODIES, tone: TONES, eyes: EYES, top: TOPS, cheeks: CHEEKS } as const;
type Look = keyof typeof LOOKS;
const any = <T,>(all: readonly T[]): T => all[Math.floor(Math.random() * all.length)]!;

export function MateForm(props: { mate?: Mate; project?: string; onDone: (team: Mate[]) => void; onCancel: () => void }) {
  const { c } = useTheme();
  const { ask, agents } = useSession();
  const [roles, setRoles] = useState<string[] | null>(null);
  const [name, setName] = useState(props.mate?.name ?? "");
  const [role, setRole] = useState<string | null>(props.mate?.role ?? null);
  const [job, setJob] = useState("");
  const [mayDo, setMayDo] = useState("");
  const [style, setStyle] = useState("");
  // As the record had them, so only words the operator changed are sent.
  const [had, setHad] = useState({ mayDo: "", style: "" });
  // Null until the operator flips it: a role's own rule stands otherwise.
  const [auto, setAuto] = useState<boolean | null>(null);
  const [wasAuto, setWasAuto] = useState(false);
  const [hue, setHue] = useState(props.mate?.hue ?? Math.floor(Math.random() * HUES.length));
  const [face, setFace] = useState<Record<string, string | number>>(props.mate?.face ?? { body: any(BODIES), tone: any(TONES), eyes: any(EYES), top: any(TOPS), cheeks: any(CHEEKS) });
  const [agent, setAgent] = useState(props.mate?.agent ?? agents[0]?.id ?? "claude");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [sure, setSure] = useState(false);

  useEffect(() => {
    ask(props.mate ? { verb: "mateForm", mate: props.mate.id } : { verb: "mateForm" }).then(
      (done) => {
        setRoles(done.form?.roles ?? []);
        const was = done.form?.mate;
        if (!was) return setRole((now) => now ?? done.form?.roles[0] ?? null);
        setRole(was.role ?? null);
        setJob(was.role ? "" : was.job);
        setMayDo(was.mayDo ?? "");
        setStyle(was.style ?? "");
        setHad({ mayDo: was.mayDo ?? "", style: was.style ?? "" });
        setWasAuto(was.threadStart === "auto");
        setAgent(was.agent);
      },
      () => setRoles([]),
    );
  }, [ask, props.mate]);

  const run = async (act: Parameters<typeof ask>[0]) => {
    setBusy(true);
    setSaid(null);
    try {
      const done = await ask(act);
      if (done.team) return props.onDone(done.team);
    } catch (error) {
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
    }
    setBusy(false);
  };
  const save = () => void run({ verb: "mateSave", ...(props.mate ? { mate: props.mate.id } : { project: props.project ?? "" }), name: name.trim(), ...(role ? { role } : { job: job.trim() }), ...(mayDo.trim() !== had.mayDo.trim() ? { mayDo: mayDo.trim() } : {}), ...(style.trim() !== had.style.trim() ? { style: style.trim() } : {}), ...(auto !== null && auto !== wasAuto ? { threadStart: auto ? ("auto" as const) : ("propose" as const) } : {}), hue, agent, face });
  const off = busy || !name.trim() || (!role && !job.trim());
  const head = (words: string) => <Text style={{ color: c.textOff, fontSize: type.tiny, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase" }}>{words}</Text>;
  const chip = (key: string, label: string, on: boolean, onPress: () => void, lead?: React.ReactNode) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => (tap(), onPress())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 36, paddingHorizontal: space.lg, borderRadius: 18, borderWidth: 1, borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSubtle : pressed ? c.raised : c.surface })}>
      {lead}
      <Text style={{ color: on ? c.text : c.text2, fontSize: type.small, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
  const box = { color: c.text, fontSize: type.base, backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.lg, paddingHorizontal: space.lg } as const;

  if (!roles) return <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} />;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.xl, gap: space.xl, paddingBottom: space.xxl * 2 }}>
      <View style={{ alignItems: "center", gap: space.md }}>
        <View style={{ width: 150, height: 150, borderRadius: 75, alignItems: "center", justifyContent: "center", backgroundColor: `${HUES[hue]}22` }}>
          <Face face={face} hue={hue} size={104} />
        </View>
        <Button kind="plain" icon={<Dices size={15} color={c.text2} />} label={t.mateShuffle} onPress={() => setFace({ body: any(BODIES), tone: any(TONES), eyes: any(EYES), top: any(TOPS), cheeks: any(CHEEKS) })} />
      </View>

      <View style={{ gap: space.md }}>
        {head(t.mateName)}
        <TextInput value={name} onChangeText={setName} maxLength={80} placeholder={t.mateNameHint} placeholderTextColor={c.textOff} selectionColor={c.accent} style={{ ...box, height: TOUCH + 4 }} />
      </View>

      <View style={{ gap: space.md }}>
        {head(t.mateJob)}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
          {roles.filter((key) => t.teamRoles[key]?.blurb || key === role).map((key) => chip(key, t.teamRoles[key]?.name ?? key, role === key, () => setRole(key)))}
          {chip("own", t.mateOwnJob, role === null, () => setRole(null))}
        </View>
        {role ? (
          <Text style={{ color: c.text3, fontSize: type.small, lineHeight: 20 }}>{t.teamRoles[role]?.blurb ?? ""}</Text>
        ) : (
          <TextInput multiline value={job} onChangeText={setJob} maxLength={4000} placeholder={t.mateJobHint} placeholderTextColor={c.textOff} selectionColor={c.accent} style={{ ...box, minHeight: 96, paddingVertical: space.md, lineHeight: 22, textAlignVertical: "top" }} />
        )}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontSize: type.base, fontWeight: "600" }}>{t.mateAutoStart}</Text>
          <Text style={{ color: c.text3, fontSize: type.tiny, lineHeight: 17 }}>{t.mateAutoStartNote}</Text>
        </View>
        <Switch accessibilityLabel={t.mateAutoStart} value={auto ?? wasAuto} onValueChange={setAuto} />
      </View>

      <View style={{ gap: space.md }}>
        {head(t.mateMayDo)}
        <TextInput multiline value={mayDo} onChangeText={setMayDo} maxLength={4000} placeholder={t.mateMayDoHint} placeholderTextColor={c.textOff} selectionColor={c.accent} style={{ ...box, minHeight: 72, paddingVertical: space.md, lineHeight: 21, textAlignVertical: "top" }} />
        {head(t.mateStyle)}
        <TextInput multiline value={style} onChangeText={setStyle} maxLength={4000} placeholder={t.mateStyleHint} placeholderTextColor={c.textOff} selectionColor={c.accent} style={{ ...box, minHeight: 56, paddingVertical: space.md, lineHeight: 21, textAlignVertical: "top" }} />
      </View>

      <View style={{ gap: space.md }}>
        {head(t.mateColour)}
        <View style={{ flexDirection: "row", gap: space.md }}>
          {HUES.map((colour, index) => (
            <Pressable key={colour} accessibilityRole="button" accessibilityLabel={t.mateColour} accessibilityState={{ selected: hue === index }} hitSlop={4} onPress={() => (tap(), setHue(index))} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colour, borderWidth: 3, borderColor: hue === index ? c.text : "transparent" }} />
          ))}
        </View>
      </View>

      <View style={{ gap: space.md }}>
        {head(t.mateLook)}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
          {(Object.keys(LOOKS) as Look[]).map((key) => {
            const all = LOOKS[key] as readonly string[];
            const now = typeof face[key] === "string" ? (face[key] as string) : all[0]!;
            return chip(key, `${t.mateLooks[key]}: ${now}`, false, () => setFace((was) => ({ ...was, [key]: all[(all.indexOf(now) + 1) % all.length]! })));
          })}
        </View>
      </View>

      {agents.length > 0 ? (
        <View style={{ gap: space.md }}>
          {head(t.mateAgent)}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>{agents.map((one) => chip(one.id, one.name, agent === one.id, () => setAgent(one.id), <AgentMark id={one.id} size={14} />))}</View>
        </View>
      ) : null}

      {said ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.small }}>{said}</Text> : null}
      <View style={{ flexDirection: "row", gap: space.md }}>
        <Button kind="plain" label={t.cancel} onPress={props.onCancel} style={{ flex: 1 }} />
        <Button label={props.mate ? t.save : t.mateAdd} disabled={off} onPress={save} style={{ flex: 1 }} />
      </View>
      {props.mate ? <Button kind="quiet" icon={<Trash2 size={15} color={c.danger} />} label={sure ? t.mateRemoveSure(props.mate.name) : t.mateRemove} disabled={busy} onPress={() => (sure ? void run({ verb: "mateRemove", mate: props.mate!.id }) : setSure(true))} /> : null}
    </ScrollView>
  );
}
