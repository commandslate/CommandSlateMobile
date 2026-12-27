import { MessagesSquare, Plus, Settings } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space, type, useTheme } from "../theme";
import { words as t } from "../words";

export type Tab = "threads" | "settings";

/** The app's three places, under the thumb: the threads, a new one, and the settings. */
export function TabBar(props: { at: Tab; waiting?: number; canNew: boolean; onTab: (tab: Tab) => void; onNew: () => void }) {
  const { c } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const tab = (id: Tab, label: string, Icon: typeof Settings, badge = 0) => {
    const on = props.at === id;
    return (
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => props.onTab(id)} style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", gap: 3, minHeight: 54, opacity: pressed ? 0.6 : 1 })}>
        <View>
          <Icon size={22} color={on ? c.text : c.text3} strokeWidth={on ? 2.4 : 2} />
          {badge > 0 ? (
            <View style={{ position: "absolute", top: -5, right: -10, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", backgroundColor: c.warning }}>
              <Text style={{ color: "#16181d", fontSize: 10, fontWeight: "700" }}>{badge > 9 ? "9+" : badge}</Text>
            </View>
          ) : null}
        </View>
        <Text style={{ color: on ? c.text : c.text3, fontSize: 11, fontWeight: on ? "700" : "500" }}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.xl, paddingBottom: bottom, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg }}>
      {tab("threads", t.tabThreads, MessagesSquare, props.waiting)}
      <View style={{ flex: 1, alignItems: "center" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.newThread} disabled={!props.canNew} onPress={props.onNew} style={({ pressed }) => ({ width: 52, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.accent, opacity: !props.canNew ? 0.35 : pressed ? 0.75 : 1 })}>
          <Plus size={22} color={c.onAccent} strokeWidth={2.6} />
        </Pressable>
        <Text style={{ color: c.text3, fontSize: 11, fontWeight: "500", marginTop: 3 }}>{t.tabNew}</Text>
      </View>
      {tab("settings", t.tabSettings, Settings)}
    </View>
  );
}
