import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "../session";
import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import { Banner, Button } from "../ui/parts";
import type { PhoneDiffFile, PhoneTurn } from "../wire";
import { words as t } from "../words";

/** Lines added and taken out, as the desktop counts them. */
function Counts(props: { added: number; removed: number }) {
  const { c } = useTheme();
  return (
    <Text style={{ fontSize: type.tiny, fontFamily: mono, fontVariant: ["tabular-nums"] }}>
      <Text style={{ color: c.success }}>+{props.added}</Text>
      <Text style={{ color: c.textOff }}> </Text>
      <Text style={{ color: c.danger }}>-{props.removed}</Text>
    </Text>
  );
}

/** One changed file: its name, then its lines, which scroll sideways rather than wrap. */
function FileDiffView(props: { file: PhoneDiffFile }) {
  const { c } = useTheme();
  const { file } = props;
  const [open, setOpen] = useState(true);
  const lines = file.hunks?.split("\n") ?? [];
  const empty = file.binary ? t.diffBinary : file.hunks === undefined ? t.diffTooBig : lines.length === 0 || file.hunks === "" ? t.diffEmpty : null;
  return (
    <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((was) => !was)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.lg, backgroundColor: pressed ? c.raised : "transparent" })}>
        <View style={{ flex: 1, paddingVertical: space.md }}>
          <Text numberOfLines={2} style={{ color: c.text, fontSize: type.small, fontFamily: mono }}>
            {file.path}
          </Text>
          {file.oldPath ? <Text style={{ color: c.textOff, fontSize: type.tiny }}>{t.renamedFrom(file.oldPath)}</Text> : null}
        </View>
        <Counts added={file.added} removed={file.removed} />
        <ChevronRight size={14} color={c.textOff} style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }} />
      </Pressable>
      {!open ? null : empty ? (
        <Text style={{ color: c.text3, fontSize: type.small, padding: space.lg, borderTopWidth: 1, borderTopColor: c.border }}>{empty}</Text>
      ) : (
        <ScrollView horizontal style={{ borderTopWidth: 1, borderTopColor: c.border }} contentContainerStyle={{ paddingVertical: space.md, minWidth: "100%" }}>
          <View style={{ minWidth: "100%" }}>
            {lines.map((line, index) => {
              const added = line.startsWith("+");
              const removed = line.startsWith("-");
              return (
                <Text key={index} style={{ color: added ? c.success : removed ? c.danger : c.text3, backgroundColor: added ? c.successSubtle : removed ? c.dangerSubtle : "transparent", fontFamily: mono, fontSize: type.tiny, lineHeight: 18, paddingHorizontal: space.lg }}>
                  {line || " "}
                </Text>
              );
            })}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

type Opened = { turn: PhoneTurn; repo: string };

/** What a thread's turns changed: the turns, then one turn's files in one repo. Nothing here can change a file. */
export function ChangesScreen(props: { thread: string; onBack: () => void }) {
  const { c } = useTheme();
  const { ask, offline, engine } = useSession();
  const { thread } = props;
  const [turns, setTurns] = useState<PhoneTurn[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [diff, setDiff] = useState<{ files: PhoneDiffFile[]; cut: boolean } | null>(null);
  const [again, setAgain] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    ask({ verb: "changes", thread }).then(
      (done) => live && setTurns(done.turns ?? []),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [ask, thread, again]);

  useEffect(() => {
    if (!opened) return;
    let live = true;
    setDiff(null);
    setFailed(false);
    ask({ verb: "diff", thread, turn: opened.turn.id, repo: opened.repo }).then(
      (done) => live && setDiff({ files: done.files ?? [], cut: done.cut === true }),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [ask, thread, opened, again]);

  const back = () => (opened ? (setOpened(null), setDiff(null), setFailed(false)) : props.onBack());
  const note = { color: c.text3, fontSize: type.small, textAlign: "center", paddingTop: space.xxl } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingRight: space.xl, paddingLeft: space.sm, minHeight: TOUCH + 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={6} onPress={back} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <ChevronLeft size={24} color={c.text} />
        </Pressable>
        <View style={{ flex: 1, gap: 1 }}>
          <Text accessibilityRole="header" numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: "600" }}>
            {opened ? t.turnNumber(opened.turn.number) : t.changes}
          </Text>
          {opened ? (
            <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>
              {opened.repo}
            </Text>
          ) : null}
        </View>
      </View>
      {offline ? <Banner words={t.offline} /> : engine ? null : <Banner words={t.engineRestarting} />}

      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        {failed ? (
          <View style={{ gap: space.lg, paddingTop: space.xl }}>
            <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.small, textAlign: "center" }}>
              {t.changesUnread}
            </Text>
            <Button kind="plain" label={t.tryAgain} onPress={() => setAgain((n) => n + 1)} />
          </View>
        ) : opened ? (
          diff === null ? (
            <Text style={note}>{t.loading}</Text>
          ) : (
            <>
              {diff.cut ? <Text style={{ color: c.warning, fontSize: type.small }}>{t.diffCut}</Text> : null}
              {diff.files.length === 0 ? <Text style={note}>{t.diffEmpty}</Text> : null}
              {diff.files.map((file) => (
                <FileDiffView key={file.path} file={file} />
              ))}
            </>
          )
        ) : turns === null ? (
          <Text style={note}>{t.loading}</Text>
        ) : turns.length === 0 ? (
          <Text style={note}>{t.noChanges}</Text>
        ) : (
          turns.map((turn) => (
            <View key={turn.id} style={{ gap: space.md }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.md, paddingHorizontal: space.sm }}>
                <Text style={{ color: c.text2, fontSize: type.small, fontWeight: "600" }}>{t.turnNumber(turn.number)}</Text>
                {turn.live ? <Text style={{ color: c.accent, fontSize: type.tiny }}>{t.turnLive}</Text> : null}
              </View>
              {turn.prompt ? (
                <Text numberOfLines={2} style={{ color: c.text3, fontSize: type.small, lineHeight: 19, paddingHorizontal: space.sm }}>
                  {turn.prompt}
                </Text>
              ) : null}
              <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}>
                {turn.repos.map((repo, index) => (
                  <Pressable
                    key={repo.name}
                    accessibilityRole="button"
                    disabled={repo.failed}
                    onPress={() => setOpened({ turn, repo: repo.name })}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 8, paddingHorizontal: space.xl, backgroundColor: pressed ? c.raised : c.surface, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.border })}
                  >
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text numberOfLines={1} style={{ color: c.text, fontSize: type.base }}>
                        {repo.name}
                      </Text>
                      <Text style={{ color: repo.failed ? c.warning : c.text3, fontSize: type.tiny }}>{repo.failed ? t.repoUnread : t.filesChanged(repo.files)}</Text>
                    </View>
                    {repo.failed ? null : <Counts added={repo.added} removed={repo.removed} />}
                    {repo.failed ? null : <ChevronRight size={16} color={c.textOff} />}
                  </Pressable>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
