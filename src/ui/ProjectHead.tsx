// What stands over a project's threads in the list, as the desktop's sidebar
// has it: the project's own line, then its bots under a quiet bar that folds
// them away.
import { ChevronDown, ChevronRight, Plus } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { hueColour } from "../face";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Mate, PhoneProject } from "../wire";
import { words as t } from "../words";
import { Face } from "./Face";
import { AgentMark, ProjectTile } from "./Marks";
import { Spinner } from "./parts";
import { MARK_COLUMN, MARK_GAP, ROW_PAD } from "./ThreadRow";

/** A face's art fills about 72% of its box, so this size draws it as wide as the marks' column. */
const FACE = 34;
/** A heading's height; its hit slop makes up the rest of a thumb. */
const LINE = 36;

/** A project's line: a press folds its threads, and the + starts one in it. */
export function ProjectHead(props: { project: Pick<PhoneProject, "name" | "icon" | "hue">; title: string; count: number; open: boolean; onToggle: () => void; onNew?: () => void }) {
  const { c } = useTheme();
  const Chevron = props.open ? ChevronDown : ChevronRight;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginTop: space.md }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: props.open }}
        hitSlop={{ top: 4, bottom: 4 }}
        onPress={props.onToggle}
        style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: MARK_GAP, minHeight: LINE, paddingLeft: ROW_PAD, borderRadius: radius.lg, backgroundColor: pressed ? c.raised : "transparent" })}
      >
        <View style={{ width: MARK_COLUMN, alignItems: "center" }}>
          <ProjectTile project={props.project} size={18} />
        </View>
        <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, color: c.text2, fontSize: type.small, fontWeight: "600" }}>
          {props.title}
        </Text>
        <Chevron size={14} color={c.text3} />
        <View style={{ flex: 1 }} />
        {props.open || props.count === 0 ? null : <Text style={{ paddingRight: ROW_PAD, color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{props.count}</Text>}
      </Pressable>
      {props.onNew ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t.newThreadIn(props.title)} hitSlop={{ top: 4, bottom: 4 }} onPress={props.onNew} style={({ pressed }) => ({ width: TOUCH, height: LINE, alignItems: "flex-end", justifyContent: "center", paddingRight: ROW_PAD, opacity: pressed ? 0.6 : 1 })}>
          <Plus size={16} color={c.text3} />
        </Pressable>
      ) : null}
    </View>
  );
}

const waits = (mate: Mate) => mate.state === "needsYou" || mate.state === "error";

/** A project's bots, at the top of its card: how many, how many of them need the operator (said folded or not), and the bots while open. [under]: what sits under a bot's row, such as the threads it started. */
export function BotsFold(props: { mates: Mate[]; open: boolean; last: boolean; agentName: (id: string) => string; onToggle: () => void; onOpen: (mate: Mate) => void; under?: (mate: Mate) => ReactNode }) {
  const { c } = useTheme();
  const waiting = props.mates.filter(waits).length;
  const Chevron = props.open ? ChevronDown : ChevronRight;
  if (props.mates.length === 0) return null;
  return (
    <View style={{ backgroundColor: c.surface, overflow: "hidden", borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderBottomLeftRadius: props.last ? radius.xl : 0, borderBottomRightRadius: props.last ? radius.xl : 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: props.open }}
        hitSlop={{ top: 4, bottom: 4 }}
        onPress={props.onToggle}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm + 2, height: 32, paddingHorizontal: ROW_PAD, backgroundColor: pressed ? c.overlay : "transparent" })}
      >
        <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "600" }}>{t.teamFold}</Text>
        <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{props.mates.length}</Text>
        {waiting > 0 ? (
          <Text accessibilityLabel={t.teamWaiting(waiting)} style={{ minWidth: 18, paddingHorizontal: 5, borderRadius: radius.md, overflow: "hidden", textAlign: "center", color: c.warning, backgroundColor: c.warningSubtle, fontSize: type.tiny, fontWeight: "600" }}>
            {waiting}
          </Text>
        ) : null}
        <View style={{ flex: 1 }} />
        <Chevron size={14} color={c.text3} />
      </Pressable>
      {props.open
        ? props.mates.map((mate) => (
            <View key={mate.id}>
              <BotRow mate={mate} model={mate.model ?? props.agentName(mate.agent)} onOpen={() => (tap(), props.onOpen(mate))} />
              {props.under?.(mate)}
            </View>
          ))
        : null}
    </View>
  );
}

/** One bot on two lines: its name and role, then what it is doing and what it runs on. */
function BotRow(props: { mate: Mate; model: string; onOpen: () => void }) {
  const { c } = useTheme();
  const { mate } = props;
  const role = mate.role ? (t.teamRoles[mate.role]?.name ?? mate.role) : "";
  const hue = hueColour(mate.hue);
  const light = waits(mate) ? (mate.state === "error" ? c.danger : c.warning) : mate.state === "newReply" ? c.accent : null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onOpen}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: MARK_GAP - 5, minHeight: TOUCH, paddingBottom: 4, paddingLeft: ROW_PAD - 5, paddingRight: ROW_PAD, backgroundColor: pressed ? c.overlay : "transparent" })}
    >
      <Face face={mate.face} hue={mate.hue} size={FACE} state={mate.state} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.row, fontWeight: "600" }}>
            {mate.name}
          </Text>
          {mate.waiting ? <Text style={{ color: c.warning, fontSize: type.tiny, fontWeight: "700" }}>{t.mateWaiting(mate.waiting)}</Text> : null}
          {/* A bot named for its role has said it already. */}
          {role && role !== mate.name ? (
            <View style={{ paddingHorizontal: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: `${hue}4d`, backgroundColor: `${hue}2e` }}>
              <Text style={{ color: c.text2, fontSize: 11, lineHeight: 15, fontWeight: "600" }}>{role}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          {mate.caption ? (
            <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny }}>
              {`${mate.caption}  ·`}
            </Text>
          ) : null}
          <AgentMark id={mate.agent} size={11} />
          <Text numberOfLines={1} style={{ flexShrink: mate.caption ? 0 : 1, color: c.text3, fontSize: type.tiny }}>
            {props.model}
          </Text>
        </View>
      </View>
      {mate.state === "working" ? <Spinner label={t.teamState.working ?? ""} /> : light ? <View accessibilityLabel={t.teamState[mate.state]} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: light }} /> : null}
    </Pressable>
  );
}
