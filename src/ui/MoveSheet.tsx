// Moving a thread to another computer: where it can go, what goes along in
// plain words, and when. The computer does the moving; a push still asks
// for its own yes, over this sheet.
import { House, Monitor } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { NotDone } from "../client";
import { useSession } from "../session";
import { space, type, useTheme } from "../theme";
import { LOCAL, type MovePlan } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";
import { Sheet, SheetGroup, SheetRow } from "./Sheet";

export function MoveSheet(props: { thread: string; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const { thread, onClose } = props;
  const [plan, setPlan] = useState<MovePlan | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const why = (error: unknown) => (error instanceof NotDone && error.message ? error.message : t.moveUnknown);
  useEffect(() => {
    let live = true;
    ask({ verb: "movePlan", thread }).then(
      (done) => live && (done.move ? setPlan(done.move) : setFailed(t.moveUnknown)),
      (error) => live && setFailed(why(error)),
    );
    return () => {
      live = false;
    };
  }, [ask, thread]);
  const to = plan?.targets.find((one) => one.id === picked);
  const go = (when?: "stop" | "wait") => {
    if (!to) return;
    setBusy(true);
    setFailed(null);
    ask({ verb: "moveThread", thread, environment: to.id, ...(when ? { when } : {}) }).then(onClose, (error) => (setFailed(why(error)), setBusy(false)));
  };
  const said = { color: c.text2, fontSize: type.base, lineHeight: 22 } as const;
  const wrong = failed ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.small, lineHeight: 19 }}>{failed}</Text> : null;
  const dirty = (plan?.repos ?? []).filter((one) => one.uncommitted > 0);
  return (
    <Sheet onClose={onClose} title={to ? t.moveTo(to.name) : t.move} subtitle={plan ? t.moveFrom(plan.from) : undefined}>
      {!plan ? (
        (wrong ?? <ActivityIndicator accessibilityLabel={t.moveLooking} color={c.text3} style={{ padding: space.xxl }} />)
      ) : plan.why ? (
        <Text style={{ ...said, paddingVertical: space.md }}>{plan.why}</Text>
      ) : !to ? (
        <ScrollView style={{ flexGrow: 0 }}>
          <SheetGroup>
            {plan.targets.map((one, at) => (
              <SheetRow key={one.id} first={at === 0} off={!one.ok} icon={one.id === LOCAL ? <House size={17} color={one.ok ? c.text2 : c.textOff} /> : <Monitor size={17} color={one.ok ? c.text2 : c.textOff} />} label={one.name} detail={one.ok ? (one.id === LOCAL ? t.envOwn : undefined) : (one.why ?? t.envOffline)} onPress={() => (setFailed(null), setPicked(one.id))} />
            ))}
          </SheetGroup>
        </ScrollView>
      ) : (
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.lg }}>
          {plan.repos.length > 0 ? <Text style={said}>{t.moveCommits}</Text> : null}
          {dirty.length > 0 ? (
            <SheetGroup>
              {dirty.map((one, at) => (
                <View key={one.name} style={{ flexDirection: "row", gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.lg, borderTopWidth: at === 0 ? 0 : 1, borderTopColor: c.border }}>
                  <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.small, fontWeight: "600" }}>{one.name}</Text>
                  <Text style={{ color: c.text3, fontSize: type.small }}>{t.moveUncommitted(one.uncommitted)}</Text>
                </View>
              ))}
            </SheetGroup>
          ) : null}
          <Text style={said}>{[plan.subs > 0 ? t.moveSubs(plan.subs) : null, t.moveThere(to.name), plan.running ? t.moveRunning : null].filter(Boolean).join(" ")}</Text>
          {wrong}
          {plan.running ? (
            <View style={{ gap: space.md }}>
              <Button label={t.moveWait} disabled={busy} onPress={() => go("wait")} />
              <Button kind="plain" label={t.moveStop} disabled={busy} onPress={() => go("stop")} />
            </View>
          ) : (
            <Button label={busy ? t.moveAsking : t.moveGo} disabled={busy} onPress={() => go()} />
          )}
          <Button kind="quiet" label={t.moveOther} disabled={busy} onPress={() => (setPicked(null), setFailed(null))} />
        </ScrollView>
      )}
    </Sheet>
  );
}
