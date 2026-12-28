// Apple's Liquid Glass, for what floats over a screen: the tab bar and the
// title bar's buttons. The system draws it (UIGlassEffect, iOS 26 and later),
// so it bends what scrolls behind it, lights up under a thumb and heeds Reduce
// Transparency by itself. Anywhere else a plain see-through bubble stands in.
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import { ChevronLeft } from "lucide-react-native";
import { useId, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type AccessibilityRole, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { space, TOUCH, type, useTheme } from "../theme";
import { words as t } from "../words";

/** Some early iOS 26 systems name the effect but crash on it, so both are asked. */
const REAL = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/**
 * One piece of glass. [touch]: it answers a thumb, as the system's own buttons do.
 * Never fade it or what holds it: the system stops drawing glass that is see-through. Fade what is on it.
 */
export function Glass(props: { children?: ReactNode; touch?: boolean; role?: AccessibilityRole; style?: StyleProp<ViewStyle> }) {
  const { dark } = useTheme();
  if (REAL) return <GlassView accessibilityRole={props.role} isInteractive={props.touch} colorScheme={dark ? "dark" : "light"} style={props.style}>{props.children}</GlassView>;
  const plain: ViewStyle = {
    backgroundColor: dark ? "rgba(44,44,46,0.88)" : "rgba(255,255,255,0.9)",
    borderWidth: 1,
    borderColor: dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)",
    shadowColor: "#000", shadowOpacity: dark ? 0.3 : 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  };
  return <View accessibilityRole={props.role} style={[plain, props.style]}>{props.children}</View>;
}

/** A title bar's button: a round one for an icon, a longer one when it has [words]. */
export function GlassButton(props: { label: string; icon: ReactNode; words?: string; disabled?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Glass touch={!props.disabled} style={{ borderRadius: TOUCH / 2 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={props.label} accessibilityState={{ disabled: !!props.disabled }} disabled={props.disabled} hitSlop={4} onPress={props.onPress} style={({ pressed }) => ({ minWidth: TOUCH, height: TOUCH, paddingHorizontal: props.words ? space.xl : 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.md, opacity: props.disabled ? 0.4 : pressed ? 0.6 : 1 })}>
        {props.icon}
        {props.words ? <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>{props.words}</Text> : null}
      </Pressable>
    </Glass>
  );
}

const ROW = TOUCH + 2 * space.sm;

/**
 * A title bar that floats: the screen scrolls away under it, into [ground], and shows through its glass.
 * [top]: the system's own bar over it. [foot]: a banner under it. The screen starts its content at the height told by [onHeight].
 */
export function FloatingBar(props: { ground: string; top?: number; foot?: ReactNode; onHeight: (height: number) => void; children: ReactNode }) {
  const id = `fade${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const top = props.top ?? 0;
  return (
    <View pointerEvents="box-none" onLayout={({ nativeEvent: e }) => props.onHeight(e.layout.height)} style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 1 }}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { bottom: undefined, height: top + ROW + space.md }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={props.ground} stopOpacity={1} />
              {/* Solid enough behind the clock to read it; mostly clear by the buttons, so their glass has something to bend. */}
              <Stop offset={top / (top + ROW + space.md)} stopColor={props.ground} stopOpacity={top ? 0.8 : 0.6} />
              <Stop offset="1" stopColor={props.ground} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      <View pointerEvents="box-none" style={{ marginTop: top, minHeight: ROW, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg }}>
        {props.children}
      </View>
      {props.foot ? <View style={{ marginTop: space.sm, backgroundColor: props.ground }}>{props.foot}</View> : null}
    </View>
  );
}

/** How tall a screen's title bar is, before and after it has been measured. */
export function useBarHeight(): [number, (height: number) => void] {
  const { top } = useSafeAreaInsets();
  return useState(top + ROW);
}

/** The bar of a screen that was opened from another: back, its title, and what can be done here at the [end]. */
export function TitleBar(props: { title: string; under?: ReactNode; mark?: ReactNode; end?: ReactNode; foot?: ReactNode; ground: string; onBack: () => void; onHeight: (height: number) => void }) {
  const { c } = useTheme();
  const { top } = useSafeAreaInsets();
  return (
    <FloatingBar ground={props.ground} top={top} foot={props.foot} onHeight={props.onHeight}>
      <GlassButton label={t.back} icon={<ChevronLeft size={24} color={c.text} style={{ marginLeft: -2 }} />} onPress={props.onBack} />
      <GlassTitle title={props.title} under={props.under} mark={props.mark} />
      {props.end}
    </FloatingBar>
  );
}

/** A floating bar's title. On glass of its own, as wide as its words: bare, it would be read through whatever scrolls under it. */
export function GlassTitle(props: { title: string; under?: ReactNode; mark?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View pointerEvents="box-none" style={{ flex: 1, flexDirection: "row" }}>
      <Glass style={{ flexShrink: 1, minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: space.lg, paddingHorizontal: space.xl, borderRadius: TOUCH / 2 }}>
        <View style={{ flexShrink: 1, gap: 1 }}>
          <Text accessibilityRole="header" numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: "600" }}>{props.title}</Text>
          {props.under}
        </View>
        {props.mark}
      </Glass>
    </View>
  );
}
