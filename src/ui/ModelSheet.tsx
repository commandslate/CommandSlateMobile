// The model picker, laid out as the desktop's panel: the open agent's
// reasoning levels in a column on the left, its searchable models beside it,
// a rail of agent tabs down the right edge with Favourites on top, and the
// agent's extra along the foot.
import { ChevronsUpDown, Hand, Network, Search, ShieldOff, Sparkles, Star, TriangleAlert, Zap } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { favouriteKey, toggleFavourite, useFavourites } from "../favourites";
import { TOUCH, radius, space, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { PhoneAgent } from "../wire";
import { words as t } from "../words";
import { AgentMark } from "./Marks";
import { Sheet } from "./Sheet";

export type Tuning = { agents: PhoneAgent[]; agent?: string; model?: string; effort?: string; boost?: boolean; pickAgent: boolean; /** No extra is offered: a teammate's chat takes none. */ noBoost?: boolean; /** Whether the project's agents ask before tools; shown as the foot's switch. */ access?: "full" | "ask" };
export type TunePick = { agent?: string | null; model?: string; effort?: string; boost?: boolean; access?: "full" | "ask" };

const FAVOURITES = "favourites";
const AUTO = "auto";
const RAIL = 52;
const REASONING = 112;

type Model = NonNullable<PhoneAgent["models"]>[number];
type Row = { agent: PhoneAgent; model: Model };

/** Levels that spend noticeably more of the operator's limits. */
const heavy = (effort: string): boolean => effort === "max" || effort === "ultra";
const effortName = (effort: string): string => t.efforts[effort] ?? effort[0]!.toUpperCase() + effort.slice(1);

function Eyebrow(props: { words: string }) {
  const { c } = useTheme();
  return (
    <Text numberOfLines={1} style={{ paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md, color: c.text3, fontSize: 11, fontWeight: "700", letterSpacing: 1.6 }}>
      {props.words.toUpperCase()}
    </Text>
  );
}

/** The pick wears an accent bar rather than a trailing check. */
function Bar(props: { on: boolean; short?: boolean }) {
  const { c } = useTheme();
  return <View style={{ width: 3, height: props.short ? 18 : 26, borderRadius: 2, backgroundColor: props.on ? c.accent : "transparent" }} />;
}

/** What [tuning] comes to in a few words, "Opus 5.6 · medium"; undefined when the pick is the computer's. */
export function tuningWords(tuning: Tuning): string | undefined {
  const running = tuning.agents.find((one) => one.id === tuning.agent);
  if (!running) return undefined;
  const model = tuning.model ?? running.model;
  const effort = tuning.effort ?? running.effort;
  const name = running.models?.find((one) => one.id === model)?.name ?? model ?? running.name;
  const plain = effort ? t.modelAnd(name, effort) : name;
  return running.boost && tuning.boost ? t.modelAndBoost(plain, t.boosts[running.boost]?.name ?? running.boost) : plain;
}

export function ModelSheet(props: { tuning: Tuning; onPick: (pick: TunePick) => void; onClose: () => void }) {
  const { c } = useTheme();
  const { tuning } = props;
  const favourites = useFavourites();
  const running = tuning.agents.find((one) => one.id === tuning.agent);
  const [tab, setTab] = useState<string>(running?.id ?? (tuning.pickAgent ? AUTO : (tuning.agents[0]?.id ?? FAVOURITES)));
  const [query, setQuery] = useState("");
  const [showMore, setShowMore] = useState(false);
  // Full access is asked twice: the first tap says what it means.
  const [sure, setSure] = useState(false);

  const asked = query.trim().toLowerCase();
  const onFavourites = tab === FAVOURITES;
  const onAuto = tab === AUTO;
  const shown = tuning.agents.find((one) => one.id === tab) ?? running;
  const model = tuning.model ?? running?.model;
  const effort = tuning.effort ?? running?.effort;

  // A pick the list no longer has still shows, so it is never run unseen.
  const modelsOf = (agent: PhoneAgent): Model[] => {
    const listed = agent.models ?? [];
    const unlisted = agent.id === running?.id && model !== undefined && !listed.some((one) => one.id === model);
    return unlisted ? [{ id: model, name: model }, ...listed] : listed;
  };
  const rowsOf = (agent: PhoneAgent): Row[] => modelsOf(agent).map((one) => ({ agent, model: one }));
  const starred = (row: Row) => favourites.has(favouriteKey(row.agent.id, row.model.id));
  const matches = (row: Row) => [row.model.id, row.model.name, row.model.description ?? "", row.agent.name].some((text) => text.toLowerCase().includes(asked));
  const listed = onFavourites ? tuning.agents.flatMap(rowsOf).filter(starred) : shown && !onAuto ? rowsOf(shown) : [];
  const rows = listed.filter((row) => onFavourites || !row.model.more || showMore || asked !== "").filter((row) => asked === "" || matches(row));
  const folded = onFavourites || showMore || asked !== "" ? 0 : listed.filter((row) => row.model.more).length;
  const canFold = !onFavourites && asked === "" && showMore && listed.some((row) => row.model.more);
  const isPicked = (row: Row) => row.agent.id === running?.id && row.model.id === model;

  const pickModel = (row: Row) => {
    tap();
    if (row.agent.id === running?.id) return props.onPick({ model: row.model.id });
    // Another agent is the whole pick at once, and the panel is done.
    props.onPick({ agent: row.agent.id, model: row.model.id });
    props.onClose();
  };
  // The reasoning column is the open tab's agent's: a level picked under
  // another agent moves the pick to that agent, at that level.
  const reasoner = onFavourites || onAuto ? running : shown;
  const reasoning = reasoner && reasoner.id === running?.id ? effort : undefined;
  const pickEffort = (level: string) => {
    if (!reasoner) return;
    tap();
    if (reasoner.id === running?.id) return props.onPick({ effort: level });
    props.onPick({ agent: reasoner.id, ...(reasoner.model ? { model: reasoner.model } : {}), effort: level });
    props.onClose();
  };
  const selectTab = (next: string) => (tap(), setTab(next), setShowMore(false));

  const boost = tuning.noBoost ? undefined : running?.boost;
  const extra = boost ? (t.boosts[boost] ?? { name: boost, on: "", off: "" }) : null;
  const levels = reasoner?.efforts ?? [];
  const tabStyle = (on: boolean) => ({ width: 40, height: 40, borderRadius: radius.md, alignItems: "center" as const, justifyContent: "center" as const, borderWidth: 1, borderColor: on ? c.borderStrong : "transparent", backgroundColor: on ? c.raised : "transparent" });

  return (
    <Sheet onClose={props.onClose} flush>
      {/* One height on every tab, so the sheet does not jump as tabs change. */}
      <View style={{ flexDirection: "row", height: 312, borderTopWidth: 1, borderTopColor: c.border }}>
        {levels.length > 0 ? (
          <View style={{ width: REASONING, borderRightWidth: 1, borderRightColor: c.border }}>
            <Eyebrow words={t.tuneEffort} />
            <View accessibilityRole="radiogroup" accessibilityLabel={t.tuneEffort} style={{ paddingHorizontal: space.sm, paddingBottom: space.sm }}>
              {levels.map((level) => {
                const picked = level === reasoning;
                const warn = heavy(level);
                return (
                  <Pressable key={level} accessibilityRole="radio" accessibilityState={{ checked: picked }} onPress={() => pickEffort(level)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 40, paddingHorizontal: space.sm, borderRadius: radius.sm, backgroundColor: pressed ? c.raised : "transparent" })}>
                    <Bar on={picked} short />
                    <Text numberOfLines={1} style={{ flex: 1, color: warn && picked ? c.warning : c.text, fontSize: type.small, fontWeight: picked ? "700" : "500" }}>
                      {effortName(level)}
                    </Text>
                    {warn ? <TriangleAlert size={13} color={c.warning} /> : null}
                  </Pressable>
                );
              })}
            </View>
            {reasoning !== undefined && heavy(reasoning) ? <Text style={{ paddingHorizontal: space.lg, paddingBottom: space.md, color: c.warning, fontSize: 11, lineHeight: 15 }}>{t.usesMoreLimits}</Text> : null}
          </View>
        ) : null}

        <View style={{ flex: 1, minWidth: 0 }}>
          <Eyebrow words={onFavourites ? t.modelFavourites : onAuto ? t.agentDefault : (shown?.name ?? t.tuneModel)} />
          {onAuto ? null : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, marginHorizontal: space.md, marginBottom: space.sm, height: 38, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.list }}>
              <Search size={14} color={c.text3} />
              <TextInput value={query} onChangeText={setQuery} placeholder={t.modelSearch} placeholderTextColor={c.textOff} autoCapitalize="none" autoCorrect={false} spellCheck={false} style={{ flex: 1, minWidth: 0, padding: 0, color: c.text, fontSize: type.small }} />
            </View>
          )}
          <ScrollView keyboardShouldPersistTaps="always" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
            {onAuto ? (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: !running }} onPress={() => (tap(), props.onPick({ agent: null }))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.sm, borderRadius: radius.sm, backgroundColor: pressed ? c.raised : "transparent" })}>
                <Bar on={!running} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontSize: type.small, fontWeight: running ? "500" : "700" }}>{t.agentDefault}</Text>
                  <Text style={{ color: c.text3, fontSize: 11 }}>{t.agentDefaultNote}</Text>
                </View>
              </Pressable>
            ) : null}
            {!onAuto && rows.length === 0 ? <Text style={{ padding: space.lg, color: c.text3, fontSize: type.tiny, lineHeight: 17 }}>{asked !== "" ? t.modelNoMatches : onFavourites ? t.modelNoFavourites : t.modelNoMatches}</Text> : null}
            {rows.map((row) => {
              const picked = isPicked(row);
              const star = starred(row);
              return (
                <Pressable key={favouriteKey(row.agent.id, row.model.id)} accessibilityRole="button" accessibilityState={{ selected: picked }} onPress={() => pickModel(row)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingLeft: space.sm, borderRadius: radius.sm, backgroundColor: pressed ? c.raised : "transparent" })}>
                  <Bar on={picked} />
                  {onFavourites ? <AgentMark id={row.agent.id} size={15} /> : null}
                  <View style={{ flex: 1, minWidth: 0, paddingVertical: space.sm }}>
                    <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small, fontWeight: picked ? "700" : "500" }}>
                      {row.model.name}
                    </Text>
                    {row.model.description ? (
                      <Text numberOfLines={1} style={{ color: c.text3, fontSize: 11 }}>
                        {row.model.description}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={star ? t.modelUnstar : t.modelStar} hitSlop={4} onPress={() => (tap(), toggleFavourite(row.agent.id, row.model.id))} style={{ width: 36, height: TOUCH, alignItems: "center", justifyContent: "center" }}>
                    <Star size={15} color={star ? c.accent : c.textOff} fill={star ? c.accent : "none"} />
                  </Pressable>
                </Pressable>
              );
            })}
            {folded > 0 || canFold ? (
              <Pressable accessibilityRole="button" onPress={() => (tap(), setShowMore(!showMore))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 38, paddingHorizontal: space.md, borderRadius: radius.sm, backgroundColor: pressed ? c.raised : "transparent" })}>
                <Text style={{ color: c.text3, fontSize: type.tiny }}>{canFold ? t.modelShowLess : t.modelShowMore(folded)}</Text>
                <ChevronsUpDown size={14} color={c.text3} />
              </Pressable>
            ) : null}
          </ScrollView>
        </View>

        <ScrollView accessibilityRole="tablist" style={{ flexGrow: 0, width: RAIL, borderLeftWidth: 1, borderLeftColor: c.border, backgroundColor: c.list }} contentContainerStyle={{ alignItems: "center", gap: space.sm, paddingVertical: space.md }}>
          <Pressable accessibilityRole="tab" accessibilityLabel={t.modelFavourites} accessibilityState={{ selected: onFavourites }} onPress={() => selectTab(FAVOURITES)} style={tabStyle(onFavourites)}>
            <Star size={17} color={onFavourites ? c.accent : c.text2} fill={onFavourites ? c.accent : "none"} />
          </Pressable>
          {tuning.pickAgent ? (
            <Pressable accessibilityRole="tab" accessibilityLabel={t.agentDefault} accessibilityState={{ selected: onAuto }} onPress={() => selectTab(AUTO)} style={tabStyle(onAuto)}>
              <Sparkles size={17} color={onAuto ? c.text : c.text2} />
            </Pressable>
          ) : null}
          {tuning.agents.map((one) => (
            <Pressable key={one.id} accessibilityRole="tab" accessibilityLabel={t.modelsOf(one.name)} accessibilityState={{ selected: tab === one.id }} onPress={() => selectTab(one.id)} style={tabStyle(tab === one.id)}>
              <AgentMark id={one.id} size={18} />
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {extra || tuning.access ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.list }}>
          <Text numberOfLines={2} style={{ flex: 1, color: sure ? c.warning : c.text3, fontSize: 11, lineHeight: 15 }}>
            {sure ? t.toolsSure : extra ? (tuning.boost ? extra.on : extra.off) : ""}
          </Text>
          {tuning.access ? (
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: tuning.access === "full" }}
              onPress={() => {
                tap();
                if (tuning.access === "full") return props.onPick({ access: "ask" });
                if (!sure) return setSure(true);
                setSure(false);
                props.onPick({ access: "full" });
              }}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 32, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: tuning.access === "full" || sure ? c.warning : c.borderStrong, backgroundColor: tuning.access === "full" ? c.warningSubtle : pressed ? c.raised : "transparent" })}
            >
              {tuning.access === "full" ? <ShieldOff size={13} color={c.warning} /> : <Hand size={13} color={c.text2} />}
              <Text style={{ color: tuning.access === "full" ? c.text : c.text2, fontSize: type.tiny, fontWeight: "600" }}>{tuning.access === "full" ? t.toolsFull : t.toolsAsk}</Text>
            </Pressable>
          ) : null}
          {extra ? (
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: tuning.boost === true }} onPress={() => (tap(), props.onPick({ boost: !tuning.boost }))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 32, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: tuning.boost ? c.accent : c.borderStrong, backgroundColor: tuning.boost ? c.accentSubtle : pressed ? c.raised : "transparent" })}>
            {boost === "ultracode" ? <Network size={13} color={tuning.boost ? c.accent : c.text2} /> : <Zap size={13} color={tuning.boost ? c.accent : c.text2} />}
            <Text style={{ color: tuning.boost ? c.text : c.text2, fontSize: type.tiny, fontWeight: "600" }}>{extra.name}</Text>
          </Pressable>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}
