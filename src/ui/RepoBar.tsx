// The repos a thread works in, under its message box as on the desktop: how
// many, and how far their base has moved on. It opens where each one stands,
// with a way to merge the base in and to put repos on the thread or take them
// off. The computer does every step and says what came of it.
import { Check, ChevronDown, Folder, FolderGit2, GitBranch, GitMerge, Plus, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { NotDone } from "../client";
import { remember, seenRepos } from "../kept";
import { useSession } from "../session";
import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { Act, Done, GitRepo, ThreadRepo } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";
import { Sheet, SheetGroup, SheetRow } from "./Sheet";

type Said = { ok: boolean; message: string };

/** How many commits [repo]'s base has that can be merged into its branch. A computer that does not tell the base offers no merge. */
const toMerge = (repo: GitRepo): number => (!repo.error && repo.base && repo.branch && repo.branch !== repo.base ? (repo.behindBase ?? 0) : 0);

function Repo(props: { repo: GitRepo }) {
  const { c } = useTheme();
  const { repo } = props;
  const wrong = !!repo.error || repo.conflicts > 0;
  return (
    <View style={{ gap: space.sm, padding: space.lg, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.list }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base, fontWeight: "700" }}>
          {repo.name}
        </Text>
        {repo.added + repo.removed > 0 ? (
          <Text style={{ fontSize: type.tiny, fontFamily: mono, fontVariant: ["tabular-nums"] }}>
            <Text style={{ color: c.success }}>+{repo.added}</Text>
            <Text style={{ color: c.danger }}> -{repo.removed}</Text>
          </Text>
        ) : null}
      </View>
      {repo.branch ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <GitBranch size={13} color={c.textOff} />
          <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
            {repo.branch}
          </Text>
        </View>
      ) : null}
      <Text style={{ color: wrong ? c.warning : c.text3, fontSize: type.small }}>{repo.error ? repo.error : repo.conflicts > 0 ? t.gitConflicts(repo.conflicts) : repo.changed > 0 ? t.gitChanged(repo.changed) : t.gitClean}</Text>
      {toMerge(repo) > 0 ? <Text style={{ color: c.accent, fontSize: type.small }}>{t.reposBehindBase(toMerge(repo), repo.base!)}</Text> : null}
    </View>
  );
}

function RepoSheet(props: { thread: string; repos: GitRepo[]; working: boolean; off: boolean; waiting: boolean; merging: boolean; said: Said | null; onMerge: () => void; onUnqueue: () => void; onRead: () => Promise<void>; onChanges: () => void; onGit: () => void; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const { thread, repos, onRead } = props;
  // Null where the computer does not say: an older one, or a thread on another computer.
  const [all, setAll] = useState<ThreadRepo[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<ThreadRepo | null>(null);
  const names = repos.map((one) => one.id).join();
  useEffect(() => {
    let live = true;
    ask({ verb: "repos", thread }).then((done) => live && setAll(done.repos ?? null), () => undefined);
    return () => {
      live = false;
    };
  }, [ask, thread, names]);

  const set = async (repo: ThreadRepo, on: boolean) => {
    setLeaving(null);
    setRefused(null);
    setBusy(repo.id);
    try {
      const done = await ask({ verb: "repoSet", thread, repo: repo.id, on });
      setAll(done.repos ?? null);
      await onRead();
    } catch (error) {
      setRefused(error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown);
    }
    setBusy(null);
  };

  const behind = repos.filter((one) => toMerge(one) > 0);
  return (
    <Sheet onClose={props.onClose} title={leaving ? t.repoOff(leaving.name) : t.repos}>
      {leaving ? (
        <View style={{ gap: space.xl }}>
          <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 22 }}>{t.repoOffAsk}</Text>
          <View style={{ flexDirection: "row", gap: space.md }}>
            <Button kind="plain" label={t.cancel} onPress={() => setLeaving(null)} style={{ flex: 1 }} />
            <Button label={t.repoOffYes} disabled={props.off} onPress={() => void set(leaving, false)} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: space.lg }}>
          {repos.map((repo) => (
            <Repo key={repo.id} repo={repo} />
          ))}
          {repos.length === 0 ? <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22 }}>{t.reposNone}</Text> : null}
          {props.waiting ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Text style={{ flex: 1, color: c.text3, fontSize: type.small, lineHeight: 19 }}>{t.mergeWaits}</Text>
              <Button kind="quiet" label={t.cancel} onPress={props.onUnqueue} />
            </View>
          ) : behind.length > 0 || props.merging ? (
            <View style={{ gap: space.sm }}>
              <Button label={behind.length > 1 ? t.mergeEvery : t.mergeBase(behind[0]?.base ?? "")} icon={props.merging ? <ActivityIndicator size="small" color={c.onAccent} /> : <GitMerge size={16} color={c.onAccent} />} disabled={props.off || props.merging} onPress={props.onMerge} />
              {props.working && !props.merging ? <Text style={{ color: c.text3, fontSize: type.tiny, textAlign: "center" }}>{t.mergeAfter}</Text> : null}
            </View>
          ) : null}
          {props.said ? (
            <Text selectable accessibilityRole="alert" style={{ color: props.said.ok ? c.text2 : c.warning, fontSize: type.small, lineHeight: 19 }}>
              {props.said.message}
            </Text>
          ) : null}
          {repos.length > 0 ? (
            <SheetGroup>
              <SheetRow first icon={<Folder size={17} color={c.text2} />} label={t.seeChanges} detail={t.seeChangesAbout} onPress={props.onChanges} />
              <SheetRow icon={<GitBranch size={17} color={c.text2} />} label={t.git} detail={t.gitAbout} onPress={props.onGit} />
            </SheetGroup>
          ) : null}
          {all && all.length > 0 ? (
            <View style={{ gap: space.md }}>
              <Text style={{ color: c.text3, fontSize: type.small, fontWeight: "600" }}>{t.reposOfProject}</Text>
              <SheetGroup>
                {all.map((repo, index) => (
                  <SheetRow
                    key={repo.id}
                    first={index === 0}
                    off={props.off || busy !== null}
                    icon={<FolderGit2 size={17} color={repo.on ? c.accent : c.text2} />}
                    label={repo.name}
                    detail={repo.on ? t.repoIsOn : t.repoIsOff}
                    end={busy === repo.id ? <ActivityIndicator size="small" color={c.text3} /> : repo.on ? <X size={16} color={c.text3} /> : <Plus size={16} color={c.accent} />}
                    onPress={() => (repo.on ? setLeaving(repo) : void set(repo, true))}
                  />
                ))}
              </SheetGroup>
            </View>
          ) : null}
          {refused ? (
            <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.small }}>
              {refused}
            </Text>
          ) : null}
        </ScrollView>
      )}
    </Sheet>
  );
}

