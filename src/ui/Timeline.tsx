// A chat's rows, as the desktop draws them and sized for a thumb: a turn's
// work folded behind one row, routine steps counted in clusters, a line per
// sub-agent that opens its own chat, a workflow's card, and a card for each
// file the agent showed.
import { Bot, ChevronRight, FileText, Globe, Image as ImageIcon, Layers, Sparkles, SquareTerminal, Workflow, X } from "lucide-react-native";
import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import { bareName, clusterCounts, liveActivity, stepKind, timelineOf, took, type Item } from "../timeline";
import { tap } from "../touch";
import type { ChatMessage, Shown, SubAgent, WorkflowRun } from "../wire";
import { words as t } from "../words";
import { count, Plan, span } from "./ChatParts";
import { Markdown } from "./Markdown";
import { Message, ToolStep } from "./Message";
import { Button, Mark } from "./parts";

type Around = { subAgents: SubAgent[]; workflowRuns: WorkflowRun[]; fetchShown: (message: string) => Promise<Shown | null> };
const AroundContext = createContext<Around>({ subAgents: [], workflowRuns: [], fetchShown: async () => null });

/** A row that opens what is under it: the fold's, a cluster's, an agent's. */
function Opener(props: { icon: ReactNode; words: string; code?: string; end?: ReactNode; open?: boolean; strong?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={props.open === undefined ? undefined : { expanded: props.open }} onPress={props.onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 36, opacity: pressed ? 0.6 : 1 })}>
      {props.icon}
      <Text numberOfLines={1} style={{ flexShrink: 1, color: props.strong ? c.text2 : c.text3, fontSize: type.small, fontWeight: "600" }}>
        {props.words}
        {props.code ? <Text style={{ fontFamily: mono, fontWeight: "400", fontSize: type.tiny }}> {props.code}</Text> : null}
      </Text>
      <View style={{ flex: 1 }} />
      {props.end}
      {props.open === undefined ? <ChevronRight size={14} color={c.textOff} /> : <ChevronRight size={14} color={c.textOff} style={{ transform: [{ rotate: props.open ? "90deg" : "0deg" }] }} />}
    </Pressable>
  );
}

/** What is behind an opened row, set in from it so it reads as its own. */
function Inset(props: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ marginLeft: 6, paddingLeft: space.lg, borderLeftWidth: 1, borderLeftColor: c.border, gap: space.md }}>{props.children}</View>;
}

function clusterLabel(steps: ChatMessage[]): string {
  const n = clusterCounts(steps);
  const parts = [n.edits > 0 && t.clusterEdits(n.edits), n.read > 0 && t.clusterRead(n.read), n.search > 0 && t.clusterSearched(n.search), n.command > 0 && t.clusterRan(n.command), n.board > 0 && t.clusterBoard(n.board), n.investigation > 0 && t.clusterInvestigations(n.investigation), n.other > 0 && t.clusterOther(n.other)].filter((part): part is string => !!part);
  if (parts.length === 0) return t.clusterSteps(steps.length);
  const label = parts.join(" · ");
  return label[0]!.toUpperCase() + label.slice(1);
}

/** A run of routine steps as one line saying what they came to, shut until tapped. */
function Cluster(props: { steps: ChatMessage[]; live: boolean }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const { steps, live } = props;
  const failed = steps.filter((one) => one.resultIsError).length;
  const times = steps.map(took);
  const total = times.every((one) => one !== undefined) ? times.reduce<number>((sum, one) => sum + (one ?? 0), 0) : undefined;
  const only = new Set(steps.map(stepKind)).size === 1 ? stepKind(steps[0]!) : undefined;
  const Icon = only === "shell" ? SquareTerminal : Layers;
  const end = live ? null : failed > 0 ? <Text style={{ color: c.danger, fontSize: type.tiny }}>{t.failedSteps(failed)}</Text> : total ? <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{span(total)}</Text> : null;
  return (
    <View style={{ gap: space.md }}>
      <Opener icon={<Icon size={15} color={c.textOff} />} words={clusterLabel(steps)} end={end} open={open} onPress={() => setOpen((was) => !was)} />
      {open ? (
        <Inset>
          {steps.map((one) => (
            <ToolStep key={one.id} message={one} />
          ))}
        </Inset>
      ) : null}
    </View>
  );
}

