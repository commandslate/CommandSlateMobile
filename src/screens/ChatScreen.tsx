import { ArrowUp, ChevronLeft, Square } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { NotDone } from "../client";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { ApprovalCard, QuestionCard } from "../ui/Asks";
import { Message } from "../ui/Message";
import { Banner, Button, Mark } from "../ui/parts";
import type { Act } from "../wire";
import { words as t } from "../words";

/** The reply box: Send, or Stop while the agent works and the box is empty. */
function ReplyBar(props: { working: boolean; away: boolean; onSend: (text: string) => Promise<boolean>; onStop: () => void }) {
  const { c } = useTheme();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const said = text.trim();
  // A slash command is the agent's own to run, and the computer refuses one from a phone.
  const slash = said.startsWith("/");
  const stop = props.working && said === "";
  const off = props.away || busy || (!stop && (said === "" || slash));
  const send = () => {
    setBusy(true);
    void props.onSend(said).then((done) => (done && setText(""), setBusy(false)));
  };
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, gap: space.sm }}>
      {slash ? <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{t.noSlash}</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.xl + 8, paddingLeft: space.xl, paddingRight: space.sm + 1, paddingVertical: space.sm + 1 }}>
        <TextInput
          multiline
          rows={1}
          value={text}
          onChangeText={setText}
          editable={!props.away}
          placeholder={t.reply}
          accessibilityLabel={t.reply}
          placeholderTextColor={c.textOff}
          style={{ flex: 1, minHeight: 36, maxHeight: 140, color: c.text, fontSize: type.base, lineHeight: 21, paddingTop: 8, paddingBottom: 8 }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={stop ? t.stop : t.send}
          accessibilityState={{ disabled: off }}
          disabled={off}
          hitSlop={6}
          onPress={stop ? props.onStop : send}
          style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: stop ? c.raised : c.accent, borderWidth: stop ? 1 : 0, borderColor: c.borderStrong, opacity: off ? 0.4 : pressed ? 0.75 : 1 })}
        >
          {stop ? <Square size={13} color={c.text} fill={c.text} /> : <ArrowUp size={19} color={c.onAccent} strokeWidth={2.5} />}
        </Pressable>
      </View>
    </View>
  );
}

/** One thread: what was said, what waits on the operator, and a reply. */
export function ChatScreen(props: { thread: string; onBack: () => void }) {
  const { c } = useTheme();
  const { thread } = props;
  const session = useSession();
  const { look, demo } = session;
  useEffect(() => {
    look(thread);
    return () => look(null);
  }, [look, thread]);
  // The chat of the thread looked at before is not this one's.
  const chat = session.chat?.threadId === thread ? session.chat : null;
  const about = session.threads?.find((one) => one.id === thread);
  const away = session.offline || !session.engine;

  const [refused, setRefused] = useState<string | null>(null);
  const [paging, setPaging] = useState(false);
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
  const read = chat !== null;
  useEffect(() => {
    if (read) opening.current = Date.now() + 1_000;
  }, [read]);
  const follows = () => atEnd.current || Date.now() < opening.current;
  const toEnd = () => follows() && list.current?.scrollToEnd({ animated: false });
  // What is new is not on the page until after this render, and not every system says when its size changed.
  const rows = (chat?.messages.length ?? 0) + (chat?.queued?.length ?? 0) + approvals.length + (chat?.question ? 1 : 0);
  useEffect(() => {
    const timers = [setTimeout(toEnd, 50), setTimeout(toEnd, 350)];
    return () => timers.forEach(clearTimeout);
  }, [rows, read]);
  const note = { color: c.text3, fontSize: type.small, textAlign: "center" } as const;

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
          {about?.space ? (
            <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>
              {about.space}
            </Text>
          ) : null}
        </View>
        {chat ? <Mark state={approval || chat.question ? "waiting" : chat.working ? "working" : "idle"} /> : null}
      </View>
      {demo ? null : session.offline ? <Banner words={t.offline} /> : session.engine ? null : <Banner words={t.engineRestarting} />}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {/* A chat comes a few turns at a time, so its rows are few enough to draw whole. */}
        <ScrollView
          ref={list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ padding: space.xl, gap: space.lg + 2, flexGrow: 1 }}
          scrollEventThrottle={64}
          onScroll={({ nativeEvent: e }) => (atEnd.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 80)}
          onContentSizeChange={toEnd}
          onLayout={toEnd}
        >
          {
            <View style={{ gap: space.lg }}>
              {session.gone ? <Text style={note}>{t.gone}</Text> : null}
              {!chat && !session.gone ? <Text style={note}>{t.loading}</Text> : null}
              {chat?.more ? <Button kind="quiet" label={t.earlier} disabled={paging || away} onPress={earlier} /> : null}
              {chat && chat.messages.length === 0 ? <Text style={note}>{t.emptyChat}</Text> : null}
            </View>
          }
          {chat?.messages.map((message) => (
            <Message key={message.id} message={message} />
          ))}
          {
            <View style={{ gap: space.lg + 2 }}>
              {chat?.queued?.map((turn) => (
                <View key={turn.id} style={{ alignSelf: "flex-end", maxWidth: "88%", borderRadius: radius.xl, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong, paddingVertical: space.md + 2, paddingHorizontal: space.lg + 2, gap: space.xs }}>
                  <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 22 }}>{turn.text}</Text>
                  <Text style={{ color: c.textOff, fontSize: type.tiny }}>{t.queued}</Text>
                </View>
              ))}
              {chat && (chat.working || chat.waking) && !approval && !chat.question ? (
                <View accessibilityRole="progressbar" style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <Mark state="working" />
                  <Text style={{ color: c.text3, fontSize: type.small }}>{chat.waking && !chat.working ? t.waking : t.working}</Text>
                </View>
              ) : null}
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
        {chat && !session.gone ? <ReplyBar working={chat.working} away={away} onSend={(text) => ask({ verb: "reply", thread, text })} onStop={() => void ask({ verb: "stopTurn", thread })} /> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
