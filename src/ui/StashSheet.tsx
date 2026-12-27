// The prompts set aside on the computer: tap one to bring its words back into
// the box, which takes it off the stash, as the desktop's does.
import { Archive, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { useSession } from "../session";
import { TOUCH, space, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Stashed } from "../wire";
import { words as t } from "../words";
import { Sheet } from "./Sheet";

export function StashSheet(props: { onClose: () => void; onTake: (text: string) => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [stash, setStash] = useState<Stashed[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    ask({ verb: "stash" }).then((done) => live && setStash(done.stash ?? []), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [ask]);

  const drop = (one: Stashed, then?: () => void) => {
    tap();
    ask({ verb: "stashDrop", stash: one.id }).then((done) => (setStash(done.stash ?? []), then?.()), () => setFailed(true));
  };

  return (
    <Sheet tall flush onClose={props.onClose} title={t.stashTitle} lead={<Archive size={18} color={c.text2} />}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
        {failed ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl }}>{t.stashFailed}</Text> : !stash ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
        {stash && stash.length === 0 && !failed ? <Text style={{ color: c.text3, fontSize: type.small, lineHeight: 20, textAlign: "center", margin: space.xxl }}>{t.stashEmpty}</Text> : null}
        {(stash ?? []).map((one) => (
          <View key={one.id} style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: c.border }}>
            <Pressable accessibilityRole="button" accessibilityHint={t.stashTakeHint} onPress={() => drop(one, () => (props.onTake(one.text), props.onClose()))} style={({ pressed }) => ({ flex: 1, minHeight: TOUCH + 16, justifyContent: "center", gap: 2, paddingLeft: space.xl, paddingVertical: space.md, backgroundColor: pressed ? c.raised : "transparent" })}>
              <Text numberOfLines={3} style={{ color: c.text, fontSize: type.base, lineHeight: 21 }}>
                {one.text}
              </Text>
              <Text style={{ color: c.text3, fontSize: type.tiny }}>{new Date(one.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t.stashDrop} hitSlop={4} onPress={() => drop(one)} style={{ width: TOUCH + 8, height: TOUCH + 8, alignItems: "center", justifyContent: "center" }}>
              <Trash2 size={17} color={c.text3} />
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}
