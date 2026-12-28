// A thread in the list. What the computer knows of a thread comes and goes (a
// new one has no branch, no diff, sometimes no model), so the row's shape
// never depends on it: a mark, a title and a time, always in the same places,
// then one line that runs together whatever is known and is never empty.
// Which facts show is still the computer's Settings > Sidebar > Thread rows.
import { CircleCheck, CircleDashed, CircleX, GitMerge, GitPullRequest, MessageSquare, Monitor, Moon, Pin } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, Text, View } from "react-native";

import { busy, watchWords } from "../going";
import { radius, space, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { PhoneThread, RowPart, Rows } from "../wire";
import { words as t } from "../words";
import { count, span } from "./ChatParts";
import { AgentMark } from "./Marks";
import { Spinner } from "./parts";

/** The list's one left column: a project's tile, a bot's face and an agent's mark all sit in it, so every name starts on one line. */
export const MARK_COLUMN = 24;
export const MARK_GAP = 10;
/** From a card's edge to what is in it. */
export const ROW_PAD = 12;

/** How long ago [iso] was, in the fewest letters; nothing when it is not known. */
export function ago(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return t.now;
  if (minutes < 60) return t.minutes(minutes);
  return minutes < 60 * 24 ? t.hours(Math.floor(minutes / 60)) : t.days(Math.floor(minutes / (60 * 24)));
}

const PAD = { compact: 8, comfortable: 11, roomy: 15 } as const;
const WAITS = new Set(["questions", "needsYou", "waiting", "conflicts"]);

/** How long something has run, to the minute: a row is not read by the second. */
const forHow = (ms: number): string => (ms < 3_600_000 ? t.minutes(Math.max(1, Math.floor(ms / 60_000))) : t.spanHours(Math.floor(ms / 3_600_000), Math.floor((ms % 3_600_000) / 60_000)));

/** What it says of itself, if anything. */
function stateOf(thread: PhoneThread, now: number): string {
  if (thread.waiting === "question") return t.asksQuestion;
  if (thread.waiting === "approval") return t.asksApproval;
  if (thread.waiting === "you") return thread.note || t.needsYou;
  if (thread.moving) return t.moveState[thread.moving.state](thread.moving.to);
  if (thread.watching) return t.rowGoing(watchWords(thread.watching), forHow(now - thread.watching.since));
  return thread.row?.state ? (t.rowState[thread.row.state.kind] ?? "") : "";
}

/** [project]: the project to name on it, where the list around it does not. [computer]: the computer to name on it, likewise. [note]: what the list it is in says of it, first. [depth]: how far under the thread it works for. [first] and [last] round the card it is part of. */
export function ThreadRow(props: { thread: PhoneThread; rows: Rows; now: number; project?: string; computer?: string; note?: string; depth: number; first: boolean; last: boolean; agentName: (id: string) => string; onOpen: () => void; onHold: () => void }) {
  const { c } = useTheme();
  const { thread, rows } = props;
  const row = thread.row ?? {};
  const kind = row.state?.kind;
  // What runs on is not waiting, whatever its row last said; a move that stopped part way is.
  const waits = !!thread.waiting || thread.moving?.state === "failed" || (!busy(thread) && WAITS.has(kind ?? ""));
  const going = thread.moving !== undefined || thread.watching !== undefined;
  const working = (busy(thread) || thread.moving?.state === "moving") && !waits;
  const shows = (part: RowPart) => rows.lines.some((line) => line.start.includes(part) || line.end.includes(part));

  const state = stateOf(thread, props.now);
  const colour = waits ? c.warning : going ? c.accent : kind === "ready" ? c.success : kind === "merged" ? c.accent : c.text3;
  const facts = [
    props.note ? { words: props.note } : null,
    state && (waits || going || shows("state")) ? { words: state, colour } : null,
    props.project ? { words: props.project } : null,
    row.repo && shows("repo") ? { words: row.moreRepos ? t.rowMoreRepos(row.repo, row.moreRepos) : row.repo } : null,
    row.model && shows("model") ? { words: row.model } : null,
    row.workedMs && shows("time") ? { words: span(row.workedMs) } : null,
    row.branch && shows("branch") ? { words: row.branch } : null,
    thread.group ? { words: thread.group } : null,
  ].filter((one) => one !== null);
  // Nothing known yet: what it runs on, else how it stands. The line is never blank.
  if (facts.length === 0) facts.push({ words: row.model || (row.provider ? props.agentName(row.provider) : working ? t.teamState.working! : row.asleep ? t.rowAsleep : t.teamState.idle!) });

  const Ci = row.ci === "failed" ? CircleX : row.ci === "passed" ? CircleCheck : CircleDashed;
  const Request = row.request?.merged ? GitMerge : GitPullRequest;
  const small = { color: c.text3, fontSize: type.tiny, fontVariant: ["tabular-nums" as const] };
  const tinted = rows.fill === "tone" && waits;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onOpen}
      onLongPress={() => (tap(), props.onHold())}
      delayLongPress={320}
      style={({ pressed }) => ({
        backgroundColor: pressed ? c.overlay : c.surface,
        borderTopLeftRadius: props.first ? radius.xl : 0,
        borderTopRightRadius: props.first ? radius.xl : 0,
        borderBottomLeftRadius: props.last ? radius.xl : 0,
        borderBottomRightRadius: props.last ? radius.xl : 0,
        overflow: "hidden",
      })}
    >
      <View style={{ flexDirection: "row", gap: MARK_GAP, paddingLeft: ROW_PAD + Math.min(props.depth, 3) * 16, backgroundColor: tinted ? c.warningSubtle : "transparent" }}>
        <View style={{ width: MARK_COLUMN, alignItems: "center", paddingTop: PAD[rows.density] + 1 }}>{row.provider ? <AgentMark id={row.provider} size={18} /> : <MessageSquare size={16} color={c.textOff} />}</View>
        <View style={{ flex: 1, gap: 3, paddingVertical: PAD[rows.density], paddingRight: ROW_PAD, borderTopWidth: props.first ? 0 : 1, borderTopColor: c.border }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base, lineHeight: 20, fontWeight: "600" }}>
              {thread.title || t.untitled}
            </Text>
            {thread.pinned ? <Pin size={12} color={c.success} /> : null}
            <Text style={{ ...small, color: c.textOff }}>{ago(thread.at, props.now)}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 18 }}>
            {props.computer ? (
              <View style={{ maxWidth: 110, flexDirection: "row", alignItems: "center", gap: 4, height: 18, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: c.raised }}>
                <Monitor size={11} color={c.text2} />
                <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text2, fontSize: 11, lineHeight: 15, fontWeight: "600" }}>
                  {props.computer}
                </Text>
              </View>
            ) : null}
            <Text numberOfLines={1} style={{ flex: 1, color: c.text3, fontSize: type.small, lineHeight: 18 }}>
              {facts.map((one, at) => (
                <Fragment key={at}>
                  {at > 0 ? <Text style={{ color: c.textOff }}>{"  ·  "}</Text> : null}
                  <Text style={"colour" in one ? { color: one.colour, fontWeight: waits ? "600" : "500" } : undefined}>{one.words}</Text>
                </Fragment>
              ))}
            </Text>
            {row.ticket && shows("ticket") && !props.computer ? (
              <Text numberOfLines={1} style={{ ...small, maxWidth: 90 }}>
                {row.ticket}
              </Text>
            ) : null}
            {row.request && shows("request") ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <Request size={12} color={row.request.merged ? c.accent : c.text3} />
                <Text style={{ ...small, color: row.request.merged ? c.accent : c.text3 }}>{row.request.label}</Text>
              </View>
            ) : null}
            {row.diff && shows("diff") && (row.diff.added > 0 || row.diff.removed > 0) ? (
              <Text numberOfLines={1} style={{ ...small, flexShrink: 0 }}>
                <Text style={{ color: c.success }}>+{count(row.diff.added)}</Text>
                <Text style={{ color: c.danger }}> −{count(row.diff.removed)}</Text>
              </Text>
            ) : null}
            {row.ci && shows("ci") ? <Ci size={13} color={row.ci === "failed" ? c.danger : row.ci === "passed" ? c.success : c.warning} /> : null}
            {waits ? (
              <View accessibilityLabel={t.needsYou} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.warning }} />
            ) : working ? (
              <Spinner label={t.working} />
            ) : row.asleep && shows("agentState") ? (
              <Moon accessibilityLabel={t.rowAsleep} size={12} color={c.textOff} />
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}