/** A turn's work folded behind one row: "Worked for 3m · 14 steps", or what the live turn is doing. */
function Fold(props: { item: Extract<Item, { type: "fold" }>; doing?: string; children: ReactNode }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const { item } = props;
  const words = item.live ? (props.doing ?? t.foldWorking(item.steps)) : item.worked === undefined ? t.foldWorked(item.steps) : t.foldWorkedFor(item.steps, span(item.worked));
  const end = item.live && props.doing ? <Text style={{ color: c.textOff, fontSize: type.tiny }}>{t.foldCount(item.steps)}</Text> : null;
  return (
    <View style={{ gap: space.md }}>
      <Opener icon={item.live ? <Mark state="working" /> : <Sparkles size={14} color={c.textOff} />} words={words} end={end} strong={item.live} open={open} onPress={() => setOpen((was) => !was)} />
      {open ? <Inset>{props.children}</Inset> : null}
    </View>
  );
}

/** An agent's whole story in a sheet: what it was asked, its plan, its own chat, and what it answered. */
function AgentSheet(props: { agent?: SubAgent; step: ChatMessage; onClose: () => void }) {
  const { c } = useTheme();
  const { agent, step } = props;
  const around = useContext(AroundContext);
  const running = agent?.status === "running";
  const facts = agent ? [t.agentStatus[agent.status] ?? agent.status, agent.startedAt !== undefined && agent.endedAt !== undefined ? span(agent.endedAt - agent.startedAt) : null, agent.toolCalls > 0 ? t.toolCalls(agent.toolCalls) : null, agent.tokens ? t.tokens(count(agent.tokens)) : null].filter(Boolean).join(" · ") : "";
  const head = { color: c.text3, fontSize: type.tiny, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" } as const;
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingLeft: space.xl, paddingRight: space.sm, minHeight: TOUCH + 12, borderBottomWidth: 1, borderBottomColor: c.border }}>
          <Mark state={running ? "working" : "idle"} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text numberOfLines={1} accessibilityRole="header" style={{ color: c.text, fontSize: type.base, fontWeight: "600" }}>
              {agent?.description || step.detail || agent?.name || t.subAgent}
            </Text>
            {facts ? <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>{[agent?.name, agent?.model, facts].filter(Boolean).join(" · ")}</Text> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t.close} hitSlop={6} onPress={props.onClose} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <X size={22} color={c.text2} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.xl }}>
          {agent?.prompt ? (
            <View style={{ gap: space.md }}>
              <Text style={head}>{t.agentAsked}</Text>
              <Text selectable style={{ color: c.text2, fontSize: type.small + 1, lineHeight: 21 }}>
                {agent.prompt}
              </Text>
            </View>
          ) : null}
          {agent?.todos?.length ? <Plan todos={agent.todos} /> : null}
          <View style={{ gap: space.lg }}>
            <Text style={head}>{t.agentItsWork}</Text>
            {agent?.feed?.length ? <Timeline nested messages={agent.feed} working={running} subAgents={around.subAgents} workflowRuns={around.workflowRuns} fetchShown={around.fetchShown} /> : <Text style={{ color: c.text3, fontSize: type.small }}>{running && agent?.lastActivity ? agent.lastActivity : t.agentNoWork}</Text>}
          </View>
          {agent?.answer ? (
            <View style={{ gap: space.md }}>
              <Text style={head}>{t.agentAnswered}</Text>
              <Markdown text={agent.answer} />
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

/** One line per agent a turn started; a tap opens its own chat. */
function AgentLines(props: { steps: ChatMessage[] }) {
  const { c } = useTheme();
  const { subAgents } = useContext(AroundContext);
  const [all, setAll] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const FEW = 4;
  const shown = all ? props.steps : props.steps.slice(0, FEW);
  const openedStep = props.steps.find((one) => one.id === opened);
  return (
    <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}>
      {shown.map((step, at) => {
        const agent = subAgents.find((one) => one.messageId === step.id);
        const running = agent ? agent.status === "running" : step.resolvedAt === undefined;
        const bad = agent?.status === "failed" || agent?.status === "aborted" || step.resultIsError;
        const state = agent ? (running && agent.lastActivity ? agent.lastActivity : [t.agentStatus[agent.status] ?? agent.status, agent.toolCalls > 0 ? t.toolCalls(agent.toolCalls) : null].filter(Boolean).join(" · ")) : running ? t.agentStatus.running! : t.agentStatus.finished!;
        return (
          <Pressable key={step.id} accessibilityRole="button" onPress={() => (tap(), setOpened(step.id))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 8, paddingHorizontal: space.lg + 2, paddingVertical: space.md, borderTopWidth: at === 0 ? 0 : 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
            {running ? <Mark state="working" /> : <Bot size={16} color={bad ? c.danger : c.text3} />}
            <View style={{ flex: 1, gap: 1 }}>
              <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small + 1, fontWeight: "600" }}>
                {agent?.description || step.detail || agent?.name || t.subAgent}
              </Text>
              <Text numberOfLines={1} style={{ color: bad ? c.danger : c.text3, fontSize: type.tiny }}>
                {state}
              </Text>
            </View>
            <ChevronRight size={16} color={c.textOff} />
          </Pressable>
        );
      })}
      {props.steps.length > FEW ? (
        <Pressable accessibilityRole="button" onPress={() => setAll((was) => !was)} style={({ pressed }) => ({ minHeight: TOUCH, justifyContent: "center", paddingHorizontal: space.lg + 2, borderTopWidth: 1, borderTopColor: c.border, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ color: c.text3, fontSize: type.small, fontWeight: "600" }}>{all ? t.showLess : t.agentsStarted(props.steps.length)}</Text>
        </Pressable>
      ) : null}
      {openedStep ? <AgentSheet agent={subAgents.find((one) => one.messageId === openedStep.id)} step={openedStep} onClose={() => setOpened(null)} /> : null}
    </View>
  );
}

/** A workflow where it was launched: its name, where it stands, a square per agent, and each agent's line on a tap. */
function WorkflowCard(props: { step: ChatMessage }) {
  const { c } = useTheme();
  const { workflowRuns } = useContext(AroundContext);
  const run = workflowRuns.find((one) => one.messageId === props.step.id);
  const [open, setOpen] = useState(false);
  const running = run ? run.status === "running" : props.step.resolvedAt === undefined;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  const elapsed = run ? span(run.durationMs ?? (run.endedAt ?? now) - run.startedAt) : null;
  const colour = (state: string) => (state === "done" ? c.success : state === "failed" ? c.danger : state === "running" ? c.accent : c.borderStrong);
  const outcome = run && !running ? (run.status === "failed" ? (run.detail ?? run.result) : (run.result ?? run.summary)) : undefined;
  return (
    <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} disabled={!run?.agents.length} onPress={() => setOpen((was) => !was)} style={({ pressed }) => ({ padding: space.lg + 2, gap: space.md, backgroundColor: pressed ? c.raised : "transparent" })}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          {running ? <Mark state="working" /> : <Workflow size={16} color={run?.status === "failed" ? c.danger : c.text3} />}
          <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: type.small + 1, fontWeight: "600" }}>
            {run?.name ?? t.workflowStarting}
          </Text>
          {run?.agents.length ? <ChevronRight size={16} color={c.textOff} style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }} /> : null}
        </View>
        {run ? (
          <Text style={{ color: run.status === "failed" ? c.danger : c.text3, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{[t.workflowStatus[run.status] ?? run.status, run.agents.length > 0 ? t.workflowAgents(run.agents.length) : null, elapsed, run.totalTokens ? t.tokens(count(run.totalTokens)) : null].filter(Boolean).join(" · ")}</Text>
        ) : null}
        {run?.agents.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
            {run.agents.map((agent, at) => (
              <View key={at} style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colour(agent.state), opacity: agent.state === "queued" ? 0.6 : 1 }} />
            ))}
          </View>
        ) : null}
        {outcome ? (
          <Text numberOfLines={open ? undefined : 3} style={{ color: run?.status === "failed" ? c.danger : c.text2, fontSize: type.small, lineHeight: 19 }}>
            {outcome.trim()}
          </Text>
        ) : null}
      </Pressable>
      {open && run
        ? run.agents.map((agent, at) => (
            <View key={at} style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.lg + 2, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: c.border }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colour(agent.state) }} />
              <View style={{ flex: 1, gap: 1 }}>
                <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small, fontWeight: "600" }}>
                  {agent.label}
                </Text>
                <Text numberOfLines={2} style={{ color: agent.state === "failed" ? c.danger : c.text3, fontSize: type.tiny }}>
                  {agent.error ?? agent.activity ?? [agent.phase, t.workflowAgentState[agent.state] ?? agent.state].filter(Boolean).join(" · ")}
                </Text>
              </View>
              {agent.tokens ? <Text style={{ color: c.textOff, fontSize: type.tiny, fontVariant: ["tabular-nums"] }}>{count(agent.tokens)}</Text> : null}
            </View>
          ))
        : null}
    </View>
  );
}

