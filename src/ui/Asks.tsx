// The two things an agent waits on the operator for: a tool use to allow or
// deny, and a question.
import { Check } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { radius, space, TOUCH, type, useTheme } from "../theme";
import type { Answer, OperatorQuestion, ToolApproval } from "../wire";
import { words as t } from "../words";
import { Code } from "./Markdown";
import { toolName } from "./Message";
import { Button, Card } from "./parts";

// Characters that draw nothing or reorder what is around them: controls but
// for tab and newline, joiners and marks of direction, and tag characters.
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff9-\ufffb\u{e0000}-\u{e0fff}]/gu;

/** [text] with every hidden character written out as its code, so what is approved is what is read. */
export function visible(text: string): string {
  return text.replace(HIDDEN, (ch) => `\\u${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`);
}

/** False for a moment after a card appears, so a tap meant for what was there before does not answer it. */
function useArmed(): boolean {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), 600);
    return () => clearTimeout(timer);
  }, []);
  return armed;
}

const str = (value: unknown): string => (typeof value === "string" ? value : "");

/** One tool use to allow or deny: exactly what would run or change, with nothing cut and nothing hidden. */
export function ApprovalCard(props: { approval: ToolApproval; more: number; away: boolean; onAnswer: (allow: boolean) => Promise<boolean> }) {
  const { c } = useTheme();
  const { approval } = props;
  const [busy, setBusy] = useState(false);
  const armed = useArmed();
  const command = str(approval.input.command);
  const purpose = str(approval.input.description);
  // Only what is shown elsewhere on the card is left out.
  const others = Object.entries(approval.input).filter(([name]) => !(name === "command" && command) && !(name === "description" && purpose));
  const parts = [...(command ? [{ name: undefined as string | undefined, value: command }] : []), ...others.map(([name, value]) => ({ name, value: typeof value === "string" ? value : JSON.stringify(value, null, 2) }))];
  const off = busy || props.away || !armed;
  const answer = (allow: boolean) => {
    setBusy(true);
    // Once answered it goes when the chat says so; only a failure gives the buttons back.
    void props.onAnswer(allow).then((done) => !done && setBusy(false));
  };
  const quiet = { color: c.text3, fontSize: type.small } as const;
  return (
    <Card tone="ask">
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: type.large, fontWeight: "600" }}>
        {command ? t.approvalCommand : t.approvalTool(visible(toolName(approval.tool)))}
      </Text>
      {purpose ? <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 21 }}>{visible(purpose)}</Text> : null}
      {parts.map(({ name, value }) => (
        <View key={name ?? ""} style={{ gap: space.sm }}>
          {name ? <Text style={quiet}>{visible(name)}</Text> : null}
          {/* Folded, never scrolled: what is allowed is all on screen. */}
          <Code wrap text={visible(value)} />
        </View>
      ))}
      {parts.some((part) => visible(part.value) !== part.value) ? <Text style={{ color: c.warning, fontSize: type.small }}>{t.approvalHidden}</Text> : null}
      {approval.reason ? <Text style={quiet}>{visible(approval.reason)}</Text> : null}
      {props.more > 0 ? <Text style={quiet}>{t.approvalMore(props.more)}</Text> : null}
      <View style={{ flexDirection: "row", gap: space.md }}>
        <Button kind="plain" label={t.deny} disabled={off} onPress={() => answer(false)} style={{ flex: 1 }} />
        <Button label={t.allowOnce} disabled={off} onPress={() => answer(true)} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

/** A question the agent asked: its options, the operator's own words where it takes them, or leaving it to the agent. */
export function QuestionCard(props: { asked: OperatorQuestion; away: boolean; onAnswer: (answer: Answer) => Promise<boolean> }) {
  const { c } = useTheme();
  const { asked } = props;
  const [picked, setPicked] = useState<string[]>([]);
  const [own, setOwn] = useState("");
  const [busy, setBusy] = useState(false);
  const off = !useArmed() || busy || props.away;
  const said = own.trim();
  const answer = (given: Answer) => {
    setBusy(true);
    void props.onAnswer(given).then((done) => !done && setBusy(false));
  };
  const pick = (label: string) => setPicked((was) => (asked.multi ? (was.includes(label) ? was.filter((l) => l !== label) : [...was, label]) : [label]));
  return (
    <Card tone="ask">
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: type.large, fontWeight: "600", lineHeight: 23 }}>
        {asked.question}
      </Text>
      {asked.options.length > 0 ? (
        <View accessibilityRole={asked.multi ? undefined : "radiogroup"} style={{ gap: space.md }}>
          <Text style={{ color: c.text3, fontSize: type.small }}>{asked.multi ? t.pickAny : t.pickOne}</Text>
          {asked.options.map((option) => {
            const on = picked.includes(option.label);
            return (
              <Pressable
                key={option.label}
                accessibilityRole={asked.multi ? "checkbox" : "radio"}
                accessibilityState={{ checked: on, disabled: busy }}
                disabled={busy}
                onPress={() => pick(option.label)}
                style={{ flexDirection: "row", gap: space.lg, alignItems: "center", minHeight: TOUCH, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSubtle : "transparent" }}
              >
                <View style={{ width: 20, height: 20, borderRadius: asked.multi ? radius.sm : 10, borderWidth: 1.5, borderColor: on ? c.accent : c.borderStrong, backgroundColor: on ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
                  {on ? <Check size={14} color={c.onAccent} strokeWidth={3} /> : null}
                </View>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Text style={{ color: c.text, fontSize: type.base, fontWeight: "500" }}>{option.label}</Text>
                  {option.description ? <Text style={{ color: c.text3, fontSize: type.small, lineHeight: 18 }}>{option.description}</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {asked.allowFreeText ? (
        <TextInput
          multiline
          value={own}
          editable={!busy}
          onChangeText={setOwn}
          placeholder={t.ownWords}
          accessibilityLabel={t.ownWords}
          placeholderTextColor={c.textOff}
          style={{ minHeight: TOUCH, maxHeight: 120, color: c.text, fontSize: type.base, borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md + 2, backgroundColor: c.bg }}
        />
      ) : null}
      <View style={{ flexDirection: "row", gap: space.md }}>
        <Button kind="plain" label={t.ownJudgement} disabled={off} onPress={() => answer({ dismissed: true })} />
        <Button label={t.answer} disabled={off || (picked.length === 0 && !said)} onPress={() => answer({ selected: picked, ...(said ? { freeText: said } : {}) })} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}
