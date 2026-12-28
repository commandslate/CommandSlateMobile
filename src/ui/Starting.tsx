// A thread on its way: what was asked, then each thing the computer does
// before the agent answers, with the one under way timed. Only what is known
// is said: the pictures go first, the computer makes the thread with a worktree
// of each tagged repo, and the agent starts after that. With none, finding its repo is the agent's first work, which
// `LiveStrip` says once the chat shows.
import { Check, Circle } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import type { Begun } from "../begun";
import { radius, space, type, useTheme } from "../theme";
import { words as t } from "../words";
import { span } from "./ChatParts";
import { Spinner } from "./parts";

export type StartStage = "photos" | "thread" | "agent";
/** Past this, the computer may have had trouble it does not report. */
const LONG_MS = 60_000;

export function Starting(props: { begun: Begun; stage: StartStage }) {
  const { c } = useTheme();
  const { begun } = props;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const steps: { id: StartStage | "repo"; words: string }[] = [
    ...(begun.photos > 0 ? [{ id: "photos" as const, words: t.startPhotos(begun.photos) }] : []),
    { id: "thread", words: begun.worktrees > 0 ? t.startWorktrees(begun.worktrees) : t.startMaking },
    { id: "agent", words: t.startAgent },
    ...(begun.finding ? [{ id: "repo" as const, words: t.findingRepo }] : []),
  ];
  const at = steps.findIndex((step) => step.id === props.stage);
  const waited = now - begun.at;
  return (
    <View style={{ gap: space.xl }}>
      <View style={{ alignSelf: "flex-end", maxWidth: "88%", borderRadius: radius.xl, backgroundColor: c.raised, paddingVertical: space.md + 2, paddingHorizontal: space.lg + 2 }}>
        <Text numberOfLines={8} style={{ color: c.text, fontSize: type.base, lineHeight: 22 }}>
          {begun.text}
        </Text>
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel={steps[at]?.words} accessibilityLiveRegion="polite" style={{ gap: space.lg }}>
        {steps.map((step, i) => (
          <View key={step.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <View style={{ width: 16, alignItems: "center" }}>{i < at ? <Check size={14} color={c.success} /> : i === at ? <Spinner label={step.words} size={14} /> : <Circle size={9} color={c.textOff} />}</View>
            <Text style={{ flexShrink: 1, color: i === at ? c.text : i < at ? c.text3 : c.textOff, fontSize: type.small, fontWeight: i === at ? "600" : "400" }}>{step.words}</Text>
            {i === at && waited >= 1000 ? <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{span(waited)}</Text> : null}
          </View>
        ))}
        {waited > LONG_MS ? <Text style={{ color: c.text3, fontSize: type.small, lineHeight: 19 }}>{t.startLong}</Text> : null}
      </View>
    </View>
  );
}