/** Shown files already fetched, by message: scrolling back does not fetch a picture twice. */
const fetched = new Map<string, Shown>();
const MAX_FETCHED = 12;

function useShown(id: string, wanted: boolean): { file: Shown | null; state: "idle" | "loading" | "failed"; again: () => void } {
  const { fetchShown } = useContext(AroundContext);
  const [file, setFile] = useState<Shown | null>(fetched.get(id) ?? null);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!wanted || file) return;
    let live = true;
    setState("loading");
    void fetchShown(id).then((got) => {
      if (!live) return;
      if (!got) return setState("failed");
      fetched.set(id, got);
      if (fetched.size > MAX_FETCHED) fetched.delete(fetched.keys().next().value!);
      setFile(got);
      setState("idle");
    });
    return () => {
      live = false;
    };
  }, [id, wanted, file, tries, fetchShown]);
  return { file, state, again: () => setTries((n) => n + 1) };
}

const textOf = (data: string): string => new TextDecoder().decode(Uint8Array.from(atob(data), (char) => char.charCodeAt(0)));

/** What a shown page may load: nothing on this network or the computer's, only itself and https, as on the desktop. */
const PAGE_POLICY = "default-src 'none'; img-src data: blob: https:; style-src https: 'unsafe-inline'; font-src https: data:; media-src https: data:; script-src https: 'unsafe-inline' 'unsafe-eval'; connect-src https: data:; form-action 'none'";

