// A thread's terminals, from the thread's menu: its shells and its runs, as
// plain lines, with a line to type, the keys a phone lacks, and a way to
// open one more or end one.
import { AArrowDown, AArrowUp, ChevronRight, Play, Plus, Share2, SquareTerminal, WrapText, X, Zap } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Share, Text, TextInput, View } from "react-native";

import { NotDone } from "../client";
import { useSession } from "../session";
import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Term, TermKey } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";
import { Sheet } from "./Sheet";

const KEYS: [TermKey, string][] = [
  ["ctrl-c", "^C"],
  ["esc", "Esc"],
  ["tab", "Tab"],
  ["up", "↑"],
  ["down", "↓"],
  ["left", "←"],
  ["right", "→"],
  ["enter", "⏎"],
  ["backspace", "⌫"],
  ["home", "Home"],
  ["end", "End"],
  ["pgup", "PgUp"],
  ["pgdn", "PgDn"],
  ["ctrl-d", "^D"],
  ["ctrl-z", "^Z"],
  ["ctrl-l", "^L"],
  ["ctrl-r", "^R"],
  ["shift-tab", "⇧Tab"],
  ["delete", "Del"],
];

function Tool(props: { label: string; lit?: boolean; danger?: boolean; words?: string; children?: ReactNode; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.label} accessibilityState={{ selected: !!props.lit }} hitSlop={4} onPress={() => (tap(), props.onPress())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, height: 32, minWidth: 36, justifyContent: "center", paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: props.lit ? c.accent : pressed ? c.raised : "transparent" })}>
      {props.children}
      {props.words ? <Text style={{ color: props.danger ? c.danger : props.lit ? c.bg : c.text2, fontSize: type.tiny, fontWeight: "600" }}>{props.words}</Text> : null}
    </Pressable>
  );
}

function Screen(props: { thread: string; term: Term; onEnded: (terms: Term[]) => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [shown, setShown] = useState<{ text: string; running: boolean } | null>(null);
  const [text, setText] = useState("");
  const [said, setSaid] = useState<string | null>(null);
  const [size, setSize] = useState(12);
  const [wrap, setWrap] = useState(true);
  /** Each character goes in as it is typed, for a program that reads keys. */
  const [live, setLive] = useState(false);
  /** The next letter typed goes in with Ctrl held. */
  const [ctrl, setCtrl] = useState(false);
  const [ending, setEnding] = useState(false);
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
  // An armed End stands down by itself.
  useEffect(() => {
    if (!ending) return;
    const timer = setTimeout(() => setEnding(false), 3_000);
    return () => clearTimeout(timer);
  }, [ending]);

  const send = async (what: { text?: string; key?: TermKey }) => {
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
  const typed = (next: string) => {
    const last = next.slice(-1).toLowerCase();
    if (ctrl && next.length > text.length && /^[a-z]$/.test(last)) return (setCtrl(false), void send({ key: `ctrl-${last}` }));
    if (live && next.length > text.length) return void send({ text: next.slice(text.length) });
    setText(next);
  };
  const run = () => (void send({ ...(text ? { text } : {}), key: "enter" }), setText(""));
  const end = async () => {
    if (!ending) return setEnding(true);
    try {
      props.onEnded((await ask({ verb: "termEnd", thread: props.thread, term: id })).terms ?? []);
    } catch (error) {
      setEnding(false);
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
    }
  };
  const ended = shown ? !shown.running : !props.term.running;
  const lines = shown?.text.replace(/\n+$/, "") ?? "";
  const body = (
    <Text selectable style={{ color: c.text, fontFamily: mono, fontSize: size, lineHeight: Math.round(size * 1.42) }}>
      {lines}
    </Text>
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: space.md, height: 40, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Tool label={t.termSmaller} onPress={() => setSize((now) => Math.max(9, now - 1))}>
          <AArrowDown size={17} color={c.text2} />
        </Tool>
        <Tool label={t.termBigger} onPress={() => setSize((now) => Math.min(18, now + 1))}>
          <AArrowUp size={17} color={c.text2} />
        </Tool>
        <Tool label={t.termWrap} lit={wrap} onPress={() => setWrap((now) => !now)}>
          <WrapText size={16} color={wrap ? c.bg : c.text2} />
        </Tool>
        <Tool label={t.termShare} onPress={() => void Share.share({ message: lines }).catch(() => undefined)}>
          <Share2 size={15} color={c.text2} />
        </Tool>
        <View style={{ flex: 1 }} />
        <Tool label={props.term.run ? t.termStop : t.termClose} danger words={ending ? t.termEndSure : props.term.run ? t.termStop : t.termClose} onPress={() => void end()}>
          <X size={15} color={c.danger} />
        </Tool>
      </View>
      <ScrollView
        ref={list}
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ padding: space.lg }}
        scrollEventThrottle={64}
        onScroll={({ nativeEvent: e }) => (atEnd.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 40)}
        onContentSizeChange={() => atEnd.current && list.current?.scrollToEnd({ animated: false })}
      >
        {!shown ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
        {wrap ? body : <ScrollView horizontal>{body}</ScrollView>}
      </ScrollView>
      {said || ended ? <Text style={{ color: said ? c.danger : c.textOff, fontSize: type.tiny, paddingHorizontal: space.lg, paddingTop: space.sm }}>{said ?? t.termEnded}</Text> : null}
      <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md }}>
        {[["ctrl", "Ctrl"] as const, ...KEYS].map(([key, label]) => {
          const lit = key === "ctrl" && ctrl;
          return (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: lit }} disabled={ended} onPress={() => (tap(), key === "ctrl" ? setCtrl((now) => !now) : void send({ key }))} style={({ pressed }) => ({ minWidth: 44, height: 38, alignItems: "center", justifyContent: "center", paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: lit ? c.accent : c.border, backgroundColor: lit ? c.accent : pressed ? c.raised : c.surface, opacity: ended ? 0.4 : 1 })}>
              <Text style={{ color: lit ? c.bg : key === "ctrl-c" ? c.danger : c.text2, fontSize: type.small, fontFamily: mono, fontWeight: key === "ctrl-c" ? "700" : "400" }}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg }}>
        <Tool label={t.termLive} lit={live} onPress={() => (setLive((now) => !now), setText(""))}>
          <Zap size={16} color={live ? c.bg : c.text2} />
        </Tool>
        <TextInput value={text} onChangeText={typed} editable={!ended} autoCapitalize="none" autoCorrect={false} spellCheck={false} placeholder={ctrl ? t.termCtrlNext : live ? t.termLiveType : t.termType} placeholderTextColor={c.textOff} accessibilityLabel={t.termType} returnKeyType="send" blurOnSubmit={false} onSubmitEditing={run} style={{ flex: 1, height: TOUCH, color: c.text, fontFamily: mono, fontSize: type.small, borderRadius: radius.lg, borderWidth: 1, borderColor: ctrl || live ? c.accent : c.border, backgroundColor: c.surface, paddingHorizontal: space.lg }} />
        <Button label={live ? "⏎" : t.termRun} disabled={ended} onPress={run} />
      </View>
    </View>
  );
}

