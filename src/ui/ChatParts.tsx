// What the desktop's chat draws beside the words: an agent's plan, the
// agents it started, its goal, a usage limit, and how a turn went.
import { Check, ChevronRight, Circle, CircleDot, Target } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { radius, space, type, useTheme } from "../theme";
import type { ChatGoal, ChatTodo, SubAgent, UsageLimit } from "../wire";
import { words as t } from "../words";
import { Markdown } from "./Markdown";
import { Mark } from "./parts";

/** 1m 5s, 2h 3m. */
export function span(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return t.spanSeconds(s);
  if (s < 3600) return t.spanMinutes(Math.floor(s / 60), s % 60);
  return t.spanHours(Math.floor(s / 3600), Math.floor((s % 3600) / 60));
}

/** 950, 1.2k, 3.4M. */
export function count(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}k`;
  return `${(n / 1_000_000).toFixed(1)}M`;
}

/** An agent's plan, each step ticked as it is done. */
export function Plan(props: { todos: ChatTodo[] }) {
  const { c } = useTheme();
  const done = props.todos.filter((one) => one.status === "completed").length;
  return (
    <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: space.lg + 2, gap: space.md }}>
      <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" }}>{t.planOf(done, props.todos.length)}</Text>
      {props.todos.map((one, index) => {
        const now = one.status === "inProgress";
        const Icon = one.status === "completed" ? Check : now ? CircleDot : Circle;
        return (
          <View key={index} style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md }}>
            <Icon size={15} color={one.status === "completed" ? c.success : now ? c.accent : c.textOff} style={{ marginTop: 3 }} />
            <Text style={{ flex: 1, color: one.status === "completed" ? c.text3 : now ? c.text : c.text2, fontSize: type.small + 1, lineHeight: 20, fontWeight: now ? "600" : "400", textDecorationLine: one.status === "completed" ? "line-through" : "none" }}>{now && one.activeForm ? one.activeForm : one.text}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** The goal the agent keeps working toward between turns. */
export function GoalBar(props: { goal: ChatGoal }) {
  const { c } = useTheme();
  const { goal } = props;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }}>
      <Target size={15} color={goal.status === "pursuing" ? c.accent : c.text3} />
      <Text numberOfLines={1} style={{ flex: 1, color: c.text2, fontSize: type.small }}>
        {goal.objective}
      </Text>
      <Text style={{ color: goal.status === "blocked" ? c.warning : c.text3, fontSize: type.tiny, fontWeight: "600" }}>{t.goalStatus[goal.status] ?? goal.status}</Text>
    </View>
  );
}

/** The plan's limit, near or reached, and when it resets. */
export function LimitCard(props: { limit: UsageLimit }) {
  const { c } = useTheme();
  const { limit } = props;
  if (limit.status === "allowed") return null;
  const reached = limit.status === "reached";
  return (
    <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: reached ? c.danger : c.warning, backgroundColor: c.surface, padding: space.lg + 2, gap: space.xs }}>
      <Text style={{ color: reached ? c.danger : c.warning, fontSize: type.small + 1, fontWeight: "600" }}>{reached ? t.limitReached : t.limitNear}</Text>
      {limit.resetLabel ? <Text style={{ color: c.text3, fontSize: type.small }}>{t.limitResets(limit.resetLabel)}</Text> : null}
    </View>
  );
}

/** How the turn under way is going: how long, and how much it has written. */
export function Working(props: { since?: number; tokens?: number; waking: boolean }) {
  const { c } = useTheme();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const facts = [props.since !== undefined && now > props.since ? span(now - props.since) : null, props.tokens ? t.tokens(count(props.tokens)) : null].filter(Boolean).join(" · ");
  return (
    <View accessibilityRole="progressbar" style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <Mark state="working" />
      <Text style={{ color: c.text2, fontSize: type.small, fontWeight: "600" }}>{props.waking ? t.waking : t.working}</Text>
      {facts ? <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{facts}</Text> : null}
    </View>
  );
}
