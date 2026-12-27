// The accounts each agent is signed in to on the computer, and the one this
// thread is on. A tap moves the thread; the line under the list moves
// everything that follows the default. Adding and signing in stay on the computer.
import { Check, CircleUser } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { NotDone } from "../client";
import { useSession } from "../session";
import { TOUCH, space, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Accounts } from "../wire";
import { words as t } from "../words";
import { AgentMark } from "./Marks";
import { Sheet } from "./Sheet";

export function AccountSheet(props: { thread?: string; /** A teammate's chat, in a thread's place. */ mate?: string; agent?: string; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [accounts, setAccounts] = useState<Accounts[] | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    ask(props.mate ? { verb: "mateAccounts", mate: props.mate } : { verb: "accounts", thread: props.thread ?? "" }).then((done) => live && setAccounts(done.accounts ?? []), () => live && setSaid(t.accountsFailed));
    return () => {
      live = false;
    };
  }, [ask, props.thread, props.mate]);

  const move = (agent: string, slot: string, all?: true) => {
    tap();
    setBusy(true);
    setSaid(null);
    ask(props.mate ? { verb: "mateAccount", mate: props.mate, agent, slot } : { verb: "account", thread: props.thread ?? "", agent, slot, ...(all ? { all } : {}) }).then(
      (done) => (setAccounts(done.accounts ?? []), setBusy(false), all && setSaid(t.accountAllDone)),
      (error) => (setBusy(false), setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown)),
    );
  };
  // The thread's own agent first: that is the account its chat runs on.
  const listed = accounts ? [...accounts].sort((a, b) => Number(b.agent === props.agent) - Number(a.agent === props.agent)).filter((one) => one.slots.length > 0) : null;

  return (
    <Sheet tall flush onClose={props.onClose} title={t.accountsTitle} lead={<CircleUser size={18} color={c.text2} />}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
        {said ? <Text accessibilityRole="alert" style={{ color: c.text2, fontSize: type.small, paddingHorizontal: space.xl, paddingTop: space.lg }}>{said}</Text> : null}
        {!listed && !said ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
        {listed && listed.length === 0 ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl }}>{t.accountsNone}</Text> : null}
        {(listed ?? []).map((one) => {
          const added = one.slots.filter((slot) => !slot.system);
          return (
            <View key={one.agent} style={{ marginTop: space.lg }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.xl, paddingBottom: space.sm }}>
                <AgentMark id={one.agent} size={15} />
                <Text style={{ color: c.text3, fontSize: 11, fontWeight: "700", letterSpacing: 1.4 }}>{one.name.toUpperCase()}</Text>
              </View>
              {one.slots.map((slot) => {
                const on = slot.id === one.on;
                const name = slot.name || (slot.system ? t.accountSystem : t.accountNumber(added.indexOf(slot) + 1));
                const note = [slot.plan, !slot.signedIn ? t.accountSignedOut : null, slot.limited ? t.accountLimited : null, on ? (props.mate ? t.accountOnBot : t.accountOnThread) : null].filter(Boolean).join("  ·  ");
                return (
                  <Pressable key={slot.id} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !slot.signedIn || busy }} disabled={!slot.signedIn || busy || on} onPress={() => move(one.agent, slot.id)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 12, paddingHorizontal: space.xl, opacity: slot.signedIn ? 1 : 0.5, backgroundColor: pressed ? c.raised : "transparent", borderTopWidth: 1, borderTopColor: c.border })}>
                    <View style={{ width: 3, height: 26, borderRadius: 2, backgroundColor: on ? c.accent : "transparent" }} />
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: on ? "700" : "500" }}>
                        {name}
                      </Text>
                      {note ? (
                        <Text numberOfLines={1} style={{ color: slot.limited ? c.warning : c.text3, fontSize: type.tiny }}>
                          {note}
                        </Text>
                      ) : null}
                    </View>
                    {on ? <Check size={17} color={c.accent} /> : null}
                  </Pressable>
                );
              })}
              {!props.mate && one.on && one.slots.some((slot) => slot.id === one.on && slot.signedIn) ? (
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => move(one.agent, one.on!, true)} style={({ pressed }) => ({ minHeight: TOUCH, justifyContent: "center", paddingHorizontal: space.xl, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
                  <Text style={{ color: c.accent, fontSize: type.small, fontWeight: "600" }}>{t.accountAll}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
        {listed && listed.length > 0 ? <Text style={{ color: c.text3, fontSize: type.tiny, lineHeight: 17, padding: space.xl }}>{t.accountsNote}</Text> : null}
      </ScrollView>
    </Sheet>
  );
}
