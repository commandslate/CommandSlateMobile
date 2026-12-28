import { Archive, ArrowDown, CircleUser, ChevronDown, ChevronLeft, ChevronRight, Ellipsis, Folder, GitBranch, GitPullRequest, MessagesSquare, Monitor, MonitorUp, Pin, PinOff, Sparkles, AlarmClock, AlarmClockOff, Check, FolderTree, Inbox, X, SquareTerminal, Workflow, FileDiff, Pencil } from "lucide-react-native";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Animated, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { begunOf, forgetBegun } from "../begun";
import { NotDone } from "../client";
import { remember, seenChats, seenTuning } from "../kept";
import { useSession } from "../session";
import { tap } from "../touch";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { ApprovalCard, QuestionCard } from "../ui/Asks";
import { GoalBar, LimitCard, count, span } from "../ui/ChatParts";
import { goingOn, settled } from "../going";
import { LiveStrip } from "../ui/LiveStrip";
import { MoveBar } from "../ui/MoveBar";
import { MoveSheet } from "../ui/MoveSheet";
import { RepoBar } from "../ui/RepoBar";
import { RunBar } from "../ui/RunBar";
import { AccountSheet } from "../ui/AccountSheet";
import { ChecksSheet } from "../ui/ChecksSheet";
import { RequestsSheet } from "../ui/RequestsSheet";
import { SidesSheet } from "../ui/SidesSheet";
import { TerminalsSheet } from "../ui/TerminalsSheet";
import { FilesSheet } from "../ui/FilesSheet";
import { GitSheet } from "../ui/GitSheet";
import { Sheet, SheetGroup, SheetRow } from "../ui/Sheet";
import { Starting } from "../ui/Starting";
import { Timeline } from "../ui/Timeline";
import { Composer } from "../ui/Composer";
import { AgentMark } from "../ui/Marks";
import { Banner, Button, Mark, Skeleton } from "../ui/parts";
import type { Act, Group, Moving, PhoneTuning } from "../wire";
import { words as t } from "../words";