/** The page an agent made, in a box of its own: it runs its script but reaches nothing of the app, the phone or the computer. */
function Page(props: { file: Shown }) {
  const html = useMemo(() => {
    const head = `<meta http-equiv="Content-Security-Policy" content="${PAGE_POLICY}"><meta name="viewport" content="width=device-width, initial-scale=1">`;
    // A drawing is shown as a picture, so nothing in it runs.
    if (props.file.mime === "image/svg+xml") return `<!doctype html><html><head>${head}</head><body style="margin:0;background:#fff"><img style="width:100%" src="data:image/svg+xml;base64,${props.file.data}"></body></html>`;
    return `${head}${textOf(props.file.data)}`;
  }, [props.file]);
  if (Platform.OS === "web") return createElement("iframe", { sandbox: "allow-scripts", srcDoc: html, style: { flex: 1, border: 0, background: "#fff" } });
  // Loaded here, not at the top, so the web build never asks for it.
  const { WebView } = require("react-native-webview") as typeof import("react-native-webview");
  return (
    <WebView
      source={{ html, baseUrl: "about:blank" }}
      originWhitelist={["about:*"]}
      // The page stays the page: a link in it goes nowhere.
      onShouldStartLoadWithRequest={(request) => request.url === "about:blank" || request.url.startsWith("about:")}
      javaScriptEnabled
      domStorageEnabled={false}
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      setSupportMultipleWindows={false}
      javaScriptCanOpenWindowsAutomatically={false}
      mixedContentMode="never"
      incognito
      cacheEnabled={false}
      geolocationEnabled={false}
      style={{ flex: 1, backgroundColor: "#fff" }}
    />
  );
}

/** A shown file opened whole: a picture to pinch, a page to use, a document to read. */
function ShownSheet(props: { id: string; title: string; onClose: () => void }) {
  const { c } = useTheme();
  const { file, state, again } = useShown(props.id, true);
  return (
    <Modal animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: space.xl, paddingRight: space.sm, minHeight: TOUCH + 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
          <Text numberOfLines={1} accessibilityRole="header" style={{ flex: 1, color: c.text, fontSize: type.base, fontWeight: "600" }}>
            {props.title}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t.close} hitSlop={6} onPress={props.onClose} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <X size={22} color={c.text2} />
          </Pressable>
        </View>
        {file ? (
          file.kind === "page" ? (
            <Page file={file} />
          ) : file.kind === "image" ? (
            <ScrollView maximumZoomScale={5} minimumZoomScale={1} centerContent contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}>
              <Image accessibilityLabel={props.title} resizeMode="contain" source={{ uri: `data:${file.mime};base64,${file.data}` }} style={{ width: "100%", aspectRatio: 0.7 }} />
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={{ padding: space.xl }}>{file.mime === "text/markdown" ? <Markdown text={textOf(file.data)} /> : <Text selectable style={{ color: c.text, fontFamily: mono, fontSize: type.small, lineHeight: 20 }}>{textOf(file.data)}</Text>}</ScrollView>
          )
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xl, padding: space.xxl }}>
            {state === "failed" ? (
              <>
                <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 22, textAlign: "center" }}>{t.shownFailed}</Text>
                <Button kind="plain" label={t.shownRetry} onPress={again} />
              </>
            ) : (
              <>
                <ActivityIndicator color={c.accent} />
                <Text style={{ color: c.text3, fontSize: type.small }}>{t.shownLoading}</Text>
              </>
            )}
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

