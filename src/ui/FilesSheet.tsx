// A thread's files, from the thread's menu: its repos, their folders, and a
// text file to read or edit. The computer holds every path to the thread's
// own checkouts and saves only over the version that was read.
import { ChevronRight, File as FileIcon, Folder, FolderGit2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { useSession } from "../session";
import { mono, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { FileEntry, GitRepo, PhoneFile } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";
import { Sheet } from "./Sheet";

const sized = (bytes: number): string => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

function Row(props: { icon: React.ReactNode; name: string; note?: string; first: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => (tap(), props.onPress())} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 4, paddingHorizontal: space.xl, borderTopWidth: props.first ? 0 : 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
      {props.icon}
      <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base }}>
        {props.name}
      </Text>
      {props.note ? <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{props.note}</Text> : <ChevronRight size={16} color={c.textOff} />}
    </Pressable>
  );
}

/** One text file: read, changed and saved. */
function Editor(props: { thread: string; repo: string; path: string }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [file, setFile] = useState<PhoneFile | null>(null);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; words: string } | null>(null);
  const read = useCallback(
    () =>
      ask({ verb: "file", thread: props.thread, repo: props.repo, path: props.path }).then(
        (done) => {
          const got = done.file ?? { kind: "refused" as const, why: "failed" };
          setFile(got);
          if (got.kind === "text") setText(got.text);
        },
        () => setFile({ kind: "refused", why: "failed" }),
      ),
    [ask, props.thread, props.repo, props.path],
  );
  useEffect(() => void read(), [read]);

  if (!file) return <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} />;
  if (file.kind === "refused") return <Text style={{ color: c.text3, fontSize: type.base, textAlign: "center", margin: space.xxl }}>{t.fileRefused[file.why] ?? t.fileRefused.failed}</Text>;
  const changed = text !== file.text;
  const save = async () => {
    setSaving(true);
    const saved = await ask({ verb: "fileSave", thread: props.thread, repo: props.repo, path: props.path, text, version: file.version }).then(
      (done) => done.saved ?? { ok: false as const, why: "failed" },
      () => ({ ok: false as const, why: "failed" }),
    );
    setSaving(false);
    if (saved.ok) return (setFile({ kind: "text", text, version: saved.version }), setSaid({ ok: true, words: t.fileSaved }));
    setSaid({ ok: false, words: saved.why === "changed" ? t.fileChanged : (t.fileRefused[saved.why] ?? t.fileRefused.failed) });
  };
  return (
    <View style={{ flex: 1 }}>
      <TextInput multiline value={text} onChangeText={(next) => (setText(next), setSaid(null))} autoCapitalize="none" autoCorrect={false} spellCheck={false} accessibilityLabel={props.path} textAlignVertical="top" scrollEnabled style={{ flex: 1, color: c.text, fontFamily: mono, fontSize: type.small, lineHeight: 19, padding: space.xl }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: c.border }}>
        <Text numberOfLines={2} style={{ flex: 1, color: said ? (said.ok ? c.success : c.danger) : c.textOff, fontSize: type.tiny }}>
          {said ? said.words : changed ? t.fileUnsaved : ""}
        </Text>
        {said && !said.ok ? <Button kind="plain" label={t.fileReload} onPress={() => (setSaid(null), setFile(null), void read())} /> : null}
        <Button label={t.save} disabled={!changed || saving} onPress={() => void save()} />
      </View>
    </View>
  );
}

export function FilesSheet(props: { thread: string; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [repos, setRepos] = useState<GitRepo[] | null>(null);
  const [repo, setRepo] = useState<GitRepo | null>(null);
  const [path, setPath] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [entries, setEntries] = useState<FileEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    ask({ verb: "git", thread: props.thread }).then(
      (done) => {
        const found = (done.git ?? []).filter((one) => !one.error);
        setRepos(found);
        // One repo needs no picking.
        if (found.length === 1) setRepo(found[0]!);
      },
      () => setFailed(true),
    );
  }, [ask, props.thread]);

  useEffect(() => {
    if (!repo) return;
    let live = true;
    setEntries(null);
    ask({ verb: "files", thread: props.thread, repo: repo.id, ...(path ? { path } : {}) }).then(
      (done) => live && (setEntries(done.folder?.entries ?? []), setFailed(false)),
      () => live && setFailed(true),
    );
    return () => void (live = false);
  }, [ask, props.thread, repo, path]);

  const up = () => {
    if (open) return setOpen(null);
    if (path) return setPath(path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
    setRepo(null);
  };
  const canUp = !!open || !!path || (!!repo && (repos?.length ?? 0) > 1);
  const where = open ?? (repo ? [repo.name, path].filter(Boolean).join("/") : "");
  const sorted = [...(entries ?? [])].sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name));

  return (
    <Sheet tall flush onClose={props.onClose} title={open ? open.slice(open.lastIndexOf("/") + 1) : t.files} subtitle={where || undefined} lead={<Folder size={18} color={c.text2} />} trail={canUp ? <Button kind="quiet" label={t.back} onPress={up} /> : undefined}>
      {failed ? <Text style={{ color: c.danger, fontSize: type.small, margin: space.xl }}>{t.filesUnread}</Text> : null}
      {open && repo ? (
        <Editor key={open} thread={props.thread} repo={repo.id} path={open} />
      ) : !repo ? (
        <ScrollView>
          {!repos && !failed ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
          {repos && repos.length === 0 ? <Text style={{ color: c.text3, fontSize: type.base, textAlign: "center", margin: space.xxl }}>{t.gitNone}</Text> : null}
          {(repos ?? []).map((one, at) => (
            <Row key={one.id} first={at === 0} icon={<FolderGit2 size={18} color={c.text2} />} name={one.name} onPress={() => (setPath(""), setRepo(one))} />
          ))}
        </ScrollView>
      ) : (
        <ScrollView>
          {!entries && !failed ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
          {entries && entries.length === 0 ? <Text style={{ color: c.text3, fontSize: type.base, textAlign: "center", margin: space.xxl }}>{t.filesEmpty}</Text> : null}
          {sorted.map((one, at) => {
            const next = path ? `${path}/${one.name}` : one.name;
            return <Row key={one.name} first={at === 0} icon={one.dir ? <Folder size={18} color={c.accent} /> : <FileIcon size={18} color={c.text3} />} name={one.name} note={one.dir ? undefined : one.size !== undefined ? sized(one.size) : " "} onPress={() => (one.dir ? setPath(next) : setOpen(next))} />;
          })}
        </ScrollView>
      )}
    </Sheet>
  );
}
