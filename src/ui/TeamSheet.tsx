// The team: each teammate with how it stands, and its chat with the operator.
import { ChevronRight, Square, Users } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { NotDone } from "../client";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { ChatMessage, Mate } from "../wire";
import { words as t } from "../words";
import { AgentMark } from "./Marks";
import { Message } from "./Message";
import { Button } from "./parts";
import { Sheet } from "./Sheet";

function Face(props: { mate: Mate; size: number }) {
  const { mate, size } = props;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: `hsl(${mate.hue}, 45%, 38%)` }}>
      <Text style={{ color: "#fff", fontSize: size * 0.42, fontWeight: "700" }}>{mate.name.trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

export function TeamSheet(props: { onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [team, setTeam] = useState<Mate[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [chat, setChat] = useState<{ working: boolean; messages: ChatMessage[] } | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    ask({ verb: "team" }).then((done) => setTeam(done.team ?? []), () => setFailed(true));
  }, [ask]);
  const read = useCallback(() => {
    if (!open) return;
    ask({ verb: "mate", mate: open }).then((done) => done.mate && setChat(done.mate), () => undefined);
  }, [ask, open]);
  useEffect(() => {
    setChat(null);
    read();
  }, [read]);
  // A reply comes as it is written.
  const working = chat?.working === true;
  useEffect(() => {
    if (!open || !working) return;
    const timer = setInterval(read, 2_000);
    return () => clearInterval(timer);
  }, [open, working, read]);

  const mate = team?.find((one) => one.id === open);
  const act = async (verb: "mateSay" | "mateStop") => {
    if (!open) return;
    const words = text.trim();
    if (verb === "mateSay" && !words) return;
    setSending(true);
    setSaid(null);
    try {
      const done = await ask(verb === "mateSay" ? { verb, mate: open, text: words } : { verb, mate: open });
      if (verb === "mateSay") setText("");
      if (done.mate) setChat({ ...done.mate, working: verb === "mateSay" ? true : done.mate.working });
    } catch (error) {
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
    }
    setSending(false);
  };

  return (
    <Sheet tall flush onClose={props.onClose} title={mate?.name ?? t.team} subtitle={mate ? mate.role || t.teamMate : undefined} lead={mate ? <Face mate={mate} size={24} /> : <Users size={18} color={c.text2} />} trail={open ? <Button kind="quiet" label={t.teamAll} onPress={() => setOpen(null)} /> : undefined}>
      {!open ? (
        <ScrollView>
          {failed ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl }}>{t.teamFailed}</Text> : !team ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
          {team && team.length === 0 ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl, lineHeight: 20 }}>{t.teamEmpty}</Text> : null}
          {(team ?? []).map((one) => (
            <Pressable key={one.id} accessibilityRole="button" onPress={() => (tap(), setOpen(one.id))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 16, paddingHorizontal: space.xl, backgroundColor: pressed ? c.raised : "transparent", borderBottomWidth: 1, borderBottomColor: c.border })}>
              <Face mate={one} size={34} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.base, fontWeight: "600" }}>{one.name}</Text>
                  <AgentMark id={one.agent} size={13} />
                </View>
                <Text numberOfLines={1} style={{ color: one.state === "needsYou" ? c.warning : one.state === "error" ? c.danger : c.text3, fontSize: type.tiny }}>{[t.teamState[one.state], one.caption || one.role, one.space].filter(Boolean).join("  ·  ")}</Text>
              </View>
              {one.state === "working" ? <ActivityIndicator size="small" color={c.warning} /> : <ChevronRight size={16} color={c.textOff} />}
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView ref={list} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ padding: space.xl, gap: space.lg, flexGrow: 1 }}>
            {!chat ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : chat.messages.length === 0 ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", marginTop: space.xxl, lineHeight: 20 }}>{t.teamNoChat}</Text> : null}
            {chat?.messages.map((message) => <Message key={message.id} message={message} />)}
            {working ? <ActivityIndicator size="small" color={c.text3} style={{ alignSelf: "flex-start" }} /> : null}
          </ScrollView>
          {said ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.tiny, paddingHorizontal: space.xl, paddingBottom: space.sm }}>{said}</Text> : null}
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.md, padding: space.lg, borderTopWidth: 1, borderTopColor: c.border }}>
            <TextInput multiline value={text} onChangeText={setText} placeholder={t.teamSay(mate?.name ?? "")} placeholderTextColor={c.textOff} accessibilityLabel={t.teamSay(mate?.name ?? "")} style={{ flex: 1, maxHeight: 120, minHeight: TOUCH, color: c.text, fontSize: type.base, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }} />
            {working ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t.teamStop} disabled={sending} onPress={() => (tap(), void act("mateStop"))} style={{ width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center", backgroundColor: c.raised }}>
                <Square size={14} color={c.text} fill={c.text} />
              </Pressable>
            ) : (
              <Button label={t.send} disabled={!text.trim() || sending} onPress={() => void act("mateSay")} />
            )}
          </View>
        </View>
      )}
    </Sheet>
  );
}
