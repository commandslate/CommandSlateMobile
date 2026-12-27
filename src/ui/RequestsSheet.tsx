// The pull or merge requests from a thread's branches, from the thread's
// menu. Read only: a tap opens the request on its host.
import { ExternalLink, GitBranch, GitMerge, GitPullRequest, GitPullRequestClosed, GitPullRequestDraft } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from "react-native";

import { useSession } from "../session";
import { mono, space, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { PullRequest, Requests } from "../wire";
import { words as t } from "../words";
import { Sheet } from "./Sheet";

function One(props: { request: PullRequest }) {
  const { c } = useTheme();
  const r = props.request;
  const tone = r.state === "merged" ? c.accent : r.state === "closed" ? c.danger : r.draft ? c.text3 : c.success;
  const Icon = r.state === "merged" ? GitMerge : r.state === "closed" ? GitPullRequestClosed : r.draft ? GitPullRequestDraft : GitPullRequest;
  const facts = [r.draft && r.state === "open" ? t.prDraft : t.prState[r.state], r.into ? t.prInto(r.into) : null, r.review ? t.prReview[r.review] : null, r.checks ? t.prChecks(t.checkState[r.checks] ?? r.checks) : null].filter(Boolean);
  return (
    <Pressable accessibilityRole={r.url ? "link" : "text"} disabled={!r.url} onPress={() => (tap(), void Linking.openURL(r.url!))} style={({ pressed }) => ({ flexDirection: "row", gap: space.lg, padding: space.lg, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : c.surface })}>
      <Icon size={17} color={tone} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>
          {r.title}
          {r.number !== undefined ? <Text style={{ color: c.textOff, fontWeight: "400" }}>{` ${r.mergeRequest ? "!" : "#"}${r.number}`}</Text> : null}
        </Text>
        <Text style={{ color: c.text3, fontSize: type.tiny }}>{facts.join("  ·  ")}</Text>
      </View>
      {r.url ? <ExternalLink size={14} color={c.textOff} style={{ marginTop: 3 }} /> : null}
    </Pressable>
  );
}

export function RequestsSheet(props: { thread: string; onClose: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [repos, setRepos] = useState<Requests[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    ask({ verb: "prs", thread: props.thread }).then(
      (done) => setRepos(done.prs ?? []),
      () => setFailed(true),
    );
  }, [ask, props.thread]);
  return (
    <Sheet tall flush onClose={props.onClose} title={t.prs} lead={<GitPullRequest size={18} color={c.text2} />}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        {failed ? <Text style={{ color: c.danger, fontSize: type.small }}>{t.prsUnread}</Text> : null}
        {!repos && !failed ? <ActivityIndicator color={c.text3} style={{ marginTop: space.xxl }} /> : null}
        {repos && repos.length === 0 ? <Text style={{ color: c.text3, fontSize: type.base, textAlign: "center", marginTop: space.xxl }}>{t.gitNone}</Text> : null}
        {(repos ?? []).map((repo) => (
          <View key={repo.name} style={{ borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.list, overflow: "hidden" }}>
            <View style={{ padding: space.lg, gap: 4 }}>
              <Text numberOfLines={1} style={{ color: c.text, fontSize: type.base, fontWeight: "700" }}>
                {repo.name}
              </Text>
              {repo.branch ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <GitBranch size={13} color={c.textOff} />
                  <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
                    {repo.branch}
                  </Text>
                </View>
              ) : null}
              {repo.requests.length === 0 ? <Text style={{ color: c.text3, fontSize: type.small, marginTop: 4 }}>{t.prNote[repo.note] ?? t.prNote.none}</Text> : null}
            </View>
            {repo.requests.map((request, at) => (
              <One key={`${request.number ?? at}`} request={request} />
            ))}
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}
