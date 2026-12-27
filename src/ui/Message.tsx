import { Bot, Brain, ChevronRight, FileText, Globe, ListChecks, Pencil, Search, Terminal, Wrench } from "lucide-react-native";
import { memo, useState } from "react";
import { Pressable, Share, Text, View } from "react-native";

import { mono, radius, space, type, useTheme } from "../theme";
import type { ChatMessage } from "../wire";
import { tap } from "../touch";
import { words as t } from "../words";
import { AgentMark } from "./Marks";
import { Plan } from "./ChatParts";
import { Code, Markdown } from "./Markdown";

/** A tool's name as a person reads it: `mcp__server__tool` is the server's tool. */
export function toolName(tool: string): string {
  const [prefix, server, ...name] = tool.split("__");
  return prefix === "mcp" && server && name.length > 0 ? `${name.join("__")} (${server})` : tool;
}

/** The picture a step's tool goes by, so a run of steps reads at a glance. */
export function toolIcon(tool: string | undefined): typeof Wrench {
  const name = (tool ?? "").toLowerCase();
  if (/bash|shell|command|exec|terminal/.test(name)) return Terminal;
  if (/edit|write|patch|notebook/.test(name)) return Pencil;
  if (/grep|glob|search|find/.test(name)) return Search;
  if (/read|view|cat|open/.test(name)) return FileText;
  if (/web|fetch|browser|http/.test(name)) return Globe;
  if (/todo|plan/.test(name)) return ListChecks;
  if (/task|agent|spawn/.test(name)) return Bot;
  return Wrench;
}

/** One line of work, opened for what it ran, changed and got back. */
/** A line across the chat for something that happened to it, not in it. */
function Marker(props: { words: string; icon?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
      {props.icon}
      <Text style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny, fontWeight: "600" }}>{props.words}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
    </View>
  );
}

function Step(props: { icon?: typeof Wrench; verb: string; detail?: string; state?: string | null; failed?: boolean; stat?: { added: number; removed: number }; children?: React.ReactNode }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const more = !!props.children;
  return (
    <View style={{ gap: space.md }}>
      <Pressable accessibilityRole={more ? "button" : undefined} accessibilityState={more ? { expanded: open } : undefined} disabled={!more} onPress={() => setOpen((was) => !was)} style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 28 }}>
        {props.icon ? <props.icon size={14} color={props.failed ? c.danger : c.textOff} /> : null}
        <Text style={{ color: props.failed ? c.danger : c.text3, fontSize: type.small, fontWeight: "600" }}>{props.verb}</Text>
        {props.detail ? (
          <Text numberOfLines={1} style={{ flex: 1, color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
            {props.detail}
          </Text>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {props.stat ? (
          <Text style={{ fontSize: type.tiny, fontFamily: mono, fontVariant: ["tabular-nums"] }}>
            <Text style={{ color: c.success }}>+{props.stat.added}</Text> <Text style={{ color: c.danger }}>-{props.stat.removed}</Text>
          </Text>
        ) : null}
        {props.state ? <Text style={{ color: props.failed ? c.danger : c.textOff, fontSize: type.tiny }}>{props.state}</Text> : null}
        {more ? <ChevronRight size={14} color={c.textOff} style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }} /> : null}
      </Pressable>
      {open ? props.children : null}
    </View>
  );
}

export function ToolStep(props: { message: ChatMessage }) {
  const { c } = useTheme();
  const { text, detail, diff, result, tool, resolvedAt, resultIsError, operatorAnswers, diffStat, plan } = props.message;
  // A plan is drawn whole, in the open: it is what the agent means to do.
  if (plan?.length) return <Plan todos={plan} />;
  const failed = !!resultIsError && !operatorAnswers;
  const state = failed ? t.failed : resolvedAt === undefined && result === undefined ? t.running : null;
  const more = !!(diff || result || detail || operatorAnswers);
  return (
    <Step icon={toolIcon(tool)} verb={text || (tool ? toolName(tool) : "")} detail={detail} state={state} failed={failed} stat={diffStat}>
      {more ? (
        <View style={{ gap: space.md }}>
          {detail ? <Code text={detail} /> : null}
          {operatorAnswers?.map((a, i) => (
            <Text key={i} style={{ color: c.text2, fontSize: type.small }}>
              {a.question} <Text style={{ fontWeight: "600", color: c.text }}>{a.answer}</Text>
            </Text>
          ))}
          {diff ? <Code text={diff} /> : null}
          {result && !operatorAnswers ? <Code text={result} /> : null}
        </View>
      ) : null}
    </Step>
  );
}

/** One message or step of a chat. */
export const Message = memo(function Message(props: { message: ChatMessage }) {
  const { c } = useTheme();
  const { kind, text, cancelled, switched, handoff, forkedFrom, brought, threadRefs, auth, limit, compacting } = props.message;
  const share = () => (tap(), void Share.share({ message: text }).catch(() => undefined));
  if (switched) return <Marker icon={<AgentMark id={switched.provider} size={13} />} words={t.switchedTo([switched.model, switched.effort].filter(Boolean).join(" · ") || switched.provider)} />;
  if (handoff) return <Marker words={t.handedOff(handoff.from, handoff.to)} />;
  if (forkedFrom) return <Marker words={t.forkedFrom(forkedFrom.title)} />;
  if (brought) return <Marker words={t.broughtIn(brought.title)} />;
  switch (kind) {
    case "user":
    case "relay":
      return (
        <Pressable accessibilityLabel={t.you} accessibilityHint={t.share} onLongPress={share} delayLongPress={350} style={{ alignSelf: "flex-end", maxWidth: "88%", gap: space.md }}>
        <View style={{ backgroundColor: c.raised, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, paddingVertical: space.md + 2, paddingHorizontal: space.lg + 2 }}>
          <Text style={{ color: c.text, fontSize: type.base, lineHeight: 22 }}>
            {text}
          </Text>
        </View>
        {threadRefs?.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: space.sm }}>
            {threadRefs.map((ref) => (
              <Text key={ref.threadId} numberOfLines={1} style={{ maxWidth: 220, color: c.text2, fontSize: type.tiny, fontWeight: "600", paddingHorizontal: space.md, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border }}>
                @ {ref.title}
              </Text>
            ))}
          </View>
        ) : null}
        </Pressable>
      );
    case "assistant":
      return (
        <Pressable accessibilityHint={t.share} onLongPress={share} delayLongPress={450}>
          <Markdown text={text} />
        </Pressable>
      );
    case "thinking":
      return text.trim() === "" ? null : (
        <Step icon={Brain} verb={t.thinking}>
          <Text selectable style={{ color: c.text3, fontSize: type.small, lineHeight: 20 }}>
            {text}
          </Text>
        </Step>
      );
    case "tool":
      return <ToolStep message={props.message} />;
    case "error":
      return <Text style={{ color: cancelled ? c.text3 : limit ? c.warning : c.danger, fontSize: type.small, lineHeight: 19 }}>{cancelled ? t.stopped : auth ? t.signInNeeded : text}</Text>;
    case "compaction":
      return <Marker words={compacting ? t.compacting : t.compacted} />;
  }
});