/** A file the agent showed: a picture drawn in place, a page or document behind a tap. */
function ShownCard(props: { message: ChatMessage }) {
  const { c } = useTheme();
  const shown = props.message.shown!;
  const [open, setOpen] = useState(false);
  // A picture is the point of a screenshot, so it comes without being asked for.
  const { file, state } = useShown(props.message.id, shown.kind === "image");
  const [shape, setShape] = useState(1.6);
  const Icon = shown.kind === "image" ? ImageIcon : shown.kind === "page" ? Globe : FileText;
  return (
    <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}>
      {shown.kind === "image" && file ? (
        <Pressable accessibilityRole="imagebutton" accessibilityLabel={shown.title} onPress={() => setOpen(true)}>
          <Image resizeMode="cover" source={{ uri: `data:${file.mime};base64,${file.data}` }} onLoad={(event) => { const { width, height } = event.nativeEvent.source ?? {}; if (width && height) setShape(Math.min(2.4, Math.max(0.6, width / height))); }} style={{ width: "100%", aspectRatio: shape, backgroundColor: c.list }} />
        </Pressable>
      ) : shown.kind === "image" && state === "loading" ? (
        <View style={{ aspectRatio: 1.6, alignItems: "center", justifyContent: "center", backgroundColor: c.list }}>
          <ActivityIndicator color={c.text3} />
        </View>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => (tap(), setOpen(true))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 8, paddingHorizontal: space.lg + 2, paddingVertical: space.md, backgroundColor: pressed ? c.raised : "transparent" })}>
        <Icon size={18} color={c.text3} />
        <View style={{ flex: 1, gap: 1 }}>
          <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small + 1, fontWeight: "600" }}>
            {shown.title}
          </Text>
          <Text style={{ color: c.text3, fontSize: type.tiny }}>{t.shownKind[shown.kind] ?? shown.kind}</Text>
        </View>
        <Text style={{ color: c.accent, fontSize: type.small, fontWeight: "600" }}>{t.shownOpen}</Text>
      </Pressable>
      {open ? <ShownSheet id={props.message.id} title={shown.title} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

function Row(props: { item: Item; doing?: string }): ReactNode {
  const { item } = props;
  switch (item.type) {
    case "fold":
      return (
        <Fold item={item} doing={props.doing}>
          {item.items.map((one) => (
            <Row key={one.id} item={one} />
          ))}
        </Fold>
      );
    case "cluster":
      return <Cluster steps={item.steps} live={item.live} />;
    case "subAgents":
      return <AgentLines steps={item.steps} />;
    case "step":
    case "message":
      if (item.message.shown) return <ShownCard message={item.message} />;
      if (item.message.kind === "tool" && item.message.tool && bareName(item.message.tool) === "workflow") return <WorkflowCard step={item.message} />;
      return <Message message={item.message} />;
  }
}

/** A chat's messages, drawn. */
export function Timeline(props: { nested?: boolean; messages: ChatMessage[]; working: boolean; subAgents?: SubAgent[]; workflowRuns?: WorkflowRun[]; fetchShown: (message: string) => Promise<Shown | null> }) {
  const { c } = useTheme();
  const items = useMemo(() => timelineOf(props.messages, props.working), [props.messages, props.working]);
  const around = useMemo(() => ({ subAgents: props.subAgents ?? [], workflowRuns: props.workflowRuns ?? [], fetchShown: props.fetchShown }), [props.subAgents, props.workflowRuns, props.fetchShown]);
  const activity = liveActivity(props.messages, props.working);
  const doing = !activity ? undefined : activity.kind === "thinking" ? t.foldThinking : (() => {
    const { step } = activity;
    const verb = stepKind(step) === "shell" ? t.runningStep : step.text;
    return step.detail ? t.foldDoingWith(verb, step.detail) : t.foldDoing(verb);
  })();
  // Agents that still work with no line in sight: started further back than the page reaches.
  const lines = new Set(props.messages.map((one) => one.id));
  const away = props.nested ? 0 : around.subAgents.filter((one) => one.status === "running" && (!one.messageId || !lines.has(one.messageId))).length;
  return (
    <AroundContext.Provider value={around}>
      <View style={{ gap: space.lg + 2 }}>
        {items.map((item) => (
          <Row key={item.id} item={item} doing={item.type === "fold" && item.live ? doing : undefined} />
        ))}
        {away > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <Mark state="working" />
            <Text style={{ color: c.text3, fontSize: type.small }}>{t.agentsStillWorking(away)}</Text>
          </View>
        ) : null}
      </View>
    </AroundContext.Provider>
  );
}
