// Git for a thread's repos, from the thread's menu: where each stands, and a
// commit, fetch, pull or push in one. The computer runs every step and says
// what git said.
import { ArrowDown, ArrowUp, GitBranch, GitCommitHorizontal, RefreshCw } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { useSession } from "../session";
import { mono, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { GitOp, GitRepo } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";
import { Sheet } from "./Sheet";

function Step(props: { label: string; icon: React.ReactNode; count?: number; busy: boolean; disabled: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.label} disabled={props.disabled} onPress={() => (tap(), props.onPress())} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: TOUCH, borderRadius: 13, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.raised : c.surface, opacity: props.disabled && !props.busy ? 0.45 : 1 })}>
      {props.busy ? <ActivityIndicator size="small" color={c.text3} /> : props.icon}
      <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>{props.label}</Text>
      {props.count ? <Text style={{ color: c.accent, fontSize: type.tiny, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{props.count}</Text> : null}
    </Pressable>
  );
}

function Repo(props: { repo: GitRepo; busy: GitOp | null; locked: boolean; said?: { ok: boolean; message: string }; onDo: (op: GitOp, message?: string) => void }) {
  const { c } = useTheme();
  const { repo, busy } = props;
  const [message, setMessage] = useState("");
  const off = props.locked || !!repo.error;
  return (
    <View style={{ gap: space.md, padding: space.lg, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.list }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.base, fontWeight: "700" }}>
          {repo.name}
        </Text>
        <View style={{ flex: 1 }} />
        {repo.changed > 0 ? (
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
      <Text style={{ color: repo.error || repo.conflicts > 0 ? c.warning : c.text3, fontSize: type.small }}>{repo.error ? repo.error : repo.conflicts > 0 ? t.gitConflicts(repo.conflicts) : repo.changed > 0 ? t.gitChanged(repo.changed) : t.gitClean}</Text>
      {repo.changed > 0 && !repo.error ? (
        <View style={{ flexDirection: "row", gap: space.md }}>
          <TextInput value={message} onChangeText={setMessage} editable={!off} maxLength={2000} placeholder={t.gitMessage} placeholderTextColor={c.textOff} accessibilityLabel={t.gitMessage} style={{ flex: 1, minHeight: TOUCH, color: c.text, fontSize: type.small, backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: 13, paddingHorizontal: space.lg }} />
          <Button label={t.gitCommit} icon={busy === "commit" ? <ActivityIndicator size="small" color={c.onAccent} /> : <GitCommitHorizontal size={16} color={c.onAccent} />} disabled={off || !message.trim()} onPress={() => (props.onDo("commit", message.trim()), setMessage(""))} />
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: space.md }}>
        <Step label={t.gitFetch} icon={<RefreshCw size={14} color={c.text2} />} busy={busy === "fetch"} disabled={off} onPress={() => props.onDo("fetch")} />
        <Step label={t.gitPull} icon={<ArrowDown size={15} color={c.text2} />} count={repo.behind} busy={busy === "pull"} disabled={off || !repo.upstream} onPress={() => props.onDo("pull")} />
        <Step label={t.gitPush} icon={<ArrowUp size={15} color={c.text2} />} count={repo.ahead} busy={busy === "push"} disabled={off} onPress={() => props.onDo("push")} />
      </View>
      {props.said ? (
        <Text selectable numberOfLines={6} style={{ color: props.said.ok ? c.text3 : c.danger, fontSize: type.tiny, fontFamily: mono, lineHeight: 17 }}>
          {props.said.message || (props.said.ok ? t.gitDone : t.gitFailed)}
        </Text>
      ) : null}
    </View>
  );
}

export function GitSheet(props: { thread: string; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [repos, setRepos] = useState<GitRepo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<{ repo: string; op: GitOp } | null>(null);
  const [said, setSaid] = useState<Record<string, { ok: boolean; message: string }>>({});

  const read = useCallback(
    () =>
      ask({ verb: "git", thread: props.thread }).then(
        (done) => (setRepos(done.git ?? []), setFailed(false)),
        () => setFailed(true),
      ),
    [ask, props.thread],
  );
  useEffect(() => void read(), [read]);

  const run = async (repo: string, op: GitOp, message?: string) => {
    setBusy({ repo, op });
    const done = await ask({ verb: "gitDo", thread: props.thread, repo, op, ...(message ? { message } : {}) }).then(
      (answer) => answer.gitDone ?? { ok: false, message: "" },
      () => ({ ok: false, message: "" }),
    );
    setSaid((now) => ({ ...now, [repo]: done }));
    await read();
    setBusy(null);
  };

  return (
    <Sheet tall flush onClose={props.onClose} title={t.git} lead={<GitBranch size={18} color={c.text2} />}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        {failed ? <Text style={{ color: c.danger, fontSize: type.small }}>{t.gitUnread}</Text> : null}
        {!repos && !failed ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
        {repos && repos.length === 0 ? <Text style={{ color: c.text3, fontSize: type.base, textAlign: "center", marginTop: space.xxl }}>{t.gitNone}</Text> : null}
        {(repos ?? []).map((repo) => (
          <Repo key={repo.id} repo={repo} busy={busy?.repo === repo.id ? busy.op : null} locked={busy !== null} said={said[repo.id]} onDo={(op, message) => void run(repo.id, op, message)} />
        ))}
      </ScrollView>
    </Sheet>
  );
}
