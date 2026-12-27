// The archive, a search of what was said, and how much of each plan is used.
import { ArchiveRestore, Search } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Archived, Hit, Insights, Spend, Usage } from "../wire";
import { words as t } from "../words";
import { AgentMark } from "./Marks";
import { Sheet, SheetGroup } from "./Sheet";

function Quiet(props: { words: string }) {
  const { c } = useTheme();
  return <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22, padding: space.xl, textAlign: "center" }}>{props.words}</Text>;
}

/** Archived threads, each with a way back to the list. Nothing here deletes one. */
export function ArchiveSheet(props: { onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [all, setAll] = useState<Archived[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    ask({ verb: "archived" }).then((done) => setAll(done.archived ?? []), () => setFailed(true));
  }, [ask]);
  const restore = (thread: string) => {
    setBusy(thread);
    ask({ verb: "restore", thread }).then((done) => setAll(done.archived ?? []), () => setFailed(true)).finally(() => setBusy(null));
  };
  return (
    <Sheet tall onClose={props.onClose} title={t.archiveList}>
      {failed ? <Quiet words={t.archiveFailed} /> : !all ? <ActivityIndicator color={c.text3} style={{ padding: space.xxl }} /> : all.length === 0 ? <Quiet words={t.archiveEmpty} /> : (
        <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
          <SheetGroup>
            {all.map((one, index) => (
              <View key={one.id} style={{ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 12, paddingHorizontal: space.lg, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.border }}>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: "500" }}>{one.title || t.untitled}</Text>
                  <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>{[one.space || t.noProject, new Date(one.at).toLocaleDateString()].join("  ·  ")}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={t.archiveBack} disabled={busy !== null} onPress={() => (tap(), restore(one.id))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 34, paddingHorizontal: space.lg, borderRadius: radius.lg, backgroundColor: pressed ? c.border : c.raised, opacity: busy !== null && busy !== one.id ? 0.5 : 1 })}>
                  {busy === one.id ? <ActivityIndicator size="small" color={c.text3} /> : <ArchiveRestore size={15} color={c.text2} />}
                  <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.archiveBack}</Text>
                </Pressable>
              </View>
            ))}
          </SheetGroup>
        </ScrollView>
      )}
    </Sheet>
  );
}

/** What was said, in the threads this phone lists: the words found, in their line. */
export function SearchSheet(props: { first?: string; onOpen: (thread: string) => void; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [text, setText] = useState(props.first ?? "");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [more, setMore] = useState(false);
  const [looking, setLooking] = useState(false);
  const [failed, setFailed] = useState(false);
  const look = useCallback(
    (asked: string) => {
      const query = asked.trim();
      if (query.length < 2) return;
      setLooking(true);
      setFailed(false);
      ask({ verb: "search", text: query }).then((done) => (setHits(done.hits ?? []), setMore(done.more === true)), () => setFailed(true)).finally(() => setLooking(false));
    },
    [ask],
  );
  useEffect(() => {
    if (props.first) look(props.first);
  }, [props.first, look]);
  return (
    <Sheet tall onClose={props.onClose} title={t.searchSaid}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.lg, marginBottom: space.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.xl }}>
        <Search size={16} color={c.text3} />
        <TextInput autoFocus={!props.first} value={text} onChangeText={setText} onSubmitEditing={() => look(text)} placeholder={t.searchSaidHint} accessibilityLabel={t.searchSaid} placeholderTextColor={c.textOff} autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={{ flex: 1, color: c.text, fontSize: type.base, paddingVertical: 0 }} />
        {looking ? <ActivityIndicator size="small" color={c.text3} /> : null}
      </View>
      {failed ? <Quiet words={t.searchFailed} /> : !hits ? null : hits.length === 0 ? <Quiet words={more ? t.searchStill : t.noMatches} /> : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.md, paddingBottom: space.xxl }}>
          {hits.map((hit, index) => (
            <Pressable key={`${hit.thread}:${hit.at}:${index}`} accessibilityRole="button" onPress={() => (tap(), props.onOpen(hit.thread))} style={({ pressed }) => ({ gap: 4, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
              <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>{[hit.title || t.untitled, hit.space || t.noProject, hit.mine ? t.searchYou : t.searchAgent].join("  ·  ")}</Text>
              <Text numberOfLines={3} style={{ color: c.text2, fontSize: type.small, lineHeight: 19 }}>
                {hit.text.slice(0, hit.start)}
                <Text style={{ color: c.text, fontWeight: "700", backgroundColor: c.accentSubtle }}>{hit.text.slice(hit.start, hit.end)}</Text>
                {hit.text.slice(hit.end)}
              </Text>
            </Pressable>
          ))}
          {more ? <Quiet words={t.searchStill} /> : null}
        </ScrollView>
      )}
    </Sheet>
  );
}