/** What can be done to the thread itself: a sheet from the foot of the screen, then a box for a new name or a yes to archiving. */
/** One thing a thread opens, in the menu's grid: four to a row. */
function Tile(props: { icon: ReactNode; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ width: "25%", padding: space.sm / 2 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={props.label} onPress={() => (tap(), props.onPress())} style={({ pressed }) => ({ height: 72, alignItems: "center", justifyContent: "center", gap: 6, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
        {props.icon}
        <Text numberOfLines={1} style={{ color: c.text2, fontSize: 11, fontWeight: "600", paddingHorizontal: 4 }}>{props.label}</Text>
      </Pressable>
    </View>
  );
}

function ThreadMenu(props: { title: string; onClose: () => void; onChanges: () => void; onGit: () => void; onFiles: () => void; onChecks: () => void; onPrs: () => void; onSides: () => void; onTerms: () => void; onAccount: () => void; onRetitle: () => void; /** Absent where there is no other computer to go to. */ onMove?: () => void; computer?: string; pinned: boolean; onPin: () => void; thread: string; away?: "snoozed" | "tidied"; onRename: (title: string) => void; onArchive: () => void }) {
  const { c } = useTheme();
  const [step, setStep] = useState<"menu" | "title" | "away" | "rename" | "archive" | "snooze" | "group">("menu");
  const { ask } = useSession();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const put = (act: Act) => void ask(act).then(props.onClose, props.onClose);
  useEffect(() => {
    if (step === "group") ask({ verb: "groups", thread: props.thread }).then((done) => setGroups(done.groups ?? []), () => setGroups([]));
  }, [step, ask, props.thread]);
  const [title, setTitle] = useState(props.title);
  return (
    <Sheet onClose={props.onClose} title={step === "rename" ? t.renameTitle : step === "archive" ? t.archive : step === "snooze" ? t.snooze : step === "group" ? t.groupMove : step === "away" ? t.organise : step === "title" ? t.rename : props.title || t.untitled}>
      {step === "snooze" ? (
        <SheetGroup>
          {props.away === "snoozed" ? <SheetRow first icon={<AlarmClockOff size={17} color={c.text2} />} label={t.snoozeWake} onPress={() => put({ verb: "snooze", thread: props.thread, hours: 0 })} /> : null}
          {([1, 3, 24, 72, 168] as const).map((hours, index) => (
            <SheetRow key={hours} first={index === 0 && props.away !== "snoozed"} icon={<AlarmClock size={17} color={c.text2} />} label={t.snoozeFor[hours]!} onPress={() => put({ verb: "snooze", thread: props.thread, hours })} />
          ))}
        </SheetGroup>
      ) : step === "group" ? (
        !groups ? <ActivityIndicator color={c.text3} style={{ padding: space.xxl }} /> : groups.length === 0 ? <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22, textAlign: "center", padding: space.xl }}>{t.groupsEmpty}</Text> : (
          <SheetGroup>
            {groups.map((one, index) => (
              <SheetRow key={one.id} first={index === 0} icon={<FolderTree size={17} color={c.text2} />} label={one.name} end={one.on ? <Check size={16} color={c.accent} /> : undefined} onPress={() => put({ verb: "group", thread: props.thread, group: one.id })} />
            ))}
            {groups.some((one) => one.on) ? <SheetRow icon={<X size={17} color={c.text2} />} label={t.groupNone} onPress={() => put({ verb: "group", thread: props.thread })} /> : null}
          </SheetGroup>
        )
      ) : step === "menu" ? (
        <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false}>
          {/* What a thread opens, as tiles; what is done to it, as rows. */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -space.sm / 2, marginBottom: space.lg }}>
            <Tile icon={<FileDiff size={20} color={c.text} />} label={t.changesShort} onPress={props.onChanges} />
            <Tile icon={<Folder size={20} color={c.text} />} label={t.files} onPress={props.onFiles} />
            <Tile icon={<GitBranch size={20} color={c.text} />} label={t.git} onPress={props.onGit} />
            <Tile icon={<Workflow size={20} color={c.text} />} label={t.checks} onPress={props.onChecks} />
            <Tile icon={<GitPullRequest size={20} color={c.text} />} label={t.prsShort} onPress={props.onPrs} />
            <Tile icon={<SquareTerminal size={20} color={c.text} />} label={t.terms} onPress={props.onTerms} />
            <Tile icon={<MessagesSquare size={20} color={c.text} />} label={t.sides} onPress={props.onSides} />
            <Tile icon={<CircleUser size={20} color={c.text} />} label={t.account} onPress={props.onAccount} />
          </View>
        <SheetGroup>
          <SheetRow first icon={<Pencil size={17} color={c.text2} />} label={t.rename} end={<ChevronRight size={16} color={c.textOff} />} onPress={() => setStep("title")} />
          <SheetRow icon={props.pinned ? <PinOff size={17} color={c.text2} /> : <Pin size={17} color={c.text2} />} label={props.pinned ? t.unpin : t.pin} onPress={props.onPin} />
          <SheetRow icon={<Inbox size={17} color={c.text2} />} label={t.organise} detail={t.organiseAbout} end={<ChevronRight size={16} color={c.textOff} />} onPress={() => setStep("away")} />
          {props.onMove ? <SheetRow icon={<MonitorUp size={17} color={c.text2} />} label={t.move} detail={props.computer ? t.runsOn(props.computer) : t.moveAbout} end={<ChevronRight size={16} color={c.textOff} />} onPress={props.onMove} /> : null}
          <SheetRow danger icon={<Archive size={17} color={c.danger} />} label={t.archive} onPress={() => setStep("archive")} />
        </SheetGroup>
        </ScrollView>
      ) : step === "title" ? (
        <SheetGroup>
          <SheetRow first icon={<Pencil size={17} color={c.text2} />} label={t.renameType} onPress={() => setStep("rename")} />
          <SheetRow icon={<Sparkles size={17} color={c.text2} />} label={t.retitle} detail={t.retitleAbout} onPress={props.onRetitle} />
        </SheetGroup>
      ) : step === "away" ? (
        <SheetGroup>
          <SheetRow first icon={<AlarmClock size={17} color={c.text2} />} label={t.snooze} detail={t.snoozeAbout} end={<ChevronRight size={16} color={c.textOff} />} onPress={() => setStep("snooze")} />
          <SheetRow icon={<Inbox size={17} color={c.text2} />} label={props.away === "tidied" ? t.tidyBack : t.tidy} detail={props.away === "tidied" ? undefined : t.tidyAbout} onPress={() => put({ verb: "tidy", thread: props.thread, tidied: props.away !== "tidied" })} />
          <SheetRow icon={<FolderTree size={17} color={c.text2} />} label={t.groupMove} end={<ChevronRight size={16} color={c.textOff} />} onPress={() => setStep("group")} />
        </SheetGroup>
      ) : step === "rename" ? (
        <View style={{ gap: space.lg }}>
          <TextInput autoFocus value={title} onChangeText={setTitle} maxLength={200} accessibilityLabel={t.renameTitle} returnKeyType="done" onSubmitEditing={() => title.trim() && props.onRename(title.trim())} style={{ minHeight: TOUCH + 6, color: c.text, fontSize: type.base, backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: 14, paddingHorizontal: space.xl }} />
          <View style={{ flexDirection: "row", gap: space.md }}>
            <Button kind="plain" label={t.cancel} onPress={props.onClose} style={{ flex: 1 }} />
            <Button label={t.save} disabled={!title.trim() || title.trim() === props.title} onPress={() => props.onRename(title.trim())} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <View style={{ gap: space.xl }}>
          <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 22 }}>{t.archiveAsk}</Text>
          <View style={{ flexDirection: "row", gap: space.md }}>
            <Button kind="plain" label={t.cancel} onPress={props.onClose} style={{ flex: 1 }} />
            <Button label={t.archiveYes} onPress={props.onArchive} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </Sheet>
  );
}

