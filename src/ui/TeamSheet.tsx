// The team: each teammate with how it stands, and its chat with the operator.
import { ChevronRight, CircleUser, Plus, Users } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { NotDone } from "../client";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Act, Mate, MateChat } from "../wire";
import { ApprovalCard } from "./Asks";
import { ProposalCard } from "./ProposalCard";
import { MateHome } from "./MateHome";
import { AccountSheet } from "./AccountSheet";
import { words as t } from "../words";
import { hueColour } from "../face";
import { Face } from "./Face";
import { AgentMark } from "./Marks";
import { MateForm } from "./MateForm";
import { Timeline } from "./Timeline";
import { Button } from "./parts";
import { Composer } from "./Composer";
import { Sheet } from "./Sheet";

const roleName = (mate: Mate) => (mate.role ? (t.teamRoles[mate.role]?.name ?? mate.role) : "");

/** An empty chat: the teammate's face large on a glow of its own colour, its name, what its role is for and what it runs on. */
function Intro(props: { mate: Mate }) {
  const { c } = useTheme();
  const { mate } = props;
  const blurb = mate.role ? t.teamRoles[mate.role]?.blurb : "";
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.xxl }}>
      <View style={{ width: 168, height: 168, borderRadius: 84, alignItems: "center", justifyContent: "center", backgroundColor: `${hueColour(mate.hue)}22` }}>
        <Face face={mate.face} hue={mate.hue} size={112} state={mate.state} />
      </View>
      <Text style={{ color: c.text, fontSize: type.headline, fontWeight: "700" }}>{mate.name}</Text>
      {mate.role ? <Text style={{ color: hueColour(mate.hue), fontSize: type.small, fontWeight: "600" }}>{roleName(mate)}</Text> : null}
      {blurb ? <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 22, textAlign: "center" }}>{blurb}</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, height: 30, paddingHorizontal: space.lg, borderRadius: 15, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
        <AgentMark id={mate.agent} size={14} />
        <Text style={{ color: c.text2, fontSize: type.small, fontWeight: "600" }}>{mate.model ?? mate.agent}</Text>
      </View>
      <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center" }}>{t.teamIntroHint}</Text>
    </View>
  );
}

/** No teammates yet: three faces, and what a team is for. */
function NoTeam() {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: "center", gap: space.lg, padding: space.xxl, paddingTop: space.xxl * 2 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        <Face face={{ body: "ghost", tone: "vivid", eyes: "dot" }} hue={3} size={56} />
        <Face face={{ body: "squircle", tone: "dark", eyes: "oval", top: "antenna", cheeks: "blush" }} hue={0} size={84} />
        <Face face={{ body: "sphere", tone: "light", eyes: "arc", top: "sprout" }} hue={6} size={56} />
      </View>
      <Text style={{ color: c.text, fontSize: type.headline, fontWeight: "700", textAlign: "center" }}>{t.teamEmptyTitle}</Text>
      <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 22, textAlign: "center" }}>{t.teamEmptyBody}</Text>
    </View>
  );
}

// The two a teammate's chat takes on every agent; its skills stay on the computer.
const MATE_COMMANDS = ["deep-dive", "brainstorm"];

