// A teammate's Home: what waits on you, what runs, what is planned and what
// is done, then its memory. Automations are paused, resumed and run from
// here; writing one stays on the computer.
import { Pause, Pencil, Play, Plus, Zap } from "lucide-react-native";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { NotDone } from "../client";
import { useSession } from "../session";
import { radius, space, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Act, Mate, MateChat, MateHomeData, When } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";
import { AutomationForm } from "./AutomationForm";

const MINUTE = 60_000;
const ago = (ms: number, now: number) => t.homeAgo(Math.max(0, Math.round((now - ms) / MINUTE)));
const until = (ms: number, now: number) => t.homeIn(Math.max(0, Math.round((ms - now) / MINUTE)));

/** When an automation runs, in words. */
function whenWords(when: When): string {
  if (when.on === "file.changed" && when.path) return t.homeFileChanged(when.path);
  if (when.on === "bot.trigger" && when.source) return t.homeModAsks(when.source);
  if (when.on) return t.homeEvents[when.on] ?? when.on;
  if (when.cron) return t.homeCron(when.cron);
  const at = when.at || (when.every === "hourly" ? ":00" : "09:00");
  if (when.every === "hourly") return t.homeHourly(at.split(":").pop() ?? "00");
  if (when.every === "daily") return t.homeDaily(at);
  if (when.every === "weekdays") return t.homeWeekdays(at);
  if (when.every === "weekly") return t.homeWeekly(t.homeDays[(when.day ?? "mon").toLowerCase().slice(0, 3)] ?? when.day ?? "", at);
  return when.every ?? "";
}

function Lane(props: { title: string; count: number; empty: string; /** Draws its children with none counted, under the empty line. */ always?: boolean; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <Text style={{ color: c.text3, fontSize: 11, fontWeight: "700", letterSpacing: 1.4 }}>
        {props.title.toUpperCase()}
        {props.count > 0 ? `  ${props.count}` : ""}
      </Text>
      {props.count === 0 ? <Text style={{ color: c.textOff, fontSize: type.small }}>{props.empty}</Text> : null}
      {props.count > 0 || props.always ? props.children : null}
    </View>
  );
}

function Item(props: { title: string; detail?: string; when?: string; tone?: "warn" | "bad" | "work"; tag?: string; onPress?: () => void; children?: ReactNode }) {
  const { c } = useTheme();
  const dot = props.tone === "warn" ? c.warning : props.tone === "bad" ? c.danger : props.tone === "work" ? c.accent : c.textOff;
  return (
    <Pressable accessibilityRole={props.onPress ? "button" : undefined} disabled={!props.onPress} onPress={() => (tap(), props.onPress?.())} style={({ pressed }) => ({ backgroundColor: pressed ? c.raised : c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, padding: space.lg, gap: space.sm })}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dot }} />
        <Text numberOfLines={2} style={{ flex: 1, color: c.text, fontSize: type.base, fontWeight: "600" }}>
          {props.title}
        </Text>
        {props.when ? <Text style={{ color: c.text3, fontSize: type.tiny }}>{props.when}</Text> : null}
      </View>
      {props.detail ? (
        <Text numberOfLines={3} style={{ color: c.text2, fontSize: type.small, lineHeight: 19 }}>
          {props.detail}
        </Text>
      ) : null}
      {props.tag ? <Text style={{ color: c.warning, fontSize: type.tiny, fontWeight: "600" }}>{props.tag}</Text> : null}
      {props.children}
    </Pressable>
  );
}

function Chip(props: { label: string; icon: ReactNode; onPress: () => void; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={props.disabled} onPress={() => (tap(), props.onPress())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 32, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: pressed ? c.raised : "transparent", opacity: props.disabled ? 0.5 : 1 })}>
      {props.icon}
      <Text style={{ color: c.text2, fontSize: type.tiny, fontWeight: "600" }}>{props.label}</Text>
    </Pressable>
  );
}

