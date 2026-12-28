import { MessagesSquare, Settings, SquarePen } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space, useTheme } from "../theme";
import { tap } from "../touch";
import { words as t } from "../words";

export type Tab = "threads" | "settings";
/** Where the bar is shown from; none of its tabs is lit on a screen that is none of them. */
export type Place = Tab | "new" | "none";

/** One tab, wide enough to hit without looking and no wider. */
const TAB = { width: 64, height: 48 } as const;
const RIM = 1;
const INSET = 6;

/** How far the bar floats over the screen's foot, clear of the system's own bar. */
const lifted = (bottom: number): number => Math.max(bottom, space.lg) + space.sm;

/** How much a screen leaves clear at its foot, so its last row is not under the bar. */
export function useTabBarSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return lifted(bottom) + TAB.height + 2 * (INSET + RIM) + space.xl;
}

/**
 * The app's three places as one bubble that floats over the screen's foot:
 * the threads, a new thread and the settings. It is as wide as its three icons
 * and stands in the middle; the list beside it still takes a touch. Only the
 * place you are on is lit, on a lighter bubble inside it. What is behind shows
 * faintly through, as glass does.
 */
export function TabBar(props: { at: Place; waiting?: number; canNew: boolean; onTab: (tab: Tab) => void; onNew: () => void }) {
  const { c, dark } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const glass = dark ? "rgba(44,44,46,0.88)" : "rgba(255,255,255,0.9)";
  const rim = dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const lift = { shadowColor: "#000", shadowOpacity: dark ? 0.45 : 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 } as const;
  const tab = (id: Place, label: string, Icon: typeof Settings, onPress: () => void, badge = 0, off = false) => {
    const on = props.at === id;
    return (
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} disabled={off} onPress={() => (tap(), onPress())} style={({ pressed }) => ({ ...TAB, alignItems: "center", justifyContent: "center", borderRadius: TAB.height / 2, backgroundColor: on ? (dark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.07)") : "transparent", opacity: off ? 0.35 : pressed ? 0.6 : 1 })}>
        <View>
          <Icon size={23} color={on ? c.accent : c.text3} strokeWidth={on ? 2.4 : 2} />
          {badge > 0 ? (
            <View style={{ position: "absolute", top: -6, right: -9, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", backgroundColor: c.warning }}>
              <Text style={{ color: "#16181d", fontSize: 10, fontWeight: "700" }}>{badge > 9 ? "9+" : badge}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: lifted(bottom), alignItems: "center" }}>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", alignItems: "center", gap: space.sm, padding: INSET, borderRadius: TAB.height / 2 + INSET + RIM, borderWidth: RIM, borderColor: rim, backgroundColor: glass, ...lift }}>
        {tab("threads", t.tabThreads, MessagesSquare, () => props.onTab("threads"), props.waiting)}
        {tab("new", t.newThread, SquarePen, props.onNew, 0, !props.canNew)}
        {tab("settings", t.tabSettings, Settings, () => props.onTab("settings"))}
      </View>
    </View>
  );
}
