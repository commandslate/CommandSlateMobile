// The one sheet every menu, card and viewer comes up in: it rises from the
// foot of the screen over a dimmed page, wears a grab handle, and goes when
// it is dragged down, when the page behind is tapped, or on Back.
import { X } from "lucide-react-native";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactNode } from "react";
import { Animated, Easing, Keyboard, Modal, PanResponder, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import { words as t } from "../words";

const CORNER = 26;

// The sheets that are up, the last one on top. A card that must be seen at
// once (`held`) is no part of it: it is drawn by the sheet on top, inside
// that one's own window, since iOS shows nothing over a window from beside it.
let up: readonly symbol[] = [];
const heard = new Set<() => void>();
const setUp = (next: readonly symbol[]) => ((up = next), heard.forEach((tell) => tell()));
const useUp = () => useSyncExternalStore((tell) => (heard.add(tell), () => void heard.delete(tell)), () => up);
/** The card that comes up over whatever is open. */
export const OverSheets = createContext<ReactNode>(null);
/** The card, for a screen with no sheet on it. */
export function OverScreen() {
  const over = useContext(OverSheets);
  return useUp().length === 0 ? over : null;
}

export function Sheet(props: {
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /** Before the title: a mark or an icon. */
  lead?: ReactNode;
  /** After the title, before the close button. */
  trail?: ReactNode;
  /** Tall, for something to read or use: most of the screen, with a close button. */
  tall?: boolean;
  /** Stays until answered: no drag, no tap outside, no Back. */
  held?: boolean;
  /** The sheet's own padding around what it holds; off for a list or a page that runs edge to edge. */
  flush?: boolean;
  children: ReactNode;
}) {
  const { c, dark } = useTheme();
  const { height } = useWindowDimensions();
  const { bottom, top } = useSafeAreaInsets();
  const shown = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  // A window of its own is not resized for the keyboard, so the sheet makes the room: it sits on the keyboard and is no taller than what is left.
  const [keys, setKeys] = useState(0);
  // Its window runs under the system's bar too, which takes every touch there. The keyboard, once up, covers that bar.
  const foot = keys > 0 ? 0 : bottom;
  const whole = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    // How much of the sheet's own window the keyboard covers. Android's height leaves out the bar under the keyboard, so that is added back.
    const under = ios ? 0 : bottom;
    const up = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => {
      const root = whole.current;
      if (!root) return setKeys(e.endCoordinates.height + under);
      root.measureInWindow((_x: number, y: number, _w: number, h: number) => setKeys(Math.max(e.endCoordinates.height + under, h > 0 ? Math.round(y + h - e.endCoordinates.screenY) : 0)));
    });
    const down = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setKeys(0));
    return () => (up.remove(), down.remove());
  }, [bottom]);
  const { onClose, held } = props;
  const [me] = useState(() => Symbol());
  const over = useContext(OverSheets);
  const topmost = useUp().at(-1) === me;
  useEffect(() => {
    if (held) return;
    setUp([...up, me]);
    return () => setUp(up.filter((one) => one !== me));
  }, [held, me]);

  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [shown]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(shown, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => onClose());
  }, [shown, onClose]);

  // Only the head is dragged, so what is inside scrolls as it would.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => !held && g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 110 || g.vy > 0.9) return close();
          Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        },
      }),
    [held, drag, close],
  );

  const rise = Animated.add(shown.interpolate({ inputRange: [0, 1], outputRange: [height * 0.6, 0] }), drag);
  const titled = props.title !== undefined;
  return (
    <Modal transparent statusBarTranslucent animationType="none" onRequestClose={() => (held ? undefined : close())}>
      <View ref={whole} collapsable={false} style={{ flex: 1, justifyContent: "flex-end", paddingBottom: keys }}>
        <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#000", opacity: shown.interpolate({ inputRange: [0, 1], outputRange: [0, dark ? 0.6 : 0.4] }) }}>
          <Pressable accessibilityLabel={t.close} disabled={held} onPress={close} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View
          style={{
            transform: [{ translateY: rise }],
            maxHeight: height - top - 12 - keys,
            ...(props.tall ? { height: Math.min(Math.round((height - top) * 0.92), height - top - 12 - keys) } : {}),
            backgroundColor: c.bg,
            borderTopLeftRadius: CORNER,
            borderTopRightRadius: CORNER,
            borderTopWidth: 1,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderColor: dark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)",
            overflow: "hidden",
            shadowColor: "#000",
            shadowOpacity: 0.35,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: -6 },
            elevation: 24,
          }}
        >
          <View {...pan.panHandlers}>
            <View style={{ alignItems: "center", paddingTop: 9, paddingBottom: titled ? 2 : 9 }}>
              <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: held ? "transparent" : c.borderStrong }} />
            </View>
            {titled ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.md + 2, paddingLeft: space.xl + 2, paddingRight: space.md, minHeight: TOUCH + 10, borderBottomWidth: props.tall ? 1 : 0, borderBottomColor: c.border }}>
                {props.lead}
                <View style={{ flex: 1, gap: 1 }}>
                  <Text numberOfLines={1} accessibilityRole="header" style={{ color: c.text, fontSize: type.large, fontWeight: "700", letterSpacing: -0.2 }}>
                    {props.title}
                  </Text>
                  {props.subtitle ? (
                    <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>
                      {props.subtitle}
                    </Text>
                  ) : null}
                </View>
                {props.trail}
                {props.tall ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={t.close} hitSlop={6} onPress={() => (tap(), close())} style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, marginRight: space.sm, alignItems: "center", justifyContent: "center", backgroundColor: c.raised, opacity: pressed ? 0.6 : 1 })}>
                    <X size={17} color={c.text2} strokeWidth={2.4} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
          <View style={{ flexShrink: 1, ...(props.tall ? { flex: 1 } : {}), ...(props.flush ? {} : { paddingHorizontal: space.xl, paddingTop: space.md }), paddingBottom: props.tall && props.flush ? foot : Math.max(foot, space.xl) }}>{props.children}</View>
        </Animated.View>
      </View>
      {topmost ? over : null}
    </Modal>
  );
}

/** A sheet's rows as one rounded group, the way the system's own menus are. */
export function SheetGroup(props: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}>{props.children}</View>;
}

/** One thing to do: its icon on a tile, its name, and a word of what it does. */
export function SheetRow(props: { icon: ReactNode; label: string; detail?: string; danger?: boolean; first?: boolean; /** Listed, but not to be picked: its detail says why, whole. */ off?: boolean; end?: ReactNode; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={props.off ? { disabled: true } : undefined} disabled={props.off} onPress={() => (tap(), props.onPress())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 12, paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: props.first ? 0 : 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
      <View style={{ width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: props.danger ? c.dangerSubtle : c.raised }}>{props.icon}</View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={{ color: props.danger ? c.danger : props.off ? c.textOff : c.text, fontSize: type.base, fontWeight: "600" }}>
          {props.label}
        </Text>
        {props.detail ? (
          <Text numberOfLines={props.off ? undefined : 1} style={{ color: c.text3, fontSize: type.tiny }}>
            {props.detail}
          </Text>
        ) : null}
      </View>
      {props.end}
    </Pressable>
  );
}
