// The box words are typed into, wherever it is not the thread's own composer:
// a teammate's chat, a side chat. It is the composer's box, with only what
// those take: words, Send and Stop.
import { ArrowUp, Square } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, TextInput, View } from "react-native";

import { radius, space, useTheme } from "../theme";
import { tap } from "../touch";
import { words as t } from "../words";

const round = { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" } as const;

export function SayBox(props: { value: string; onChange: (text: string) => void; placeholder: string; busy?: boolean; working?: boolean; lead?: ReactNode; onSend: () => void; onStop?: () => void }) {
  const { c } = useTheme();
  const off = props.busy === true || props.value.trim() === "";
  return (
    <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg }}>
      <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.xl + 8, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.sm + 1, gap: space.sm }}>
        <TextInput multiline rows={1} value={props.value} onChangeText={props.onChange} placeholder={props.placeholder} accessibilityLabel={props.placeholder} placeholderTextColor={c.textOff} selectionColor={c.accent} cursorColor={c.accent} style={{ minHeight: 46, maxHeight: 160, color: c.text, fontSize: 17, lineHeight: 24, paddingTop: 10, paddingBottom: 8, paddingHorizontal: space.md }} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          {props.lead}
          <View style={{ flex: 1 }} />
          {props.working && props.onStop ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.stop} hitSlop={6} onPress={() => (tap(), props.onStop?.())} style={({ pressed }) => ({ ...round, backgroundColor: c.raised, borderWidth: 1, borderColor: c.borderStrong, opacity: pressed ? 0.7 : 1 })}>
              <Square size={13} color={c.text} fill={c.text} />
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={t.send} accessibilityState={{ disabled: off }} disabled={off} hitSlop={6} onPress={() => (tap(), props.onSend())} style={({ pressed }) => ({ ...round, backgroundColor: c.accent, opacity: off ? 0.35 : pressed ? 0.75 : 1 })}>
            <ArrowUp size={19} color={c.onAccent} strokeWidth={2.5} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
