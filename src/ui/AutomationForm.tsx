// An automation's form on the phone: its name, what to tell the teammate, and
// when it runs. One that waits on a file, a mod or a webhook keeps that; those
// are set on the computer.
import { useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { mono, radius, space, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { MateHomeData, WhenSet } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";

type Auto = MateHomeData["automations"][number];
type Kind = "hourly" | "daily" | "weekdays" | "weekly" | "cron" | "event" | "kept";
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const EVENTS = ["thread.finished", "thread.blocked", "check.failed"] as const;

function kindOf(a?: Auto): Kind {
  if (!a) return "weekdays";
  const w = a.when;
  if (w.on) return (EVENTS as readonly string[]).includes(w.on) ? "event" : "kept";
  if (w.cron) return "cron";
  return w.every === "hourly" || w.every === "daily" || w.every === "weekly" ? w.every : "weekdays";
}

export function AutomationForm(props: { automation?: Auto; busy: boolean; onSave: (asked: { automation?: string; name: string; prompt: string; when?: WhenSet }) => void; onRemove?: () => void; onCancel: () => void }) {
  const { c } = useTheme();
  const a = props.automation;
  const [name, setName] = useState(a?.name ?? "");
  const [prompt, setPrompt] = useState(a?.prompt ?? "");
  const [kind, setKind] = useState<Kind>(() => kindOf(a));
  const [at, setAt] = useState(a?.when.at && !a.when.at.startsWith(":") ? a.when.at.padStart(5, "0") : "09:00");
  const [minute, setMinute] = useState(a?.when.every === "hourly" && a.when.at ? a.when.at.replace(":", "").padStart(2, "0") : "00");
  const [day, setDay] = useState(a?.when.day?.slice(0, 3).toLowerCase() ?? "mon");
  const [cron, setCron] = useState(a?.when.cron ?? "");
  const [on, setOn] = useState<(typeof EVENTS)[number]>((EVENTS as readonly string[]).includes(a?.when.on ?? "") ? (a!.when.on as (typeof EVENTS)[number]) : "thread.finished");
  const [sure, setSure] = useState(false);

  const timed = /^([01]\d|2[0-3]):[0-5]\d$/.test(at);
  const when: WhenSet | undefined | null =
    kind === "kept" ? undefined
    : kind === "event" ? { on }
    : kind === "cron" ? (cron.trim().split(/\s+/).length === 5 ? { cron: cron.trim() } : null)
    : kind === "hourly" ? (/^[0-5]\d$/.test(minute) ? { every: "hourly", at: `:${minute}` } : null)
    : !timed ? null
    : kind === "weekly" ? { every: "weekly", day, at }
    : { every: kind, at };
  const off = props.busy || !name.trim() || !prompt.trim() || when === null;
  const box = { color: c.text, fontSize: type.base, backgroundColor: c.bg, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md } as const;
  const chip = (label: string, picked: boolean, onPress: () => void): ReactNode => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: picked }} onPress={() => (tap(), onPress())} style={{ height: 32, justifyContent: "center", paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: picked ? c.accent : c.borderStrong, backgroundColor: picked ? c.raised : "transparent" }}>
      <Text style={{ color: picked ? c.text : c.text2, fontSize: type.tiny, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
  const kinds: Kind[] = ["hourly", "daily", "weekdays", "weekly", "cron", "event", ...(kindOf(a) === "kept" ? (["kept"] as const) : [])];

  return (
    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.lg, padding: space.lg, gap: space.md }}>
      <TextInput value={name} onChangeText={setName} maxLength={120} accessibilityLabel={t.autoName} placeholder={t.autoName} placeholderTextColor={c.textOff} style={box} />
      <TextInput multiline value={prompt} onChangeText={setPrompt} accessibilityLabel={t.autoPrompt} placeholder={t.autoPrompt} placeholderTextColor={c.textOff} style={{ ...box, minHeight: 96, maxHeight: 220, textAlignVertical: "top", lineHeight: 21 }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{kinds.map((one) => chip(t.autoKinds[one], kind === one, () => setKind(one)))}</View>
      {kind === "weekly" ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{DAYS.map((one) => chip(t.autoDays[one], day === one, () => setDay(one)))}</View> : null}
      {kind === "daily" || kind === "weekdays" || kind === "weekly" ? <TextInput value={at} onChangeText={setAt} maxLength={5} keyboardType="numbers-and-punctuation" accessibilityLabel={t.autoAt} placeholder="09:00" placeholderTextColor={c.textOff} style={{ ...box, fontFamily: mono, borderColor: timed ? c.borderStrong : c.danger }} /> : null}
      {kind === "hourly" ? <TextInput value={minute} onChangeText={setMinute} maxLength={2} keyboardType="number-pad" accessibilityLabel={t.autoMinute} placeholder="00" placeholderTextColor={c.textOff} style={{ ...box, fontFamily: mono }} /> : null}
      {kind === "cron" ? <TextInput value={cron} onChangeText={setCron} maxLength={100} autoCapitalize="none" autoCorrect={false} accessibilityLabel={t.autoCron} placeholder="30 8 * * 1-5" placeholderTextColor={c.textOff} style={{ ...box, fontFamily: mono }} /> : null}
      {kind === "event" ? <View style={{ gap: space.sm }}>{EVENTS.map((one) => chip(t.homeEvents[one] ?? one, on === one, () => setOn(one)))}</View> : null}
      <Text style={{ color: c.text3, fontSize: type.tiny, lineHeight: 17 }}>{kind === "kept" ? t.autoKeptNote : kind === "hourly" ? t.autoMinuteNote : kind === "cron" ? t.autoCronNote : kind === "event" ? "" : t.autoAtNote}</Text>
      <View style={{ flexDirection: "row", gap: space.md }}>
        <Button label={t.save} disabled={off} onPress={() => props.onSave({ ...(a ? { automation: a.id } : {}), name: name.trim(), prompt: prompt.trim(), ...(when ? { when } : {}) })} style={{ flex: 1 }} />
        <Button kind="plain" label={t.cancel} onPress={props.onCancel} />
        {props.onRemove ? <Button kind="quiet" label={sure ? t.autoDeleteSure : t.autoDelete} disabled={props.busy} onPress={() => (sure ? props.onRemove?.() : setSure(true))} /> : null}
      </View>
    </View>
  );
}