/** Each agent's plan, as a bar: how much is used and when it resets. */
export function UsageLines() {
  const { c } = useTheme();
  const { ask } = useSession();
  const [usage, setUsage] = useState<Usage[] | null>(null);
  useEffect(() => {
    ask({ verb: "usage" }).then((done) => setUsage(done.usage ?? []), () => setUsage([]));
  }, [ask]);
  if (!usage) return <ActivityIndicator color={c.text3} style={{ padding: space.xl }} />;
  if (usage.length === 0) return <Quiet words={t.usageNone} />;
  return (
    <>
      {usage.map((one, index) => {
        const bars = one.windows.length > 0 ? one.windows : one.percent === undefined ? [] : [{ label: one.window ?? "", percent: one.percent, reset: one.reset }];
        return (
          <View key={`${one.agent}:${index}`} style={{ gap: space.md, padding: space.lg, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.border }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <AgentMark id={one.agent} size={18} />
              <Text style={{ flex: 1, color: c.text, fontSize: type.base }}>{one.name}</Text>
              {!one.known || bars.length === 0 ? <Text style={{ color: c.text3, fontSize: type.small }}>{t.usageUnknown}</Text> : null}
            </View>
            {one.known
              ? bars.map((bar, at) => (
                  <View key={at} style={{ gap: 4 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny }}>{[bar.label, bar.reset].filter(Boolean).join("  ·  ")}</Text>
                      <Text style={{ color: c.text2, fontSize: type.tiny, fontWeight: "600" }}>{t.usagePercent(Math.round(bar.percent))}</Text>
                    </View>
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: c.raised, overflow: "hidden" }}>
                      <View style={{ width: `${Math.max(0, Math.min(100, bar.percent))}%`, height: 6, borderRadius: 3, backgroundColor: bar.percent >= 90 ? c.danger : bar.percent >= 70 ? c.warning : c.accent }} />
                    </View>
                  </View>
                ))
              : null}
          </View>
        );
      })}
    </>
  );
}

const money = (cost: number | null) => (cost === null ? t.spendNoCost : `$${cost.toFixed(2)}`);
const count = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${Math.round(n / 1_000)}k` : String(n));

/** What the threads have cost: in all, a bar a day, then by model and by thread. */
export function InsightsSheet(props: { onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [all, setAll] = useState<Insights | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    ask({ verb: "insights" }).then((done) => (done.insights ? setAll(done.insights) : setFailed(true)), () => setFailed(true));
  }, [ask]);
  const top = Math.max(1, ...(all?.days ?? []).map((day) => day.tokens));
  const line = (key: string, name: string, spend: Spend, note?: string) => (
    <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 4, paddingHorizontal: space.lg, borderTopWidth: 1, borderTopColor: c.border }}>
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small, fontWeight: "500" }}>{name}</Text>
        <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>{[note, t.spendTurns(spend.turns), t.spendTokens(count(spend.tokens))].filter(Boolean).join("  ·  ")}</Text>
      </View>
      <Text style={{ color: c.text2, fontSize: type.small, fontWeight: "600" }}>{money(spend.cost)}</Text>
    </View>
  );
  const head = (words: string) => <Text style={{ color: c.textOff, fontSize: type.tiny, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase", paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md }}>{words}</Text>;
  return (
    <Sheet tall onClose={props.onClose} title={t.spend}>
      {failed ? <Quiet words={t.spendFailed} /> : !all ? <ActivityIndicator color={c.text3} style={{ padding: space.xxl }} /> : all.total.turns === 0 ? <Quiet words={t.spendNone} /> : (
        <ScrollView contentContainerStyle={{ gap: space.xl, paddingBottom: space.xxl }}>
          <View style={{ flexDirection: "row", gap: space.md }}>
            {[[money(all.total.cost), t.spendCost], [count(all.total.tokens), t.spendTokensHead], [String(all.total.turns), t.spendTurnsHead]].map(([value, label]) => (
              <View key={label} style={{ flex: 1, gap: 2, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.text, fontSize: type.headline, fontWeight: "600" }}>{value}</Text>
                <Text style={{ color: c.text3, fontSize: type.tiny }}>{label}</Text>
              </View>
            ))}
          </View>
          {all.days.length > 1 ? (
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 4, height: 72, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
              {all.days.map((day) => <View key={day.day} accessibilityLabel={`${day.day}: ${t.spendTokens(count(day.tokens))}`} style={{ flex: 1, height: `${Math.max(4, Math.round((day.tokens / top) * 100))}%`, borderRadius: 3, backgroundColor: c.accent }} />)}
            </View>
          ) : null}
          {all.models.length > 0 ? <SheetGroup>{head(t.spendByModel)}{all.models.map((one) => line(one.model, one.model, one))}</SheetGroup> : null}
          {all.threads.length > 0 ? <SheetGroup>{head(t.spendByThread)}{all.threads.map((one, index) => line(`${index}`, one.title || t.untitled, one, one.space || undefined))}</SheetGroup> : null}
        </ScrollView>
      )}
    </Sheet>
  );
}