export function TeamSheet(props: { onClose: () => void; space?: string | null; project?: string; first?: string; onThread?: (thread: string) => void }) {
  const { c } = useTheme();
  const { ask, agents, threads } = useSession();
  // What its chat offers, kept from the open: a poll brings messages alone.
  const [commands, setCommands] = useState<string[]>(MATE_COMMANDS);
  const [clearing, setClearing] = useState(false);
  const [page, setPage] = useState<"chat" | "home">("chat");
  const [account, setAccount] = useState(false);
  const [team, setTeam] = useState<Mate[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(props.first ?? null);
  const [form, setForm] = useState<"new" | "edit" | null>(null);
  // In a project, its own team alone.
  const mine = team && props.space != null ? team.filter((one) => one.space === props.space) : team;
  const [chat, setChat] = useState<MateChat | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    ask({ verb: "team" }).then((done) => setTeam(done.team ?? []), () => setFailed(true));
  }, [ask]);
  const read = useCallback(() => {
    if (!open) return;
    ask({ verb: "mate", mate: open }).then((done) => done.mate && (setChat(done.mate), done.mate.commands && setCommands(done.mate.commands)), () => undefined);
  }, [ask, open]);
  useEffect(() => {
    setChat(null);
    read();
  }, [read]);
  // A reply comes as it is written.
  const working = chat?.working === true;
  // Slower at rest, so a turn an automation or the computer starts still shows.
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(read, working ? 2_000 : 8_000);
    return () => clearInterval(timer);
  }, [open, working, read]);
  // The list follows new words only while the reader is at its end.
  const atEnd = useRef(true);
  const fetchShown = useCallback((message: string) => (open ? ask({ verb: "mateShown", mate: open, message }).then((done) => done.shown ?? null, () => null) : Promise.resolve(null)), [ask, open]);

  const mate = team?.find((one) => one.id === open);
  const act = async (verb: "mateStop") => {
    if (!open) return;
    setSaid(null);
    try {
      const done = await ask({ verb, mate: open });
      if (done.mate) setChat(done.mate);
    } catch (error) {
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
    }
  };
  /** An answer to what the chat waits on; the chat it leaves replaces the one shown. */
  const put = async (asked: Extract<Act, { verb: "mateApprove" | "mateProposal" }>): Promise<boolean> => {
    setSaid(null);
    try {
      const done = await ask(asked);
      if (done.mate) setChat(done.mate);
      return true;
    } catch (error) {
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
      return false;
    }
  };
  /** Sends words, with any pictures, as the operator's turn; false keeps the draft. */
  const say = async (words: string, photos?: string[], refs?: string[]): Promise<boolean> => {
    if (!open) return false;
    setSaid(null);
    try {
      const done = await ask({ verb: "mateSay", mate: open, text: words, ...(photos ? { photos } : {}), ...(refs ? { refs } : {}) });
      if (done.mate) setChat({ ...done.mate, working: true });
      atEnd.current = true;
      return true;
    } catch (error) {
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
      return false;
    }
  };

  return (
    <Sheet tall flush onClose={props.onClose} title={form === "new" ? t.mateNew : (mate?.name ?? (props.space ? t.teamOf(props.space) : t.team))} subtitle={mate ? roleName(mate) || t.teamMate : undefined} lead={mate ? <Face face={mate.face} hue={mate.hue} size={30} state={mate.state} /> : <Users size={18} color={c.text2} />} trail={form ? undefined : open ? <View style={{ flexDirection: "row" }}><Button kind="quiet" label={clearing ? t.mateClearSure : t.mateClear} onPress={() => (clearing ? (setClearing(false), void ask({ verb: "mateClear", mate: open }).then((done) => done.mate && setChat(done.mate), () => undefined)) : setClearing(true))} /><Button kind="quiet" label={t.mateEdit} onPress={() => setForm("edit")} /><Button kind="quiet" label={t.teamAll} onPress={() => setOpen(null)} /></View> : undefined}>
      {form ? (
        <MateForm mate={form === "edit" ? mate : undefined} project={props.project} onCancel={() => setForm(null)} onDone={(next) => (setTeam(next), setForm(null), next.some((one) => one.id === open) || setOpen(null))} />
      ) : !open ? (
        <ScrollView>
          {failed ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl }}>{t.teamFailed}</Text> : !team ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
          {mine && mine.length === 0 ? <NoTeam /> : null}
          {(mine ?? []).map((one) => (
            <Pressable key={one.id} accessibilityRole="button" onPress={() => (tap(), setOpen(one.id))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 16, paddingHorizontal: space.xl, backgroundColor: pressed ? c.raised : "transparent", borderBottomWidth: 1, borderBottomColor: c.border })}>
              <Face face={one.face} hue={one.hue} size={46} state={one.state} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.base, fontWeight: "600" }}>{one.name}</Text>
                  <AgentMark id={one.agent} size={13} />
                </View>
                <Text numberOfLines={1} style={{ color: one.state === "needsYou" ? c.warning : one.state === "error" ? c.danger : c.text3, fontSize: type.tiny }}>{[t.teamState[one.state], one.caption || roleName(one), one.space].filter(Boolean).join("  ·  ")}</Text>
              </View>
              {one.state === "working" ? <ActivityIndicator size="small" color={c.warning} /> : <ChevronRight size={16} color={c.textOff} />}
            </Pressable>
          ))}
          {mine ? (
            <View style={{ padding: space.xl, gap: space.md }}>
              <Button icon={<Plus size={16} color={c.onAccent} />} label={t.mateAdd} disabled={!props.project} onPress={() => setForm("new")} />
              {!props.project ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center" }}>{t.teamPickProject}</Text> : null}
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.md, marginTop: space.md }}>
          <View style={{ flexDirection: "row", padding: 3, borderRadius: radius.pill, backgroundColor: c.list, borderWidth: 1, borderColor: c.border }}>
            {(["chat", "home"] as const).map((one) => (
              <Pressable key={one} accessibilityRole="tab" accessibilityState={{ selected: page === one }} onPress={() => (tap(), setPage(one))} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, height: 30, paddingHorizontal: space.xl, borderRadius: radius.pill, backgroundColor: page === one ? c.raised : "transparent" }}>
                <Text style={{ color: page === one ? c.text : c.text3, fontSize: type.small, fontWeight: "600" }}>{one === "chat" ? t.mateChatTab : t.mateHomeTab}</Text>
                {one === "home" && mate?.waiting ? <Text style={{ color: c.warning, fontSize: type.tiny, fontWeight: "700" }}>{mate.waiting}</Text> : null}
              </Pressable>
            ))}
          </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t.account} hitSlop={6} onPress={() => (tap(), setAccount(true))} style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.list })}>
              <CircleUser size={17} color={c.text2} />
            </Pressable>
          </View>
          {account && open ? <AccountSheet mate={open} agent={mate?.agent} onClose={() => setAccount(false)} /> : null}
          {page === "home" && mate ? <MateHome mate={mate} chat={chat} onChat={() => setPage("chat")} onThread={props.onThread} /> : null}
          <View style={{ flex: 1, display: page === "home" ? "none" : "flex" }}>
          {/* From nothing up, not from its words down: it, and never the box under it, gives way. */}
          <ScrollView ref={list} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" scrollEventThrottle={64} onScroll={({ nativeEvent: e }) => (atEnd.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 80)} onContentSizeChange={() => atEnd.current && list.current?.scrollToEnd({ animated: false })} onLayout={() => atEnd.current && list.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ padding: space.xl, gap: space.lg, flexGrow: 1 }}>
            {!chat ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : chat.messages.length === 0 && mate ? <Intro mate={mate} /> : null}
            {chat && chat.messages.length > 0 ? <Timeline messages={chat.messages} working={working} workflowRuns={chat.workflowRuns} fetchShown={fetchShown} /> : working ? <ActivityIndicator size="small" color={c.text3} style={{ alignSelf: "flex-start" }} /> : null}
            {/* What it waits on goes with the words, as in a thread: beside the box, a tall one pushed Send off a small screen. */}
            {chat?.approvals?.[0] ? <ApprovalCard key={chat.approvals[0].requestId} approval={chat.approvals[0]} more={chat.approvals.length - 1} away={false} onAnswer={(allow) => put({ verb: "mateApprove", mate: open, requestId: chat.approvals![0]!.requestId, allow })} /> : null}
            {chat?.proposal ? <ProposalCard key={chat.proposal.id} proposal={chat.proposal} onStart={(edits) => put({ verb: "mateProposal", mate: open, proposal: chat.proposal!.id, start: true, ...(edits ?? {}) }).then((ok) => void (ok && setSaid(t.proposalStarted)))} onDismiss={() => put({ verb: "mateProposal", mate: open, proposal: chat.proposal!.id, start: false }).then(() => undefined)} /> : null}
          </ScrollView>
          {chat?.drafting !== undefined && !chat.proposal ? <Text style={{ color: c.text3, fontSize: type.small, paddingHorizontal: space.xl, paddingBottom: space.sm }}>{t.proposalDrafting(chat.drafting)}</Text> : null}
          {said ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.tiny, paddingHorizontal: space.xl, paddingBottom: space.sm }}>{said}</Text> : null}
          <Composer
            bare
            thread={`mate:${open}`}
            placeholder={t.teamSay(mate?.name ?? "")}
            working={working}
            away={false}
            commands={commands}
            others={mate ? (threads ?? []).filter((one) => one.space === mate.space) : []}
            tuning={mate && agents.some((one) => one.id === mate.agent) ? { agents, agent: mate.agent, model: mate.model || undefined, effort: mate.effort || undefined, pickAgent: false, noBoost: true, access: chat?.access } : undefined}
            onTune={(pick) => pick.access ? void ask({ verb: "mateAccess", mate: open, access: pick.access }).then((done) => setChat((was) => (was ? { ...was, access: done.mate?.access ?? was.access } : was)), (error) => setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown)) : void ask({ verb: "mateTune", mate: open, ...(pick.agent ? { agent: pick.agent } : {}), ...(pick.model ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}) }).then((done) => done.team && setTeam(done.team), (error) => setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown))}
            onPhoto={(data) => ask({ verb: "photo", data }).then((done) => done.photo ?? null, () => null)}
            onSend={(reply) => say(reply.text, reply.photos, reply.refs)}
            onStop={() => void act("mateStop")}
          />
          </View>
        </View>
      )}
    </Sheet>
  );
}
