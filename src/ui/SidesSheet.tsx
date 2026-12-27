// A thread's side chats, from the thread's menu: questions asked beside the
// conversation, which the thread's agent never sees.
import { ChevronRight, MessagesSquare, Plus } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { NotDone } from "../client";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { SideChat } from "../wire";
import { words as t } from "../words";
import { Markdown } from "./Markdown";
import { Button } from "./parts";
import { Sheet } from "./Sheet";

export function SidesSheet(props: { thread: string; latest?: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [chats, setChats] = useState<SideChat[] | null>(null);
  /** The side chat on screen, "new" for one not asked yet, or the list. */
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  const read = useCallback(
    () =>
      ask({ verb: "sides", thread: props.thread }).then(
        (done) => setChats(done.sides ?? []),
        () => setChats((had) => had ?? []),
      ),
    [ask, props.thread],
  );
  useEffect(() => void read(), [read]);
  // Opened by a question just asked: that side chat is the one to show.
  const jumped = useRef(false);
  useEffect(() => {
    if (!props.latest || jumped.current || !chats?.length) return;
    jumped.current = true;
    setOpen(chats.at(-1)!.id);
  }, [props.latest, chats]);
  // An answer comes as it is written.
  const answering = (chats ?? []).some((chat) => chat.exchanges.some((one) => one.state === "running"));
  useEffect(() => {
    if (!answering) return;
    const timer = setInterval(() => void read(), 2_000);
    return () => clearInterval(timer);
  }, [answering, read]);

  const chat = chats?.find((one) => one.id === open);
  const send = async () => {
    const question = text.trim();
    if (!question) return;
    setSending(true);
    setSaid(null);
    const before = new Set((chats ?? []).map((one) => one.id));
    try {
      const done = await ask({ verb: "sideAsk", thread: props.thread, text: question, ...(chat ? { side: chat.id } : {}) });
      setText("");
      setChats(done.sides ?? []);
      if (!chat) setOpen(done.sides?.find((one) => !before.has(one.id))?.id ?? null);
    } catch (error) {
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
    }
    setSending(false);
  };

  return (
    <Sheet tall flush onClose={props.onClose} title={chat?.title || (open === "new" ? t.sideNew : t.sides)} subtitle={open ? t.sidesAbout : undefined} lead={<MessagesSquare size={18} color={c.text2} />} trail={open ? <Button kind="quiet" label={t.back} onPress={() => (setOpen(null), setSaid(null))} /> : undefined}>
      {!open ? (
        <ScrollView>
          <Pressable accessibilityRole="button" onPress={() => (tap(), setOpen("new"))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 6, paddingHorizontal: space.xl, backgroundColor: pressed ? c.raised : "transparent" })}>
            <Plus size={18} color={c.accent} />
            <Text style={{ flex: 1, color: c.accent, fontSize: type.base, fontWeight: "600" }}>{t.sideNew}</Text>
          </Pressable>
          {!chats ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
          {chats && chats.length === 0 ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl, lineHeight: 20 }}>{t.sidesEmpty}</Text> : null}
          {(chats ?? []).map((one) => (
            <Pressable key={one.id} accessibilityRole="button" onPress={() => (tap(), setOpen(one.id))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 12, paddingHorizontal: space.xl, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={{ color: c.text, fontSize: type.base }}>
                  {one.title || one.exchanges[0]?.question || t.untitled}
                </Text>
                <Text style={{ color: c.textOff, fontSize: type.tiny }}>{t.sideCount(one.exchanges.length)}</Text>
              </View>
              {one.exchanges.some((x) => x.state === "running") ? <ActivityIndicator size="small" color={c.warning} /> : <ChevronRight size={16} color={c.textOff} />}
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView ref={list} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ padding: space.xl, gap: space.lg, flexGrow: 1 }}>
            {!chat ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", marginTop: space.xxl, lineHeight: 20 }}>{t.sideNewAbout}</Text> : null}
            {chat?.exchanges.map((one) => (
              <View key={one.id} style={{ gap: space.md }}>
                <View style={{ alignSelf: "flex-end", maxWidth: "88%", borderRadius: radius.xl, backgroundColor: c.raised, paddingVertical: space.md, paddingHorizontal: space.lg }}>
                  <Text style={{ color: c.text, fontSize: type.base, lineHeight: 22 }}>{one.question}</Text>
                </View>
                {one.answer ? <Markdown text={one.answer} /> : null}
                {one.state === "running" ? <ActivityIndicator size="small" color={c.text3} style={{ alignSelf: "flex-start" }} /> : null}
                {one.state === "failed" || one.state === "stopped" ? <Text style={{ color: one.state === "failed" ? c.danger : c.textOff, fontSize: type.tiny }}>{one.state === "failed" ? one.error || t.sideFailed : t.sideStopped}</Text> : null}
              </View>
            ))}
          </ScrollView>
          {said ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.tiny, paddingHorizontal: space.xl, paddingBottom: space.sm }}>{said}</Text> : null}
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.md, padding: space.lg, borderTopWidth: 1, borderTopColor: c.border }}>
            <TextInput multiline value={text} onChangeText={setText} placeholder={t.sideAsk} placeholderTextColor={c.textOff} accessibilityLabel={t.sideAsk} style={{ flex: 1, maxHeight: 120, minHeight: TOUCH, color: c.text, fontSize: type.base, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingHorizontal: space.lg, paddingVertical: space.md }} />
            <Button label={t.send} disabled={!text.trim() || sending || !!chat?.exchanges.some((one) => one.state === "running")} onPress={() => void send()} />
          </View>
        </View>
      )}
    </Sheet>
  );
}
