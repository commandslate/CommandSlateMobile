// The small shared parts: a button, a card, a status mark, a banner.
import { LoaderCircle } from "lucide-react-native";
import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";

export function Button(props: { label: string; kind?: "main" | "plain" | "quiet"; disabled?: boolean; onPress: () => void; icon?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const kind = props.kind ?? "main";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!props.disabled }}
      disabled={props.disabled}
      onPress={() => (tap(), props.onPress())}
      style={({ pressed }) => [
        {
          minHeight: TOUCH + 6, paddingHorizontal: space.xl, borderRadius: 15,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: space.md,
          backgroundColor: kind === "main" ? c.accent : kind === "plain" ? c.raised : "transparent",
          borderWidth: kind === "plain" ? 1 : 0,
          borderColor: c.border,
          opacity: props.disabled ? 0.45 : pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        props.style,
      ]}
    >
      {props.icon}
      <Text style={{ fontSize: type.base, fontWeight: "600", color: kind === "main" ? c.onAccent : kind === "quiet" ? c.text3 : c.text }}>{props.label}</Text>
    </Pressable>
  );
}

export function Card(props: { children: ReactNode; tone?: "plain" | "ask" }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: props.tone === "ask" ? c.borderStrong : c.border, padding: space.xl, gap: space.lg }}>{props.children}</View>;
}

/** Grey bars that breathe where rows are still to come, so a wait has a shape. */
export function Skeleton(props: { rows: number }) {
  const { c } = useTheme();
  const breath = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0.45, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath]);
  return (
    <Animated.View accessibilityRole="progressbar" style={{ gap: space.xl, paddingTop: space.xl, opacity: breath }}>
      {Array.from({ length: props.rows }, (_, row) => (
        <View key={row} style={{ gap: space.md }}>
          <View style={{ height: 14, width: row % 2 ? "62%" : "84%", borderRadius: 7, backgroundColor: c.raised }} />
          <View style={{ height: 11, width: row % 2 ? "38%" : "50%", borderRadius: 6, backgroundColor: c.surface }} />
        </View>
      ))}
    </Animated.View>
  );
}

/** A running turn: the desktop's small turning ring, in its working colour. */
export function Spinner(props: { label: string; size?: number }) {
  const { c } = useTheme();
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [turn]);
  return (
    <Animated.View accessible accessibilityLabel={props.label} style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}>
      <LoaderCircle size={props.size ?? 13} color={c.warning} />
    </Animated.View>
  );
}

/** A thread's state at a glance: amber when it waits on the operator, a breathing mark while it works, nothing at rest. */
export function Mark(props: { state: "waiting" | "working" | "idle" }) {
  const { c } = useTheme();
  const breath = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (props.state !== "working") return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 0.3, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [props.state, breath]);
  const colour = props.state === "waiting" ? c.warning : props.state === "working" ? c.accent : "transparent";
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colour, borderWidth: props.state === "idle" ? 1 : 0, borderColor: c.borderStrong, opacity: props.state === "working" ? breath : 1 }} />;
}

export function Banner(props: { words: string; tone?: "warn" | "note" }) {
  const { c } = useTheme();
  const warn = props.tone !== "note";
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: warn ? c.warningSubtle : c.accentSubtle, paddingVertical: space.md, paddingHorizontal: space.xl }}>
      <Text style={{ color: warn ? c.warning : c.text2, fontSize: type.small, textAlign: "center" }}>{props.words}</Text>
    </View>
  );
}
