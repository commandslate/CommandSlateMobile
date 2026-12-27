import { ChevronRight } from "lucide-react-native";
import { memo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { mono, radius, space, type, useTheme } from "../theme";
import type { ChatMessage } from "../wire";
import { words as t } from "../words";
import { Code, Markdown } from "./Markdown";

/** A tool's name as a person reads it: `mcp__server__tool` is the server's tool. */
export function toolName(tool: string): string {
  const [prefix, server, ...name] = tool.split("__");
  return prefix === "mcp" && server && name.length > 0 ? `${name.join("__")} (${server})` : tool;
}

/** One line of work, opened for what it ran, changed and got back. */
function Step(props: { verb: string; detail?: string; state?: string | null; failed?: boolean; children?: React.ReactNode }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const more = !!props.children;
  return (
    <View style={{ gap: space.md }}>
      <Pressable accessibilityRole={more ? "button" : undefined} accessibilityState={more ? { expanded: open } : undefined} disabled={!more} onPress={() => setOpen((was) => !was)} style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 28 }}>
        <Text style={{ color: props.failed ? c.danger : c.text3, fontSize: type.small, fontWeight: "600" }}>{props.verb}</Text>
        {props.detail ? (
          <Text numberOfLines={1} style={{ flex: 1, color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
            {props.detail}
          </Text>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {props.state ? <Text style={{ color: props.failed ? c.danger : c.textOff, fontSize: type.tiny }}>{props.state}</Text> : null}
        {more ? <ChevronRight size={14} color={c.textOff} style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }} /> : null}
      </Pressable>
      {open ? props.children : null}
    </View>
  );
}

function ToolStep(props: { message: ChatMessage }) {
  const { c } = useTheme();
  const { text, detail, diff, result, tool, resolvedAt, resultIsError, operatorAnswers } = props.message;
  const failed = !!resultIsError && !operatorAnswers;
  const state = failed ? t.failed : resolvedAt === undefined && result === undefined ? t.running : null;
  const more = !!(diff || result || detail || operatorAnswers);
  return (
    <Step verb={text || (tool ? toolName(tool) : "")} detail={detail} state={state} failed={failed}>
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
  const { kind, text, cancelled } = props.message;
  switch (kind) {
    case "user":
    case "relay":
      return (
        <View accessibilityLabel={t.you} style={{ alignSelf: "flex-end", maxWidth: "88%", backgroundColor: c.raised, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, paddingVertical: space.md + 2, paddingHorizontal: space.lg + 2 }}>
          <Text selectable style={{ color: c.text, fontSize: type.base, lineHeight: 22 }}>
            {text}
          </Text>
        </View>
      );
    case "assistant":
      return <Markdown text={text} />;
    case "thinking":
      return text.trim() === "" ? null : (
        <Step verb={t.thinking}>
          <Text selectable style={{ color: c.text3, fontSize: type.small, lineHeight: 20 }}>
            {text}
          </Text>
        </Step>
      );
    case "tool":
      return <ToolStep message={props.message} />;
    case "error":
      return <Text style={{ color: cancelled ? c.text3 : c.danger, fontSize: type.small }}>{cancelled ? t.stopped : text}</Text>;
    case "compaction":
      return <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center" }}>{t.compacted}</Text>;
  }
});
