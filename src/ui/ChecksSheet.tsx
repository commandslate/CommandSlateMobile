// The pipelines on a thread's branches, from the thread's menu: each repo's
// checks and how each one ended. Read again while one still runs.
import { Check, CircleDashed, CircleSlash, GitBranch, Workflow, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { useSession } from "../session";
import { mono, space, type, useTheme } from "../theme";
import type { CheckState, Checks } from "../wire";
import { words as t } from "../words";
import { Sheet } from "./Sheet";

function StateMark(props: { state: CheckState }) {
  const { c } = useTheme();
  if (props.state === "running") return <ActivityIndicator size="small" color={c.warning} />;
  if (props.state === "passed") return <Check size={16} color={c.success} strokeWidth={2.6} />;
  if (props.state === "failed") return <X size={16} color={c.danger} strokeWidth={2.6} />;
  if (props.state === "skipped") return <CircleSlash size={15} color={c.textOff} />;
  return <CircleDashed size={15} color={c.text3} />;
}

export function ChecksSheet(props: { thread: string; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [repos, setRepos] = useState<Checks[] | null>(null);
  const [failed, setFailed] = useState(false);
  const read = useCallback(
    () =>
      ask({ verb: "checks", thread: props.thread }).then(
        (done) => (setRepos(done.checks ?? []), setFailed(false)),
        () => setFailed(true),
      ),
    [ask, props.thread],
  );
  useEffect(() => void read(), [read]);
  const moving = (repos ?? []).some((repo) => repo.state === "running" || repo.state === "pending");
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => void read(), 15_000);
    return () => clearInterval(timer);
  }, [moving, read]);

  return (
    <Sheet tall flush onClose={props.onClose} title={t.checks} lead={<Workflow size={18} color={c.text2} />}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        {failed ? <Text style={{ color: c.danger, fontSize: type.small }}>{t.checksUnread}</Text> : null}
        {!repos && !failed ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
        {repos && repos.length === 0 ? <Text style={{ color: c.text3, fontSize: type.base, textAlign: "center", marginTop: space.xxl }}>{t.gitNone}</Text> : null}
        {(repos ?? []).map((repo) => (
          <View key={`${repo.name}:${repo.branch}`} style={{ borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.list, overflow: "hidden" }}>
            <View style={{ padding: space.lg, gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.base, fontWeight: "700" }}>
                  {repo.name}
                </Text>
                {repo.state ? (
                  <Text style={{ color: repo.state === "failed" ? c.danger : repo.state === "passed" ? c.success : repo.state === "skipped" ? c.textOff : c.warning, fontSize: type.tiny, fontWeight: "700" }}>{t.checkState[repo.state]}</Text>
                ) : null}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <GitBranch size={13} color={c.textOff} />
                <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
                  {repo.branch}
                </Text>
              </View>
              {repo.checks.length === 0 ? <Text style={{ color: c.text3, fontSize: type.small, marginTop: 4 }}>{t.checkNote[repo.note] ?? t.checkNote.none}</Text> : null}
            </View>
            {repo.checks.map((check, at) => (
              <View key={`${check.name}:${at}`} style={{ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: 42, paddingHorizontal: space.lg, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }}>
                <View style={{ width: 20, alignItems: "center" }}>
                  <StateMark state={check.state} />
                </View>
                <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.small }}>
                  {check.name}
                </Text>
                {check.optional ? <Text style={{ color: c.textOff, fontSize: type.tiny }}>{t.checkOptional}</Text> : null}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}