export function TerminalsSheet(props: { thread: string; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [terms, setTerms] = useState<Term[] | null>(null);
  const [open, setOpen] = useState<Term | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    ask({ verb: "terms", thread: props.thread }).then(
      (done) => {
        const found = done.terms ?? [];
        setTerms(found);
        // One terminal needs no picking.
        if (found.length === 1) setOpen(found[0]!);
      },
      () => (setTerms([]), setSaid(t.termsUnread)),
    );
  }, [ask, props.thread]);
  const add = async () => {
    setOpening(true);
    setSaid(null);
    try {
      const done = await ask({ verb: "termOpen", thread: props.thread });
      setTerms(done.terms ?? []);
      setOpen(done.terms?.find((one) => one.id === done.opened) ?? null);
    } catch (error) {
      setSaid(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
    }
    setOpening(false);
  };
  return (
    <Sheet tall flush onClose={props.onClose} title={open?.title ?? t.terms} lead={<SquareTerminal size={18} color={c.text2} />} trail={open ? <Button kind="quiet" label={t.termAll} onPress={() => setOpen(null)} /> : undefined}>
      {open ? (
        <Screen key={open.id} thread={props.thread} term={open} onEnded={(left) => (setTerms(left), setOpen(null))} />
      ) : (
        <ScrollView>
          <Pressable accessibilityRole="button" disabled={opening} onPress={() => (tap(), void add())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 6, paddingHorizontal: space.xl, backgroundColor: pressed ? c.raised : "transparent", opacity: opening ? 0.5 : 1 })}>
            {opening ? <ActivityIndicator size="small" color={c.accent} /> : <Plus size={18} color={c.accent} />}
            <Text style={{ flex: 1, color: c.accent, fontSize: type.base, fontWeight: "600" }}>{t.termNew}</Text>
          </Pressable>
          {said ? <Text style={{ color: c.danger, fontSize: type.small, marginHorizontal: space.xl, marginBottom: space.md }}>{said}</Text> : null}
          {!terms ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
          {terms && terms.length === 0 && !said ? <Text style={{ color: c.text3, fontSize: type.small, textAlign: "center", margin: space.xxl, lineHeight: 20 }}>{t.termsEmpty}</Text> : null}
          {(terms ?? []).map((one) => (
            <Pressable key={one.id} accessibilityRole="button" onPress={() => (tap(), setOpen(one))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 8, paddingHorizontal: space.xl, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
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
