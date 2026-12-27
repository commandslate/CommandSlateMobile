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

/** An agent the thread's agent started: what it was asked, how it stands, what it answered. */
export function SubAgentCard(props: { agent: SubAgent }) {
  const { c } = useTheme();
  const { agent } = props;
  const [open, setOpen] = useState(false);
  const running = agent.status === "running";
  const bad = agent.status === "failed" || agent.status === "aborted";
  const took = agent.startedAt !== undefined && agent.endedAt !== undefined ? span(agent.endedAt - agent.startedAt) : null;
  const facts = [t.agentStatus[agent.status] ?? agent.status, took, agent.toolCalls > 0 ? t.toolCalls(agent.toolCalls) : null, agent.tokens ? t.tokens(count(agent.tokens)) : null].filter(Boolean).join(" · ");
  return (
    <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((was) => !was)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, padding: space.lg + 2, backgroundColor: pressed ? c.raised : "transparent" })}>
        <Mark state={running ? "working" : "idle"} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small + 1, fontWeight: "600" }}>
            {agent.description || agent.name || t.subAgent}
          </Text>
          <Text numberOfLines={1} style={{ color: bad ? c.danger : c.text3, fontSize: type.tiny }}>
            {running && agent.lastActivity ? agent.lastActivity : facts}
          </Text>
        </View>
        <ChevronRight size={16} color={c.textOff} style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }} />
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: space.lg + 2, paddingBottom: space.lg + 2, gap: space.lg }}>
          {agent.name && agent.model ? <Text style={{ color: c.textOff, fontSize: type.tiny }}>{t.agentOn(agent.name, agent.model)}</Text> : null}
          {agent.todos?.length ? <Plan todos={agent.todos} /> : null}
          {agent.prompt ? (
            <View style={{ gap: space.sm }}>
              <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "700" }}>{t.agentAsked}</Text>
              <Text selectable style={{ color: c.text2, fontSize: type.small, lineHeight: 19 }}>
                {agent.prompt}
              </Text>
            </View>
          ) : null}
          {agent.answer ? (
            <View style={{ gap: space.sm }}>
              <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "700" }}>{t.agentAnswered}</Text>
              <Markdown text={agent.answer} />
            </View>
          ) : null}
        </View>
      ) : null}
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
