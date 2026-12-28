// The projects down the left edge, one round button each, as a chat app has
// its servers: a press shows that project alone, and the one at the top shows
// them all.
import { MessagesSquare } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { space, TOUCH, useTheme } from "../theme";
import { tap } from "../touch";
import type { PhoneProject } from "../wire";
import { words as t } from "../words";
import { ProjectTile } from "./Marks";
import { useTabBarSpace } from "./TabBar";

export type RailItem = { name: string; project: Pick<PhoneProject, "name" | "icon" | "hue">; waiting: boolean; working: boolean };

const WIDTH = 52;
const TILE = 36;
/** The corner of the one shown; the others are round. */
const CORNER = 12;

/** Squarer when it is the one shown, with a bar at its edge; a dot when a thread of it needs the operator, a short bar while one works. */
function RailButton(props: { label: string; on: boolean; waiting: boolean; working: boolean; children: ReactNode; onPress: () => void }) {
  const { c } = useTheme();
  const bar = props.on ? 26 : props.working ? 8 : 0;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={props.waiting ? `${props.label}, ${t.needsYou}` : props.label}
      accessibilityState={{ selected: props.on }}
      onPress={() => (tap(), props.onPress())}
      style={({ pressed }) => ({ width: WIDTH, height: TOUCH,alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
    >
      {bar > 0 ? <View style={{ position: "absolute", left: 0, width: 4, height: bar, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: props.on ? c.text : c.text3 }} /> : null}
      {props.children}
      {props.waiting ? <View style={{ position: "absolute", right: 4, bottom: 1, width: 14, height: 14, borderRadius: 8, backgroundColor: c.warning, borderWidth: 3, borderColor: c.bg }} /> : null}
    </Pressable>
  );
}

/** [picked]: the project shown alone, by name; null for all of them. */
export function Rail(props: { items: RailItem[]; picked: string | null; onPick: (name: string | null) => void }) {
  const { c } = useTheme();
  const foot = useTabBarSpace();
  const all = props.picked === null;
  return (
    <ScrollView accessibilityRole="tablist" showsVerticalScrollIndicator={false} style={{ flexGrow: 0, width: WIDTH, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: space.sm, paddingBottom: foot, gap: space.sm }}>
      <RailButton label={t.allThreads} on={all} waiting={false} working={false} onPress={() => props.onPick(null)}>
        <View style={{ width: TILE, height: TILE, borderRadius: all ? CORNER : TILE / 2, alignItems: "center", justifyContent: "center", backgroundColor: all ? c.accent : c.surface }}>
          <MessagesSquare size={17} color={all ? c.bg : c.text2} />
        </View>
      </RailButton>
      <View style={{ alignSelf: "center", width: 28, height: 2, borderRadius: 1, backgroundColor: c.border }} />
      {props.items.map((one) => (
        <RailButton key={one.name} label={t.showProject(one.name || t.noProject)} on={props.picked === one.name} waiting={one.waiting} working={one.working} onPress={() => props.onPick(one.name)}>
          <ProjectTile project={one.project} size={TILE} round={props.picked === one.name ? CORNER : TILE / 2} />
        </RailButton>
      ))}
    </ScrollView>
  );
}
