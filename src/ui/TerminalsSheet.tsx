// A thread's open terminals, from the thread's menu: its shells and its
// runs, as plain lines, with a line to type and the keys a phone lacks.
import { ChevronRight, Play, SquareTerminal } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { NotDone } from "../client";
import { useSession } from "../session";
import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Term, TermKey } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";
import { Sheet } from "./Sheet";

const KEYS: [TermKey, string][] = [["ctrl-c", "Ctrl-C"], ["tab", "Tab"], ["esc", "Esc"], ["up", "↑"], ["down", "↓"], ["enter", "⏎"]];

function Screen(props: { thread: string; term: Term }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [shown, setShown] = useState<{ text: string; running: boolean } | null>(null);
  const [text, setText] = useState("");
  const [said, setSaid] = useState<string | null>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const atEnd = useRef(true);
  const id = props.term.id;

  const read = useCallback(
    () =>
      ask({ verb: "term", thread: props.thread, term: id }).then(
        (done) => done.term && setShown(done.term),
        () => undefined,
      ),
    [ask, props.thread, id],
  );
  useEffect(() => {
    void read();
    const timer = setInterval(() => void read(), 1_500);
    return () => clearInterval(timer);
  }, [read]);

  const type_ = async (what: { text?: string; key?: TermKey }) => {
    setSaid(null);
    atEnd.current = true;
    try {
      const done = await ask({ verb: "termType", thread: props.thread, term: id, ...what });
      if (done.term) setShown(done.term);
      // A command's first lines come a moment after the key.
      setTimeout(() => void read(), 500);
    } catch (error) {
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
    }
  };
  const ended = shown ? !shown.running : !props.term.running;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={list}
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ padding: space.lg }}
        scrollEventThrottle={64}
        onScroll={({ nativeEvent: e }) => (atEnd.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 40)}
        onContentSizeChange={() => atEnd.current && list.current?.scrollToEnd({ animated: false })}
      >
        {!shown ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
        <Text selectable style={{ color: c.text, fontFamily: mono, fontSize: 12, lineHeight: 17 }}>
          {shown?.text.replace(/\n+$/, "") ?? ""}
        </Text>
      </ScrollView>
      {said || ended ? <Text style={{ color: said ? c.danger : c.textOff, fontSize: type.tiny, paddingHorizontal: space.lg, paddingTop: space.sm }}>{said ?? t.termEnded}</Text> : null}
      <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md }}>
        {KEYS.map(([key, label]) => (
          <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} disabled={ended} onPress={() => (tap(), void type_({ key }))} style={({ pressed }) => ({ minWidth: 46, height: 36, alignItems: "center", justifyContent: "center", paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface, opacity: ended ? 0.4 : 1 })}>
            <Text style={{ color: c.text2, fontSize: type.small, fontFamily: mono }}>{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg }}>
        <TextInput value={text} onChangeText={setText} editable={!ended} autoCapitalize="none" autoCorrect={false} spellCheck={false} placeholder={t.termType} placeholderTextColor={c.textOff} accessibilityLabel={t.termType} returnKeyType="send" blurOnSubmit={false} onSubmitEditing={() => (void type_({ ...(text ? { text } : {}), key: "enter" }), setText(""))} style={{ flex: 1, height: TOUCH, color: c.text, fontFamily: mono, fontSize: type.small, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingHorizontal: space.lg }} />
        <Button label={t.termRun} disabled={ended} onPress={() => (void type_({ ...(text ? { text } : {}), key: "enter" }), setText(""))} />
      </View>
    </View>
  );
}

export function TerminalsSheet(props: { thread: string; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [terms, setTerms] = useState<Term[] | null>(null);
  const [open, setOpen] = useState<Term | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    ask({ verb: "terms", thread: props.thread }).then(
      (done) => {
        const found = done.terms ?? [];
        setTerms(found);
        // One terminal needs no picking.
        if (found.length === 1) setOpen(found[0]!);
      },
      () => setFailed(true),
    );
  }, [ask, props.thread]);
  return (
    <Sheet tall flush onClose={props.onClose} title={open?.title ?? t.terms} lead={<SquareTerminal size={18} color={c.text2} />} trail={open && (terms?.length ?? 0) > 1 ? <Button kind="quiet" label={t.back} onPress={() => setOpen(null)} /> : undefined}>
      {open ? (
        <Screen key={open.id} thread={props.thread} term={open} />
      ) : (
        <ScrollView>
          {failed ? <Text style={{ color: c.danger, fontSize: type.small, margin: space.xl }}>{t.termsUnread}</Text> : null}
          {!terms && !failed ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
          {terms && terms.length === 0 ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl, lineHeight: 20 }}>{t.termsEmpty}</Text> : null}
          {(terms ?? []).map((one, at) => (
            <Pressable key={one.id} accessibilityRole="button" onPress={() => (tap(), setOpen(one))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 8, paddingHorizontal: space.xl, borderTopWidth: at === 0 ? 0 : 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
              {one.run ? <Play size={17} color={c.text2} /> : <SquareTerminal size={17} color={c.text2} />}
              <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base }}>
                {one.title}
              </Text>
              <Text style={{ color: one.running ? c.success : c.textOff, fontSize: type.tiny }}>{one.running ? t.termRunning : t.termEndedShort}</Text>
              <ChevronRight size={16} color={c.textOff} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}
