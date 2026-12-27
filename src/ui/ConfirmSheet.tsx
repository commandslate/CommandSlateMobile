// The card that waits on a yes before an agent's work leaves its thread: a
// push, a merge, a pull request, a land or a release. It comes up over
// whatever screen is open, as the desktop's does, and a no is always there.
import { GitMerge, GitPullRequest, Rocket, Upload } from "lucide-react-native";
import { useState } from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "../session";
import { mono, radius, space, type, useTheme } from "../theme";
import { words as t } from "../words";
import { Button } from "./parts";

const ICONS = { push: Upload, merge: GitMerge, land: GitMerge, request: GitPullRequest, release: Rocket } as const;

export function ConfirmSheet() {
  const { c } = useTheme();
  const { confirm, ask } = useSession();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  if (!confirm) return null;
  const Icon = ICONS[confirm.kind] ?? Upload;
  const answer = (approve: boolean) => {
    setBusy(true);
    setFailed(null);
    // The card goes when the computer says it closed, not when the button is pressed.
    void ask({ verb: "confirm", confirm: confirm.id, approve })
      .catch(() => setFailed(confirm.id))
      .finally(() => setBusy(false));
  };
  return (
    <Modal transparent animationType="slide" onRequestClose={() => undefined}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" }}>
        <SafeAreaView edges={["bottom"]} style={{ backgroundColor: c.surface, borderTopLeftRadius: radius.xl + 6, borderTopRightRadius: radius.xl + 6, borderTopWidth: 1, borderColor: c.border, maxHeight: "80%" }}>
          <View style={{ padding: space.xl, gap: space.lg }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Icon size={18} color={c.accent} />
              <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" }}>{t.confirmKind[confirm.kind] ?? confirm.kind}</Text>
            </View>
            <Text accessibilityRole="header" style={{ color: c.text, fontSize: type.base + 2, fontWeight: "600", lineHeight: 24 }}>
              {confirm.title}
            </Text>
            <Text style={{ color: c.text3, fontSize: type.small }}>{t.confirmBy(confirm.by)}</Text>
            {confirm.detail.length > 0 ? (
              <ScrollView style={{ maxHeight: 220, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.list }} contentContainerStyle={{ padding: space.lg, gap: 4 }}>
                {confirm.detail.map((line, at) => (
                  <Text key={at} selectable style={{ color: c.text2, fontFamily: mono, fontSize: type.tiny + 1, lineHeight: 18 }}>
                    {line}
                  </Text>
                ))}
              </ScrollView>
            ) : null}
            {failed === confirm.id ? <Text style={{ color: c.danger, fontSize: type.small }}>{t.confirmFailed}</Text> : null}
            <View style={{ flexDirection: "row", gap: space.md }}>
              <Button kind="plain" label={t.confirmNo} disabled={busy} onPress={() => answer(false)} style={{ flex: 1 }} />
              <Button label={t.confirmYes[confirm.kind] ?? t.confirmYes.push!} disabled={busy} onPress={() => answer(true)} style={{ flex: 1 }} />
            </View>
            <Text style={{ color: c.textOff, fontSize: type.tiny, textAlign: "center" }}>{t.confirmNote}</Text>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
