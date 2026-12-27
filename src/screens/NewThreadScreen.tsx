import { Check, ChevronLeft, Folder, MessageSquare } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { NotDone } from "../client";
import { useSession } from "../session";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { Banner, Button } from "../ui/parts";
import { words as t } from "../words";

/** A new thread: which project, and what to work on. It runs on the computer's own defaults. */
export function NewThreadScreen(props: { project?: string; onBack: () => void; onStarted: (thread: string) => void }) {
  const { c } = useTheme();
  const { projects, start, offline, engine } = useSession();
  const [picked, setPicked] = useState<string | undefined>(props.project ?? projects[0]?.id);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const said = text.trim();
  // A slash command is the agent's own to run, and the computer refuses one from a phone.
  const slash = said.startsWith("/");
  const project = projects.find((one) => one.id === picked) ?? projects[0];

  const go = async () => {
    if (!project || !said || slash || busy) return;
    setBusy(true);
    setRefused(null);
    try {
      props.onStarted(await start(project.id, said));
    } catch (error) {
      setRefused(error instanceof NotDone && error.message ? t.notStarted(error.message) : t.notStartedUnknown);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingRight: space.xl, paddingLeft: space.sm, minHeight: TOUCH + 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={6} onPress={props.onBack} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <ChevronLeft size={24} color={c.text} />
        </Pressable>
        <Text accessibilityRole="header" style={{ flex: 1, color: c.text, fontSize: type.base, fontWeight: "600" }}>
          {t.newThread}
        </Text>
      </View>
      {offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.xl, gap: space.xl }}>
          <TextInput
            multiline
            autoFocus
            value={text}
            onChangeText={setText}
            editable={!busy}
            placeholder={t.newThreadAsk}
            accessibilityLabel={t.newThreadAsk}
            placeholderTextColor={c.textOff}
            textAlignVertical="top"
            style={{ minHeight: 132, maxHeight: 260, color: c.text, fontSize: type.base, lineHeight: 22, backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.xl, padding: space.xl }}
          />
          {slash ? <Text style={{ color: c.warning, fontSize: type.small }}>{t.noSlash}</Text> : null}
          {refused ? <Text style={{ color: c.warning, fontSize: type.small }}>{refused}</Text> : null}

          <View style={{ gap: space.md }}>
            <Text style={{ color: c.text3, fontSize: type.small, fontWeight: "600", paddingHorizontal: space.sm }}>{t.newThreadWhere}</Text>
            <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}>
              {projects.map((one, index) => {
                const on = one.id === project?.id;
                const Icon = one.name ? Folder : MessageSquare;
                return (
                  <Pressable
                    key={one.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setPicked(one.id)}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 4, paddingHorizontal: space.xl, backgroundColor: pressed ? c.raised : c.surface, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.border })}
                  >
                    <Icon size={16} color={on ? c.text : c.text3} />
                    <Text numberOfLines={1} style={{ flex: 1, color: on ? c.text : c.text2, fontSize: type.base, fontWeight: on ? "600" : "400" }}>
                      {one.name || t.noProject}
                    </Text>
                    {on ? <Check size={18} color={c.accent} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Button label={busy ? t.starting : t.startThread} disabled={!project || !said || slash || busy || offline || !engine} onPress={() => void go()} />
          <Text style={{ color: c.textOff, fontSize: type.small, lineHeight: 19, paddingHorizontal: space.sm }}>{t.newThreadNote}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
