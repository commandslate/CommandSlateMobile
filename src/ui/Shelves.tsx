// What is out of the thread list, at its foot as the desktop's sidebar has it:
// a bar each for Snoozed and Tidied away, drawn only while something is on
// that shelf, then the Archive's, which is always there.
import { AlarmClock, Archive as ArchiveIcon, ArchiveRestore, BrushCleaning, ChevronDown, ChevronRight } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Archived } from "../wire";
import { words as t } from "../words";
import { MARK_COLUMN, MARK_GAP, ROW_PAD } from "./ThreadRow";

export type Shelf = "snoozed" | "tidied" | "archive";

/** How many archived threads show at first, and how many each press adds. */
const PAGE = 30;
const DAY = 24 * 60 * 60 * 1000;
const WHENS = ["today", "yesterday", "week", "month", "older"] as const;

const ICONS = { snoozed: AlarmClock, tidied: BrushCleaning, archive: ArchiveIcon };

/** "17:15" today, "tomorrow at 09:00", "Monday at 09:00" within the week, else "4 Jan at 09:00". */
export function wakeTime(until: number, now: number): string {
  const at = new Date(until);
  const today = new Date(now);
  const time = at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const inDays = (days: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  if (at < inDays(1)) return time;
  if (at < inDays(2)) return t.tomorrowAt(time);
  return t.dayAt(at.toLocaleDateString([], at < inDays(7) ? { weekday: "long" } : { day: "numeric", month: "short" }), time);
}

/** Which group an archive time falls in, counted in whole local days back from [now]. */
function whenOf(iso: string, now: number): (typeof WHENS)[number] {
  const at = Date.parse(iso);
  const today = new Date(now);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (Number.isNaN(at)) return "older";
  if (at >= midnight) return "today";
  if (at >= midnight - DAY) return "yesterday";
  if (at >= midnight - 6 * DAY) return "week";
  return at >= midnight - 29 * DAY ? "month" : "older";
}

/** A shelf's bar: its name, how many threads are on it, and a press to open it. [note]: what to know while it is shut. */
export function ShelfBar(props: { shelf: Shelf; count?: number; open: boolean; note?: string; onToggle: () => void }) {
  const { c } = useTheme();
  const Icon = ICONS[props.shelf];
  const Chevron = props.open ? ChevronDown : ChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: props.open }}
      onPress={() => (tap(), props.onToggle())}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: MARK_GAP, minHeight: TOUCH + 4, marginTop: space.md, paddingHorizontal: ROW_PAD, borderRadius: radius.lg, backgroundColor: pressed ? c.raised : "transparent" })}
    >
      <View style={{ width: MARK_COLUMN, alignItems: "center" }}>
        <Icon size={16} color={c.text3} />
      </View>
      <Text style={{ color: c.text2, fontSize: type.base, fontWeight: "600" }}>{t.shelf[props.shelf]}</Text>
      {props.count === undefined ? null : <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{props.count}</Text>}
      <Text numberOfLines={1} style={{ flex: 1, textAlign: "right", color: c.text3, fontSize: type.tiny }}>
        {props.open ? "" : props.note}
      </Text>
      <Chevron size={14} color={c.text3} />
    </Pressable>
  );
}

/** The archived threads that [keeps], by when they were archived, each with a way back to the list. [listed] changes as threads come and go, and has them read again. */
export function ArchiveFold(props: { open: boolean; now: number; listed: string; keeps: (one: Archived) => boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const { ask, offline, engine } = useSession();
  const [all, setAll] = useState<Archived[] | null>(null);
  const [failed, setFailed] = useState<"read" | "back" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const there = engine && !offline;
  useEffect(() => {
    if (!there) return;
    let live = true;
    ask({ verb: "archived" }).then(
      (done) => live && (setAll(done.archived ?? []), setFailed(null)),
      () => live && setFailed("read"),
    );
    return () => {
      live = false;
    };
  }, [ask, there, props.listed]);
  const restore = (thread: string) => {
    setBusy(thread);
    setFailed(null);
    ask({ verb: "restore", thread })
      .then((done) => setAll(done.archived ?? []), () => setFailed("back"))
      .finally(() => setBusy(null));
  };
  const found = (all ?? []).filter(props.keeps);
  const page = found.slice(0, limit);
  const quiet = { color: c.text3, fontSize: type.small, lineHeight: 20, paddingHorizontal: ROW_PAD, paddingVertical: space.md };
  return (
    <View>
      <ShelfBar shelf="archive" count={all ? found.length : undefined} open={props.open} onToggle={props.onToggle} />
      {!props.open ? null : (
        <View>
          {failed ? <Text style={{ ...quiet, color: c.danger }}>{failed === "read" ? t.archiveFailed : t.archiveBackFailed}</Text> : null}
          {!all ? failed ? null : <ActivityIndicator color={c.text3} style={{ padding: space.xl }} /> : found.length === 0 ? <Text style={quiet}>{all.length === 0 ? t.archiveEmpty : t.archiveNoneHere}</Text> : null}
          {WHENS.map((when) => {
            const its = page.filter((one) => whenOf(one.at, props.now) === when);
            if (its.length === 0) return null;
            return (
              <View key={when}>
                <Text accessibilityRole="header" style={{ color: c.text3, fontSize: type.tiny, fontWeight: "600", paddingHorizontal: ROW_PAD, paddingTop: space.md, paddingBottom: space.sm }}>{t.archiveWhen[when]}</Text>
                <View style={{ backgroundColor: c.surface, borderRadius: radius.xl, overflow: "hidden" }}>
                  {its.map((one, index) => (
                    <View key={one.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH + 12, paddingHorizontal: ROW_PAD, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.border }}>
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: "500" }}>{one.title || t.untitled}</Text>
                        <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.small }}>{[one.space || t.noProject, ...(one.computer ? [one.computer] : [])].join("  ·  ")}</Text>
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel={t.archiveBackNamed(one.title || t.untitled)} disabled={busy !== null} hitSlop={6} onPress={() => (tap(), restore(one.id))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 34, paddingHorizontal: space.lg, borderRadius: radius.lg, backgroundColor: pressed ? c.border : c.raised, opacity: busy !== null && busy !== one.id ? 0.5 : 1 })}>
                        {busy === one.id ? <ActivityIndicator size="small" color={c.text3} /> : <ArchiveRestore size={15} color={c.text2} />}
                        <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.archiveBack}</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
          {found.length > limit ? (
            <Pressable accessibilityRole="button" onPress={() => setLimit(limit + PAGE)} style={{ minHeight: TOUCH, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: c.text2, fontSize: type.small, fontWeight: "600" }}>{t.archiveMore(Math.min(found.length - limit, PAGE))}</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}