/** [stamp] changes when the repos may have: the bar then reads them again. */
export function RepoBar(props: { thread: string; working: boolean; stamp: string; off: boolean; onChanges: () => void; onGit: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const { thread, working, stamp, off } = props;
  const [repos, setRepos] = useState<GitRepo[] | null>(() => seenRepos.get(thread) ?? null);
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [merging, setMerging] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const latest = useRef(0);

  const read = useCallback(async () => {
    const mine = ++latest.current;
    const done = await ask({ verb: "git", thread } satisfies Act).catch((): Done => ({}));
    // An answer overtaken by a later ask tells how things were before it.
    if (!done.git || mine !== latest.current) return;
    remember(seenRepos, thread, done.git);
    setRepos(done.git);
  }, [ask, thread]);
  useEffect(() => void read(), [read, working, stamp, off]);

  const merge = useCallback(async () => {
    setWaiting(false);
    setSaid(null);
    setMerging(true);
    const done = await ask({ verb: "mergeBase", thread }).then(
      (answer): Said => answer.gitDone ?? { ok: false, message: t.notSentUnknown },
      (error): Said => ({ ok: false, message: error instanceof NotDone && error.message ? t.notSent(error.message) : t.notSentUnknown }),
    );
    setSaid(done);
    await read();
    setMerging(false);
  }, [ask, thread, read]);
  // The computer merges nothing under an agent at work, so a merge asked then goes when its turn ends.
  useEffect(() => {
    if (!waiting || working || off) return;
    const timer = setTimeout(() => void merge(), 400);
    return () => clearTimeout(timer);
  }, [waiting, working, off, merge]);

  const behind = (repos ?? []).reduce((most, one) => Math.max(most, toMerge(one)), 0);
  const failed = said !== null && !said.ok;
  const label = !repos ? "" : repos.length === 0 ? t.reposAdd : behind > 0 ? t.reposBehind(repos.length, behind) : t.reposCount(repos.length);
  const tone = failed ? c.warning : behind > 0 ? c.accent : c.text3;
  return (
    // Its height is there before its words are, so the box above never jumps.
    <View style={{ height: 38, flexDirection: "row", alignItems: "flex-start", paddingHorizontal: space.lg, backgroundColor: c.bg }}>
      {repos ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={t.repos} hitSlop={{ top: 4, bottom: TOUCH - 34 }} onPress={() => (tap(), setOpen(true), void read())} style={({ pressed }) => ({ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 6, height: 30, paddingHorizontal: space.md, borderRadius: radius.lg, backgroundColor: pressed ? c.raised : "transparent" })}>
          {merging || waiting ? <ActivityIndicator size="small" color={c.text3} /> : said?.ok ? <Check size={14} color={c.success} /> : <FolderGit2 size={14} color={tone} />}
          <Text numberOfLines={1} style={{ flexShrink: 1, color: tone, fontSize: type.small, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
            {merging ? t.mergeRuns : waiting ? t.mergeQueued : label}
          </Text>
          <ChevronDown size={13} color={c.textOff} />
        </Pressable>
      ) : null}
      {open && repos ? (
        <RepoSheet
          thread={thread}
          repos={repos}
          working={working}
          off={off}
          waiting={waiting}
          merging={merging}
          said={said}
          onMerge={() => (working ? (setSaid(null), setWaiting(true)) : void merge())}
          onUnqueue={() => setWaiting(false)}
          onRead={read}
          onChanges={() => (setOpen(false), props.onChanges())}
          onGit={() => (setOpen(false), props.onGit())}
          onClose={() => (setOpen(false), setSaid(null))}
        />
      ) : null}
    </View>
  );
}
