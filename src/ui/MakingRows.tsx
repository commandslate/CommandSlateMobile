// Clones under way, done or failed, at the head of the thread list: a clone
// outlives the screen it was asked on, and this is where it is found again.
import { CircleAlert, CircleCheck, X } from "lucide-react-native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { hideMaking, useHiddenMaking } from "../kept";
import { useSession } from "../session";
import { space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import { words as t } from "../words";

export function MakingRows(props: { onStart: (project: string) => void; onRetry: (making: string) => void }) {
  const { c } = useTheme();
  const { making, projects, threads } = useSession();
  const hidden = useHiddenMaking();
  const shown = (making ?? [])
    .map((one) => ({ ...one, at: one.state === "done" ? projects.find((other) => (one.project ? other.id === one.project : other.name === one.name)) : undefined }))
    // One that is ready and has a thread already needs no pointing at.
    .filter((one) => !hidden.has(one.id) && !(one.at && threads?.some((thread) => thread.space === one.at!.name)));
  if (shown.length === 0) return null;
  return (
    <View style={{ gap: space.md, paddingTop: space.lg }}>
      {shown.map((one) => {
        const go = one.state === "failed" ? () => props.onRetry(one.id) : one.at ? () => (hideMaking(one.id), props.onStart(one.at!.id)) : undefined;
        return (
          <View key={one.id} style={{ flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
            <Pressable accessibilityRole={go ? "button" : undefined} disabled={!go} onPress={() => (tap(), go?.())} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 12, paddingLeft: space.lg, paddingRight: space.md, paddingVertical: space.md, opacity: pressed ? 0.6 : 1 })}>
              {one.state === "cloning" ? <ActivityIndicator size="small" color={c.accent} /> : one.state === "done" ? <CircleCheck size={20} color={c.success} /> : <CircleAlert size={20} color={c.warning} />}
              <View style={{ flex: 1, gap: 1 }}>
                <Text numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: "600" }}>
                  {one.state === "cloning" ? t.cloning(one.name) : one.state === "done" ? t.cloned(one.name) : t.cloneFailed(one.name)}
                </Text>
                {one.state === "failed" && one.why ? (
                  <Text numberOfLines={3} style={{ color: c.text3, fontSize: type.small, lineHeight: 18 }}>
                    {one.why}
                  </Text>
                ) : null}
                {go ? <Text style={{ color: c.accent, fontSize: type.small, fontWeight: "600" }}>{one.state === "failed" ? t.moveAgain : t.clonedStart}</Text> : null}
              </View>
            </Pressable>
            {one.state === "cloning" ? null : (
              <Pressable accessibilityRole="button" accessibilityLabel={t.makingHide(one.name)} onPress={() => (tap(), hideMaking(one.id))} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
                <X size={16} color={c.text3} />
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
}