export function MateHome(props: { mate: Mate; chat: MateChat | null; onChat: () => void; onThread?: (thread: string) => void }) {
  const { c } = useTheme();
  const { ask, threads } = useSession();
  const [home, setHome] = useState<MateHomeData | null>(null);
  const [memory, setMemory] = useState<{ text: string; canUndo: boolean } | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The automation whose form is open: its id, or "new".
  const [editing, setEditing] = useState<string | null>(null);
  const mate = props.mate.id;

  const put = useCallback(
    (asked: Act) => {
      setBusy(true);
      setSaid(null);
      return ask(asked).then(
        (done) => (done.home && setHome(done.home), done.memory && setMemory(done.memory), setBusy(false), true),
        (error) => (setBusy(false), setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown), false),
      );
    },
    [ask],
  );
  useEffect(() => {
    setHome(null);
    setMemory(null);
    void put({ verb: "mateHome", mate });
    void put({ verb: "mateMemory", mate });
    const timer = setInterval(() => void ask({ verb: "mateHome", mate }).then((done) => done.home && setHome(done.home), () => undefined), 10_000);
    return () => clearInterval(timer);
  }, [ask, put, mate]);

  if (!home) return said ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl }}>{said}</Text> : <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} />;
  const now = Date.now();
  const listed = (id: string) => (threads ?? []).find((one) => one.id === id);
  const open = (id: string) => (props.onThread && listed(id) ? () => props.onThread!(id) : undefined);
  const blocked = home.threads.filter((one) => one.status === "blocked");
  const going = home.threads.filter((one) => one.status === "other" && listed(one.thread)?.working !== false);
  const idle = home.threads.filter((one) => one.status === "finished" || (one.status === "other" && listed(one.thread)?.working === false));
  const running = home.runs.filter((one) => one.status === "running");
  const ended = home.runs.filter((one) => one.status !== "running").sort((a, b) => (b.endedMs ?? b.startedMs) - (a.endedMs ?? a.startedMs));
  const approvals = props.chat?.approvals ?? [];
  const proposal = props.chat?.proposal && !props.chat.proposal.busy ? props.chat.proposal : undefined;
  const asks = !proposal && props.mate.state === "needsYou" && props.mate.caption ? props.mate.caption : undefined;
  const needs = approvals.length + (proposal ? 1 : 0) + (asks ? 1 : 0) + home.refused.length + blocked.length;
  const planned = [...home.automations].sort((a, b) => Number(a.paused) - Number(b.paused) || (a.nextMs ?? Infinity) - (b.nextMs ?? Infinity));

  return (
    <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.xxl, paddingBottom: space.xxl * 2 }} keyboardShouldPersistTaps="handled">
      {said ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.small }}>{said}</Text> : null}
      <Lane title={t.homeNeedsYou} count={needs} empty={t.homeNothingWaits}>
        {approvals.map((one) => <Item key={one.requestId} tone="warn" title={t.homeApproval(one.tool)} detail={one.reason} onPress={props.onChat} />)}
        {proposal ? <Item tone="warn" title={proposal.title} detail={[proposal.repo, proposal.branch].filter(Boolean).join("  ·  ") || undefined} onPress={props.onChat} /> : null}
        {asks ? <Item tone="warn" title={asks} onPress={props.onChat} /> : null}
        {home.refused.map((one) => (
          <Item key={one.id} tone="warn" title={t.homeRefused(one.source)} detail={one.text} when={ago(one.atMs, now)}>
            <View style={{ flexDirection: "row", gap: space.md }}>
              <Button label={t.homeAllow} disabled={busy} onPress={() => void put({ verb: "mateRefused", mate, refused: one.id, allow: true })} />
              <Button kind="plain" label={t.homeDismiss} disabled={busy} onPress={() => void put({ verb: "mateRefused", mate, refused: one.id })} />
            </View>
            <Text style={{ color: c.text3, fontSize: type.tiny }}>{t.homeAllowNote}</Text>
          </Item>
        ))}
        {blocked.map((one) => <Item key={one.thread} tone="warn" title={one.title} detail={one.note || t.homeBlocked} onPress={open(one.thread)} />)}
      </Lane>
      <Lane title={t.homeInProgress} count={going.length + running.length} empty={t.homeNothingRuns}>
        {going.map((one) => <Item key={one.thread} tone="work" title={one.title} detail={t.homeThreadWorking} onPress={open(one.thread)} />)}
        {running.map((one) => <Item key={one.id} tone="work" title={one.name} detail={t.homeRunningSince(ago(one.startedMs, now))} onPress={props.onChat} />)}
      </Lane>
      <Lane title={t.homePlanned} count={planned.length} always empty={t.homeNothingPlanned}>
        {planned.map((one) => editing === one.id ? (
          <AutomationForm key={one.id} automation={one} busy={busy} onCancel={() => setEditing(null)} onSave={(asked) => void put({ verb: "mateAutoSave", mate, ...asked }).then((ok) => ok && setEditing(null))} onRemove={() => void put({ verb: "mateAutoRemove", mate, automation: one.id }).then((ok) => ok && setEditing(null))} />
        ) : (
          <Item key={one.id} title={one.name} detail={whenWords(one.when)} when={one.paused ? undefined : one.nextMs !== undefined ? until(one.nextMs, now) : one.when.on ? t.homeOnEvent : undefined} tag={one.paused ? t.homePaused : undefined}>
            <View style={{ flexDirection: "row", gap: space.md }}>
              <Chip disabled={busy} label={one.paused ? t.homeResume : t.homePause} icon={one.paused ? <Play size={13} color={c.text2} /> : <Pause size={13} color={c.text2} />} onPress={() => void put({ verb: "mateAuto", mate, automation: one.id, paused: !one.paused })} />
              <Chip disabled={busy} label={t.homeRunNow} icon={<Zap size={13} color={c.text2} />} onPress={() => void put({ verb: "mateAuto", mate, automation: one.id, run: true })} />
              <Chip disabled={busy} label={t.autoEdit} icon={<Pencil size={13} color={c.text2} />} onPress={() => setEditing(one.id)} />
            </View>
          </Item>
        ))}
        {editing === "new" ? (
          <AutomationForm busy={busy} onCancel={() => setEditing(null)} onSave={(asked) => void put({ verb: "mateAutoSave", mate, ...asked }).then((ok) => ok && setEditing(null))} />
        ) : (
          <View style={{ flexDirection: "row" }}>
            <Chip label={t.autoAdd} icon={<Plus size={13} color={c.text2} />} onPress={() => setEditing("new")} />
          </View>
        )}
      </Lane>
      <Lane title={t.homeClosed} count={idle.length + ended.length} empty={t.homeNothingClosed}>
        {ended.slice(0, 12).map((one) => <Item key={one.id} tone={one.status === "failed" ? "bad" : undefined} title={one.name} detail={one.status === "failed" ? t.homeFailed(one.result ?? "") : one.result || t.homeNoResult} when={ago(one.endedMs ?? one.startedMs, now)} tag={one.late ? t.homeLate : undefined} />)}
        {idle.slice(0, 12).map((one) => <Item key={one.thread} title={one.title} detail={one.status === "finished" ? undefined : t.homeThreadIdle} onPress={open(one.thread)} />)}
      </Lane>
      <View style={{ gap: space.md }}>
        <Text style={{ color: c.text3, fontSize: 11, fontWeight: "700", letterSpacing: 1.4 }}>{t.homeMemory.toUpperCase()}</Text>
        {!memory ? (
          <ActivityIndicator color={c.text3} style={{ alignSelf: "flex-start" }} />
        ) : draft !== null ? (
          <>
            <TextInput multiline value={draft} onChangeText={setDraft} accessibilityLabel={t.homeMemory} placeholder={t.homeMemoryEmpty} placeholderTextColor={c.textOff} style={{ minHeight: 160, maxHeight: 360, textAlignVertical: "top", color: c.text, fontSize: type.small, lineHeight: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.lg, padding: space.lg }} />
            <View style={{ flexDirection: "row", gap: space.md }}>
              <Button label={t.save} disabled={busy} onPress={() => void put({ verb: "mateMemorySave", mate, text: draft }).then((ok) => ok && setDraft(null))} style={{ flex: 1 }} />
              <Button kind="plain" label={t.cancel} onPress={() => setDraft(null)} />
            </View>
          </>
        ) : (
          <>
            <Text style={{ color: memory.text.trim() ? c.text2 : c.textOff, fontSize: type.small, lineHeight: 20 }}>{memory.text.trim() || t.homeMemoryEmpty}</Text>
            <View style={{ flexDirection: "row", gap: space.md }}>
              <Button kind="plain" label={t.homeMemoryEdit} onPress={() => setDraft(memory.text)} />
              {memory.canUndo ? <Button kind="quiet" label={t.homeMemoryUndo} disabled={busy} onPress={() => void put({ verb: "mateMemorySave", mate, undo: true })} /> : null}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}
