// The strip over the reply box while anything runs in a thread: the turn
// under way and how long it has taken, and the agents, workflows and
// commands beside it or left behind it. It stays in view wherever the chat
// is scrolled to, and opens to a line for each.
import { Bot, ChevronDown, ChevronRight, ChevronUp, Eye, SquareTerminal, Workflow } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";

import { doingNow, goingOn, goingWords, watchWords } from "../going";
import { space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Chat, Shown } from "../wire";
import { words as t } from "../words";
import { count, span } from "./ChatParts";
import { Mark } from "./parts";
import { AgentWork } from "./Timeline";

const ICONS = { agent: Bot, workflow: Workflow, command: SquareTerminal, monitor: Eye } as const;

/** [chat] is `settled`. [asks]: it waits on the operator, so its turn stands still. [since]: when its turn began. [finding]: its agent has yet to put a repo on it. */
export function LiveStrip(props: { chat: Chat; asks: boolean; finding: boolean; since?: number; fetchShown: (message: string) => Promise<Shown | null> }) {
  const { c } = useTheme();
  const { height } = useWindowDimensions();
  const { chat } = props;
  const going = goingOn(chat);
  const turn = (chat.working || !!chat.waking) && !props.asks;
  const live = turn || going.length > 0 || chat.watching !== undefined;
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!live) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [live]);
  const agent = picked === null ? undefined : chat.subAgents?.find((one) => one.id === picked);
  // An agent opened from here stays open when it ends, with the strip gone from under it.
  const sheet = agent ? <AgentWork agent={agent} subAgents={chat.subAgents} workflowRuns={chat.workflowRuns} fetchShown={props.fetchShown} onClose={() => setPicked(null)} /> : null;
  if (!live) return sheet;

  const agents = going.filter((one) => one.kind === "agent").length;
  const beside = going.length > 0 ? goingWords(going.length, agents, going[0]!.name) : chat.watching ? watchWords(chat.watching) : undefined;
  const starts = going.flatMap((one) => (one.since === undefined ? [] : [one.since]));
  const since = turn ? props.since : starts.length > 0 ? Math.min(...starts) : chat.watching?.since;
  const time = since !== undefined && now > since ? span(now - since) : undefined;
  const head = turn ? (chat.working ? (props.finding ? t.findingRepo : t.workingNow) : t.waking) : beside!;
  // The turn's own step, then how much it has written; what runs beside it has a line of its own.
  const under = turn ? (doingNow(chat.messages, chat.working) ?? (chat.turnOutputTokens ? t.tokens(count(chat.turnOutputTokens)) : undefined)) : (going.length === 1 ? going[0]!.doing : agents > 0 ? t.goingAfter : undefined);
  const Arrow = open ? ChevronDown : ChevronUp;
  return (
    <View style={{ flexShrink: 1, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.accentSubtle }}>
      {sheet}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[head, turn ? beside : undefined, time].filter(Boolean).join(", ")}
        accessibilityState={going.length > 0 ? { expanded: open } : undefined}
        disabled={going.length === 0}
        onPress={() => (tap(), setOpen((was) => !was))}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH, paddingHorizontal: space.xl, paddingVertical: space.sm + 2, opacity: pressed ? 0.6 : 1 })}
      >
        <Mark state="working" />
        <View style={{ flex: 1, gap: 1 }}>
          <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small + 1, fontWeight: "600" }}>
            {head}
            {turn && beside ? <Text style={{ color: c.text2, fontWeight: "400" }}>{` · ${beside}`}</Text> : null}
          </Text>
          {under ? (
            <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>
              {under}
            </Text>
          ) : null}
        </View>
        {time ? <Text style={{ color: c.text2, fontSize: type.small, fontVariant: ["tabular-nums"] }}>{time}</Text> : null}
        {going.length > 0 ? <Arrow size={16} color={c.text3} /> : null}
      </Pressable>
      {open && going.length > 0 ? (
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1, flexGrow: 0, maxHeight: Math.round(height * 0.32), borderTopWidth: 1, borderTopColor: c.border }}>
          {going.map((one, at) => {
            const Icon = ICONS[one.kind];
            return (
              <Pressable key={`${one.kind}:${one.id}`} accessibilityRole={one.agent ? "button" : undefined} disabled={!one.agent} onPress={() => (tap(), setPicked(one.id))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 4, paddingHorizontal: space.xl, paddingVertical: space.sm + 2, borderTopWidth: at === 0 ? 0 : 1, borderTopColor: c.border, opacity: pressed ? 0.6 : 1 })}>
                <Icon size={16} color={c.text2} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>
                    {one.name}
                  </Text>
                  <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>
                    {one.doing || t.goingKind[one.kind]}
                  </Text>
                </View>
                {one.since !== undefined ? <Text style={{ color: c.text3, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{span(Math.max(0, now - one.since))}</Text> : null}
                {one.agent ? <ChevronRight size={16} color={c.textOff} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}