/** One thread: what was said, what waits on the operator, and a reply. */
export function ChatScreen(props: { thread: string; onBack: () => void; onChanges: () => void }) {
  const { c } = useTheme();
  const { thread } = props;
  const session = useSession();
  const { look, demo } = session;
  useEffect(() => {
    look(thread);
    return () => look(null);
  }, [look, thread]);
  // The chat of the thread looked at before is not this one's.
  const live = session.chat?.threadId === thread ? session.chat : null;
  if (live) remember(seenChats, thread, live);
  // A thread opened before shows what it last held until the computer answers.
  const held = live ?? seenChats.get(thread) ?? null;
  const chat = useMemo(() => held && settled(held), [held]);
  // Just started from here, and nothing said in it yet: its agent is still on its way up.
  const [begun] = useState(() => begunOf(thread));
  const spoken = !!chat && (chat.messages.length > 0 || !!chat.question || !!chat.approvals?.length);
  const starting = spoken || session.gone ? undefined : begun;
  useEffect(() => {
    if (spoken) forgetBegun(thread);
  }, [spoken, thread]);
  const about = session.threads?.find((one) => one.id === thread);
  const away = session.offline || !session.engine;
  // In its first turn, on no repo yet: its agent is finding where the work belongs.
  const finding = !!about?.row && !about.row.repo && !!chat && !chat.more && chat.messages.filter((one) => one.kind === "user").length === 1 && !!session.projects.find((one) => one.name === about.space)?.repos?.length;
  // While it moves it leaves this list before its new id is heard, which is no reason to call it closed.
  const [left, setLeft] = useState<Moving | null>(null);
  if (about && left !== (about.moving ?? null)) setLeft(about.moving ?? null);
  const moving = about ? about.moving : left?.state === "failed" ? undefined : (left ?? undefined);
  const [late, setLate] = useState(false);
  const goneNow = session.gone && !moving;
  useEffect(() => {
    if (!session.gone) return;
    const timer = setTimeout(() => setLate(true), 20_000);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [session.gone]);
  const canMove = session.environments.length > 1 && (!about?.moving || about.moving.state === "failed");
  // Another computer has agents of its own.
  const on = about?.computer ? session.environments.find((one) => one.name === about.computer) : undefined;
  const agents = on?.agents ?? session.agents;
  // What the thread runs on; a computer that does not say leaves the pill off.
  const [tuning, setTuning] = useState<PhoneTuning | null>(() => seenTuning.get(thread) ?? null);
  useEffect(() => {
    let live = true;
    session.ask({ verb: "tuning", thread }).then((done) => (done.tuning && remember(seenTuning, thread, done.tuning), live && setTuning(done.tuning ?? null)), () => undefined);
    return () => {
      live = false;
    };
  }, [thread, session.ask]);
  // A message refers only to threads of its own project: the computer refuses any other.
  const others = (session.threads ?? []).filter((one) => one.id !== thread && one.space === (about?.space ?? ""));

  const [refused, setRefused] = useState<string | null>(null);
  const [paging, setPaging] = useState(false);
  const [menu, setMenu] = useState(false);
  const [git, setGit] = useState(false);
  const [files, setFiles] = useState(false);
  const [checks, setChecks] = useState(false);
  const [panel, setPanel] = useState<"prs" | "sides" | "asked" | "terms" | "account" | "move" | null>(null);
  // Whether this project's agents ask before tools: the picker's foot shows and sets it.
  const [access, setAccess] = useState<"full" | "ask" | undefined>(undefined);
  useEffect(() => {
    let live = true;
    session.ask({ verb: "prefs", thread }).then((done) => live && setAccess(done.prefs?.space?.access), () => undefined);
    return () => {
      live = false;
    };
  }, [session.ask, thread]);
  /** Asks, and says so when it did not go through; true when it did. */
  const ask = async (asked: Act): Promise<boolean> => {
    setRefused(null);
    try {
      await session.ask(asked);
      return true;
    } catch (error) {
      setRefused(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
      return false;
    }
  };
  const before = chat?.sync?.cursor ?? chat?.messages[0]?.id;
  const earlier = () => {
    if (!before) return;
    setPaging(true);
    void ask({ verb: "earlier", thread, before }).finally(() => setPaging(false));
  };
  const approvals = chat?.approvals ?? [];
  const [approval] = approvals;

  // New words keep the end in view unless the operator has scrolled up to read.
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const atEnd = useRef(true);
  // A chat opens at its end; its rows are measured over a few frames, each of which would otherwise read as scrolled up.
  const opening = useRef(0);
  const read = chat !== null || starting !== undefined;
  // A chat is first drawn from its top; it shows once it stands at its end, so nothing is seen to jump.
  const settle = useRef(new Animated.Value(read ? 0 : 1)).current;
  useLayoutEffect(() => {
    if (!read) return settle.setValue(1);
    opening.current = Date.now() + 1_000;
    settle.setValue(0);
    const timer = setTimeout(() => Animated.timing(settle, { toValue: 1, duration: 140, useNativeDriver: true }).start(), 90);
    return () => clearTimeout(timer);
  }, [read, settle]);
  const follows = () => atEnd.current || Date.now() < opening.current;
  const toEnd = () => follows() && list.current?.scrollToEnd({ animated: false });
  // What is new is not on the page until after this render, and not every system says when its size changed.
  const rows = (chat?.messages.length ?? 0) + (chat?.queued?.length ?? 0) + approvals.length + (chat?.question ? 1 : 0);
  useEffect(() => {
    const timers = [setTimeout(toEnd, 50), setTimeout(toEnd, 350)];
    return () => timers.forEach(clearTimeout);
  }, [rows, read]);
  const note = { color: c.text3, fontSize: type.small, textAlign: "center" } as const;
  const [behind, setBehind] = useState(false);
  const { ask: askComputer } = session;
  const fetchShown = useCallback((message: string) => askComputer({ verb: "shown", thread, message }).then((done) => done.shown ?? null, () => null), [askComputer, thread]);
  // The turn under way is timed from the operator's last words; a finished one from its end.
  const asked = chat?.messages.findLast((one) => one.kind === "user");
  const ended = chat?.turns?.at(-1);
  const took = chat && !chat.working && asked && ended && ended.endedAt > asked.at ? (ended.outputTokens ? t.turnTookTokens(span(ended.endedAt - asked.at), count(ended.outputTokens)) : t.turnTook(span(ended.endedAt - asked.at))) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingRight: space.xl, paddingLeft: space.sm, minHeight: TOUCH + 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={6} onPress={props.onBack} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <ChevronLeft size={24} color={c.text} />
        </Pressable>
        <View style={{ flex: 1, gap: 1 }}>
          <Text accessibilityRole="header" numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: "600" }}>
            {about?.title || t.untitled}
          </Text>
          {about?.space || about?.computer || tuning ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              {tuning ? <AgentMark id={tuning.agent} size={11} /> : null}
              <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny }}>
                {about?.space || agents.find((one) => one.id === tuning?.agent)?.name}
              </Text>
              {about?.computer ? (
                <Pressable accessibilityRole={canMove ? "button" : undefined} accessibilityLabel={t.runsOn(about.computer)} accessibilityHint={canMove ? t.move : undefined} hitSlop={14} disabled={away || !canMove} onPress={() => (tap(), setPanel("move"))} style={({ pressed }) => ({ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: space.sm, marginLeft: space.sm, opacity: pressed ? 0.6 : 1 })}>
                  <Monitor size={11} color={c.text3} />
                  <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny }}>{about.computer}</Text>
                  {canMove ? <ChevronDown size={11} color={c.text3} /> : null}
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
        {chat ? <Mark state={approval || chat.question || about?.waiting ? "waiting" : chat.working || chat.watching || goingOn(chat).length > 0 ? "working" : "idle"} /> : null}
        {about && !session.gone ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t.more} hitSlop={6} disabled={away} onPress={() => setMenu(true)} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, marginRight: -space.lg, alignItems: "center", justifyContent: "center", opacity: away ? 0.4 : pressed ? 0.6 : 1 })}>
            <Ellipsis size={22} color={c.text2} />
          </Pressable>
        ) : null}
      </View>
      {panel === "prs" ? <RequestsSheet thread={thread} onClose={() => setPanel(null)} /> : null}
      {panel === "sides" || panel === "asked" ? <SidesSheet thread={thread} latest={panel === "asked"} onClose={() => setPanel(null)} /> : null}
      {panel === "account" ? <AccountSheet thread={thread} agent={tuning?.agent} onClose={() => setPanel(null)} /> : null}
      {panel === "move" ? <MoveSheet thread={thread} onClose={() => setPanel(null)} /> : null}
      {panel === "terms" ? <TerminalsSheet thread={thread} onClose={() => setPanel(null)} /> : null}
      {checks ? <ChecksSheet thread={thread} onClose={() => setChecks(false)} /> : null}
      {files ? <FilesSheet thread={thread} onClose={() => setFiles(false)} /> : null}
      {git ? <GitSheet thread={thread} onClose={() => setGit(false)} /> : null}
      {menu ? (
        <ThreadMenu
          title={about?.title ?? ""}
          onClose={() => setMenu(false)}
          onChanges={() => (setMenu(false), props.onChanges())}
          onGit={() => (setMenu(false), setGit(true))}
          onFiles={() => (setMenu(false), setFiles(true))}
          onChecks={() => (setMenu(false), setChecks(true))}
          onPrs={() => (setMenu(false), setPanel("prs"))}
          onSides={() => (setMenu(false), setPanel("sides"))}
          onTerms={() => (setMenu(false), setPanel("terms"))}
          onAccount={() => (setMenu(false), setPanel("account"))}
          onRetitle={() => (setMenu(false), void ask({ verb: "retitle", thread }))}
          onMove={canMove ? () => (setMenu(false), setPanel("move")) : undefined}
          computer={about?.computer}
          pinned={about?.pinned === true}
          thread={thread}
          away={about?.away}
          onPin={() => (setMenu(false), void ask({ verb: "pin", thread, pinned: about?.pinned !== true }))}
          onRename={(title) => (setMenu(false), void ask({ verb: "rename", thread, title }))}
          onArchive={() => (setMenu(false), void ask({ verb: "archive", thread }).then((done) => done && props.onBack()))}
        />
      ) : null}
      {demo ? null : session.offline ? <Banner words={t.offline} /> : session.engine ? null : <Banner words={t.engineRestarting} />}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {/* A chat comes a few turns at a time, so its rows are few enough to draw whole. */}
        <Animated.View style={{ flex: 1, opacity: settle }}>
        <ScrollView
          ref={list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ padding: space.xl, gap: space.lg + 2, flexGrow: 1 }}
          scrollEventThrottle={64}
          onScroll={({ nativeEvent: e }) => {
            atEnd.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 80;
            const far = e.contentOffset.y + e.layoutMeasurement.height < e.contentSize.height - 600;
            if (far !== behind) setBehind(far);
          }}
          onContentSizeChange={toEnd}
          onLayout={toEnd}
        >
          {
            <View style={{ gap: space.lg }}>
              {goneNow ? <Text style={note}>{t.gone}</Text> : session.gone && moving && late ? <Text style={note}>{t.moveLost(moving.to)}</Text> : null}
              {starting ? <Starting begun={starting} stage="agent" /> : null}
              {!chat && !goneNow && !starting ? <Skeleton rows={5} /> : null}
              {chat?.more ? <Button kind="quiet" label={t.earlier} disabled={paging || away} onPress={earlier} /> : null}
              {chat && chat.messages.length === 0 && !starting ? <Text style={note}>{t.emptyChat}</Text> : null}
            </View>
          }
          {chat ? <Timeline messages={chat.messages} working={chat.working} subAgents={chat.subAgents} workflowRuns={chat.workflowRuns} fetchShown={fetchShown} /> : null}
          {took ? <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{took}</Text> : null}
          {chat?.usageLimit ? <LimitCard limit={chat.usageLimit} /> : null}
          {
            <View style={{ gap: space.lg + 2 }}>
              {(starting ? undefined : chat?.queued)?.map((turn) => (
                <View key={turn.id} style={{ alignSelf: "flex-end", maxWidth: "88%", borderRadius: radius.xl, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong, paddingVertical: space.md + 2, paddingHorizontal: space.lg + 2, gap: space.xs }}>
                  <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 22 }}>{turn.text}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.xl }}>
                    <Text style={{ flex: 1, color: c.textOff, fontSize: type.tiny }}>{t.queued}</Text>
                    <Pressable accessibilityRole="button" disabled={away} hitSlop={10} onPress={() => void ask({ verb: "unqueue", thread, queued: turn.id })}>
                      <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "600" }}>{t.unqueue}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" disabled={away} hitSlop={10} onPress={() => void ask({ verb: "sendNow", thread, queued: turn.id })}>
                      <Text style={{ color: c.accent, fontSize: type.tiny, fontWeight: "600" }}>{t.sendNow}</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
              {chat?.repoRequest ? <Text style={note}>{t.repoRequest(chat.repoRequest.repo)}</Text> : null}
              {chat?.question ? <QuestionCard key={chat.question.requestId} asked={chat.question} away={away} onAnswer={(answer) => ask({ verb: "answer", thread, requestId: chat.question!.requestId, ...answer })} /> : null}
              {approval ? <ApprovalCard key={approval.requestId} approval={approval} more={approvals.length - 1} away={away} onAnswer={(allow) => ask({ verb: "approve", thread, requestId: approval.requestId, allow })} /> : null}
              {refused ? (
                <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.small }}>
                  {refused}
                </Text>
              ) : null}
            </View>
          }
        </ScrollView>
        {behind ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t.jumpToLatest} onPress={() => (list.current?.scrollToEnd({ animated: true }), (atEnd.current = true), setBehind(false))} style={({ pressed }) => ({ position: "absolute", alignSelf: "center", bottom: space.lg, flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg, height: 34, borderRadius: 17, backgroundColor: c.overlay, borderWidth: 1, borderColor: c.borderStrong, opacity: pressed ? 0.7 : 1 })}>
            <ArrowDown size={15} color={c.text} />
            <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>{t.jumpToLatest}</Text>
          </Pressable>
        ) : null}
        </Animated.View>
        {chat && !session.gone && moving?.state !== "moving" ? <LiveStrip chat={chat} finding={finding} asks={!!approval || !!chat.question} since={asked?.at} fetchShown={fetchShown} /> : null}
        {moving ? <MoveBar moving={moving} away={away} onCancel={() => void ask({ verb: "moveCancel", thread })} onAgain={() => setPanel("move")} /> : null}
        <RunBar thread={props.thread} working={chat?.working ?? false} steps={chat?.messages.length ?? 0} />
        {chat?.goal && chat.goal.status !== "complete" ? <GoalBar goal={chat.goal} /> : null}
        {chat && !goneNow ? <Composer on={on} blocked={moving?.state === "moving" ? t.moveBlocked : undefined} tuning={tuning ? { agents: agents.some((one) => one.id === tuning.agent) ? agents : [], agent: tuning.agent, model: tuning.model, effort: tuning.effort, boost: tuning.boost, pickAgent: false, access } : undefined} onTune={(pick) => pick.access ? void session.ask({ verb: "prefSet", pref: "access", value: pick.access, thread }).then((done) => setAccess(done.prefs?.space?.access), () => setRefused(t.notSentUnknown)) : void session.ask({ verb: "tune", thread, ...(pick.agent ? { agent: pick.agent } : {}), ...(pick.model ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}), ...(pick.boost === undefined ? {} : { boost: pick.boost }) }).then((done) => done.tuning && setTuning(done.tuning), (error) => setRefused(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown))} thread={thread} working={chat.working} away={away} commands={chat.slashCommands ?? []} others={others} onPhoto={(data) => session.ask({ verb: "photo", data }).then((done) => done.photo ?? null, () => null)} onSend={(reply) => {
          // `/btw` is a side chat, as on the computer: asked beside the thread, which never sees it.
          const side = /^\/(?:btw|side)(?:\s+([\s\S]+))?$/.exec(reply.text.trim());
          if (!side) return ask({ verb: "reply", thread, ...reply });
          if (!side[1]) return (setPanel("sides"), Promise.resolve(true));
          return ask({ verb: "sideAsk", thread, text: side[1].trim() }).then((done) => (done && setPanel("asked"), done));
        }} onStop={() => void ask({ verb: "stopTurn", thread })} /> : null}
        {chat && !goneNow ? <RepoBar key={thread} thread={thread} working={chat.working} stamp={`${about?.row?.repo ?? ""} ${git}`} off={away || moving?.state === "moving"} onChanges={props.onChanges} onGit={() => setGit(true)} /> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
