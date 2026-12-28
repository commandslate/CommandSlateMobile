// The computers threads run on, as a row of chips over the list: a press shows
// one computer's threads alone. Not drawn while there is only one.
import { Monitor } from "lucide-react-native";
import { Pressable, ScrollView, Text, View } from "react-native";

import { space, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { PhoneEnvironment } from "../wire";
import { words as t } from "../words";

/** [counts]: how many threads each has, by id. [picked]: the one shown alone; null for all. */
export function ComputerBar(props: { computers: PhoneEnvironment[]; counts: ReadonlyMap<string, number>; picked: string | null; onPick: (id: string | null) => void }) {
  const { c } = useTheme();
  const chip = (id: string | null, name: string, ready: boolean, count?: number) => {
    const on = props.picked === id;
    return (
      <Pressable
        key={id ?? "all"}
        accessibilityRole="button"
        accessibilityLabel={ready ? name : t.computerOffline(name)}
        accessibilityState={{ selected: on }}
        hitSlop={{ top: 5, bottom: 5 }}
        onPress={() => (tap(), props.onPick(on ? null : id))}
        style={({ pressed }) => ({ height: 34, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: space.lg, borderRadius: 17, borderWidth: 1, borderColor: on ? c.accent : c.border, backgroundColor: on || pressed ? c.raised : c.surface })}
      >
        {id === null ? null : (
          <View style={{ opacity: ready ? 1 : 0.5 }}>
            <Monitor size={14} color={on ? c.text : c.text2} />
            <View style={{ position: "absolute", right: -3, bottom: -2, width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: c.surface, backgroundColor: ready ? c.success : c.textOff }} />
          </View>
        )}
        <Text numberOfLines={1} style={{ maxWidth: 150, color: !ready ? c.text3 : on ? c.text : c.text2, fontSize: type.small, fontWeight: "600" }}>
          {ready ? name : t.computerOffline(name)}
        </Text>
        {count ? <Text style={{ color: c.text3, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{count}</Text> : null}
      </Pressable>
    );
  };
  return (
    <ScrollView accessibilityLabel={t.computers} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginTop: space.md }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.sm }}>
      {chip(null, t.allComputers, true)}
      {props.computers.map((one) => chip(one.id, one.name, one.ready, props.counts.get(one.id)))}
    </ScrollView>
  );
}
