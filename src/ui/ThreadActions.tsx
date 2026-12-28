// What a long press on a thread offers, without opening it: pin, snooze,
// tidy away, move to a group, archive.
import { AlarmClock, AlarmClockOff, Archive, Check, ChevronRight, FolderTree, Inbox, MonitorUp, Pin, PinOff, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { useSession } from "../session";
import { space, type, useTheme } from "../theme";
import type { Act, Group, PhoneThread } from "../wire";
import { words as t } from "../words";
import { MoveSheet } from "./MoveSheet";
import { Button } from "./parts";
import { Sheet, SheetGroup, SheetRow } from "./Sheet";

export function ThreadActions(props: { thread: PhoneThread; onClose: () => void }) {
  const { c } = useTheme();
  const { ask, environments } = useSession();
  const { thread } = props;
  const [step, setStep] = useState<"menu" | "snooze" | "group" | "archive" | "move">("menu");
  const [groups, setGroups] = useState<Group[] | null>(null);
  const put = (act: Act) => void ask(act).then(props.onClose, props.onClose);
  useEffect(() => {
    if (step === "group") ask({ verb: "groups", thread: thread.id }).then((done) => setGroups(done.groups ?? []), () => setGroups([]));
  }, [step, ask, thread.id]);
  // A move under way or waiting is ended in the chat, not started over.
  const canMove = environments.length > 1 && (!thread.moving || thread.moving.state === "failed");
  if (step === "move") return <MoveSheet thread={thread.id} onClose={props.onClose} />;
  const more = <ChevronRight size={16} color={c.textOff} />;
  return (
    <Sheet onClose={props.onClose} title={step === "snooze" ? t.snooze : step === "group" ? t.groupMove : step === "archive" ? t.archive : thread.title || t.untitled}>
      {step === "menu" ? (
        <SheetGroup>
          <SheetRow first icon={thread.pinned ? <PinOff size={17} color={c.text2} /> : <Pin size={17} color={c.text2} />} label={thread.pinned ? t.unpin : t.pin} onPress={() => put({ verb: "pin", thread: thread.id, pinned: !thread.pinned })} />
          <SheetRow icon={<AlarmClock size={17} color={c.text2} />} label={t.snooze} detail={t.snoozeAbout} end={more} onPress={() => setStep("snooze")} />
          <SheetRow icon={<Inbox size={17} color={c.text2} />} label={thread.away === "tidied" ? t.tidyBack : t.tidy} detail={thread.away === "tidied" ? undefined : t.tidyAbout} onPress={() => put({ verb: "tidy", thread: thread.id, tidied: thread.away !== "tidied" })} />
          <SheetRow icon={<FolderTree size={17} color={c.text2} />} label={t.groupMove} end={more} onPress={() => setStep("group")} />
          {canMove ? <SheetRow icon={<MonitorUp size={17} color={c.text2} />} label={t.move} detail={thread.computer ? t.runsOn(thread.computer) : t.moveAbout} end={more} onPress={() => setStep("move")} /> : null}
          {thread.moving && thread.moving.state !== "moving" ? <SheetRow icon={<X size={17} color={c.text2} />} label={t.moveCancel} detail={t.moveState[thread.moving.state](thread.moving.to)} onPress={() => put({ verb: "moveCancel", thread: thread.id })} /> : null}
          <SheetRow danger icon={<Archive size={17} color={c.danger} />} label={t.archive} detail={t.archiveAbout} onPress={() => setStep("archive")} />
        </SheetGroup>
      ) : step === "snooze" ? (
        <SheetGroup>
          {thread.away === "snoozed" ? <SheetRow first icon={<AlarmClockOff size={17} color={c.text2} />} label={t.snoozeWake} onPress={() => put({ verb: "snooze", thread: thread.id, hours: 0 })} /> : null}
          {([1, 3, 24, 72, 168] as const).map((hours, index) => (
            <SheetRow key={hours} first={index === 0 && thread.away !== "snoozed"} icon={<AlarmClock size={17} color={c.text2} />} label={t.snoozeFor[hours]!} onPress={() => put({ verb: "snooze", thread: thread.id, hours })} />
          ))}
        </SheetGroup>
      ) : step === "group" ? (
        !groups ? (
          <ActivityIndicator color={c.text3} style={{ padding: space.xxl }} />
        ) : groups.length === 0 ? (
          <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22, textAlign: "center", padding: space.xl }}>{t.groupsEmpty}</Text>
        ) : (
          <SheetGroup>
            {groups.map((one, index) => (
              <SheetRow key={one.id} first={index === 0} icon={<FolderTree size={17} color={c.text2} />} label={one.name} end={one.on ? <Check size={16} color={c.accent} /> : undefined} onPress={() => put({ verb: "group", thread: thread.id, group: one.id })} />
            ))}
            {groups.some((one) => one.on) ? <SheetRow icon={<X size={17} color={c.text2} />} label={t.groupNone} onPress={() => put({ verb: "group", thread: thread.id })} /> : null}
          </SheetGroup>
        )
      ) : (
        <View style={{ gap: space.xl }}>
          <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 22 }}>{t.archiveAsk}</Text>
          <View style={{ flexDirection: "row", gap: space.md }}>
            <Button kind="plain" label={t.cancel} onPress={props.onClose} style={{ flex: 1 }} />
            <Button label={t.archiveYes} onPress={() => put({ verb: "archive", thread: thread.id })} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </Sheet>
  );
}
