// The thread a teammate proposes: start it as written, change its words
// first, or close the card. Its repo and branch are the teammate's to name.
import { GitBranch } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";

import { mono, radius, space, type, useTheme } from "../theme";
import type { MateChat } from "../wire";
import { words as t } from "../words";
import { Button, Card } from "./parts";

type Proposal = NonNullable<MateChat["proposal"]>;

export function ProposalCard(props: { proposal: Proposal; onStart: (edits?: { title: string; brief: string }) => Promise<void>; onDismiss: () => Promise<void> }) {
  const { c } = useTheme();
  const p = props.proposal;
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState(p.title);
  const [brief, setBrief] = useState(p.brief ?? "");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const run = (work: () => Promise<void>) => {
    setBusy(true);
    void work().finally(() => setBusy(false));
  };
  const waiting = busy || p.busy;
  const box = { color: c.text, fontSize: type.base, backgroundColor: c.bg, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md } as const;
  const where = [p.repo, p.branch].filter(Boolean).join("  ·  ");
  return (
    <Card tone="ask">
      <Text style={{ color: c.text3, fontSize: 11, fontWeight: "700", letterSpacing: 1.4 }}>{t.proposalEyebrow}</Text>
      {edit ? (
        <View style={{ gap: space.md }}>
          <TextInput value={title} onChangeText={setTitle} accessibilityLabel={t.proposalTitle} placeholder={t.proposalTitle} placeholderTextColor={c.textOff} maxLength={120} style={box} />
          <TextInput multiline value={brief} onChangeText={setBrief} accessibilityLabel={t.proposalBrief} placeholder={t.proposalBrief} placeholderTextColor={c.textOff} style={{ ...box, minHeight: 120, maxHeight: 260, textAlignVertical: "top", lineHeight: 21 }} />
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <Text style={{ color: c.text, fontSize: type.base, fontWeight: "700" }}>{p.title}</Text>
          {p.brief ? (
            <Text numberOfLines={open ? undefined : 5} onPress={() => setOpen(!open)} style={{ color: c.text2, fontSize: type.small, lineHeight: 20 }}>
              {p.brief}
            </Text>
          ) : null}
        </View>
      )}
      {where ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <GitBranch size={13} color={c.text3} />
          <Text numberOfLines={1} style={{ flex: 1, color: c.text3, fontFamily: mono, fontSize: type.tiny }}>
            {where}
          </Text>
        </View>
      ) : null}
      {waiting ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <ActivityIndicator size="small" color={c.text3} />
          <Text style={{ color: c.text3, fontSize: type.small }}>{t.proposalStarting}</Text>
        </View>
      ) : edit ? (
        <View style={{ flexDirection: "row", gap: space.md }}>
          <Button label={t.proposalStart} disabled={title.trim() === "" || brief.trim() === ""} onPress={() => run(() => props.onStart({ title: title.trim(), brief: brief.trim() }))} style={{ flex: 1 }} />
          <Button kind="plain" label={t.cancel} onPress={() => setEdit(false)} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", gap: space.md }}>
          <Button label={t.proposalStart} onPress={() => run(() => props.onStart())} style={{ flex: 1 }} />
          <Button kind="plain" label={t.proposalEdit} onPress={() => setEdit(true)} />
          <Button kind="quiet" label={t.proposalNotNow} onPress={() => run(props.onDismiss)} />
        </View>
      )}
    </Card>
  );
}
