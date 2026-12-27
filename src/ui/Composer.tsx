// The reply box, after the desktop's composer: words, the chat's own `/`
// commands, `@` for another thread, and research and diagram modes behind +.
// What is typed is kept per thread, so leaving a chat loses nothing.
import { ArrowUp, AtSign, Camera, GitFork, Image as ImageIcon, Plus, Search, Square, X, Zap } from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Image, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { MAX_PHOTOS, pickPhotos, takePhoto, type Photo } from "../photos";
import { AgentMark, ProjectTile } from "./Marks";
import { Sheet } from "./Sheet";
import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import type { PhoneAgent, PhoneProject, PhoneThread } from "../wire";
import { tap } from "../touch";
import { words as t } from "../words";

/** The most threads one message refers to: the computer's own cap. */
const MAX_REFS = 8;

export type Reply = { text: string; research?: true; diagram?: true; refs?: string[]; photos?: string[] };
type Draft = { text: string; research: boolean; diagram: boolean; refs: string[]; photos: Photo[] };

const EMPTY: Draft = { text: "", research: false, diagram: false, refs: [], photos: [] };
/** A browser has no picker of this kind. */
const CAN_PHOTO = Platform.OS !== "web";
/** Each thread's words not yet sent, for as long as the app is open. */
const drafts = new Map<string, Draft>();

/** The command being typed: the whole box is `/` and a name with nothing after it yet. */
const slashAt = (text: string): string | null => /^\/(\S*)$/.exec(text)?.[1]?.toLowerCase() ?? null;
/** The `@` word the box ends with. */
const mentionAt = (text: string): string | null => /(?:^|\s)@(\S*)$/.exec(text)?.[1]?.toLowerCase() ?? null;
/** The command a finished line starts with. */
const commandOf = (text: string): string | null => /^\/([^\s/]+)/.exec(text.trim())?.[1]?.toLowerCase() ?? null;

function Chip(props: { label: string; icon?: ReactNode; onRemove: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, maxWidth: 220, paddingLeft: space.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.accentSubtle }}>
      {props.icon}
      <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text, fontSize: type.tiny, fontWeight: "600" }}>
        {props.label}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t.removeChip(props.label)} hitSlop={10} onPress={props.onRemove} style={{ width: 30, height: 30, alignItems: "center", justifyContent: "center" }}>
        <X size={13} color={c.text2} />
      </Pressable>
    </View>
  );
}

/** What the box's model pill shows and offers. [agent] undefined leaves the pick to the computer. */
/** Where a new thread works: its project, and in worktrees or the checkouts themselves. */
export type Where = { projects: PhoneProject[]; picked?: string; local: boolean; onPick: (project: string) => void; onLocal: (local: boolean) => void };
export type Tuning = { agents: PhoneAgent[]; agent?: string; model?: string; effort?: string; boost?: boolean; pickAgent: boolean };
export type TunePick = { agent?: string | null; model?: string; effort?: string; boost?: boolean };

function RiseHead(props: { words: string }) {
  const { c } = useTheme();
  return <Text style={{ color: c.text3, fontSize: type.tiny, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase", paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.sm }}>{props.words}</Text>;
}

/** A list that rises over the box: commands, threads or the + menu. */
function Rise(props: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <ScrollView keyboardShouldPersistTaps="always" style={{ maxHeight: 248, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.bg, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 12 }} contentContainerStyle={{ paddingVertical: 4 }}>
      {props.children}
    </ScrollView>
  );
}

function RiseRow(props: { title: string; note?: string; code?: boolean; icon?: ReactNode; on?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={props.on === undefined ? undefined : { selected: props.on }} onPress={props.onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH, paddingHorizontal: space.xl, paddingVertical: space.md, backgroundColor: pressed ? c.raised : "transparent" })}>
      {props.icon}
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={{ color: props.on ? c.accent : c.text, fontSize: props.code ? type.small : type.base, fontFamily: props.code ? mono : undefined, fontWeight: props.on ? "600" : "400" }}>
          {props.title}
        </Text>
        {props.note ? (
          <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny }}>
            {props.note}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * [commands]: the `/` commands this chat offers a phone. [others]: the
 * threads a message can refer to. Send queues behind a running turn; Stop is
 * always there while one runs.
 */
export function Composer(props: { thread: string; working: boolean; away: boolean; commands: string[]; others: PhoneThread[]; fresh?: boolean; placeholder?: string; tuning?: Tuning; onTune?: (pick: TunePick) => void; where?: Where; onPhoto: (data: string) => Promise<string | null>; onSend: (reply: Reply) => Promise<boolean>; onStop: () => void }) {
  const { c } = useTheme();
  const { thread } = props;
  const [draft, setDraft] = useState<Draft>(() => drafts.get(thread) ?? EMPTY);
  const [busy, setBusy] = useState(false);
  const [plus, setPlus] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [tune, setTune] = useState(false);
  const tuning = props.tuning;
  const { where } = props;
  const [place, setPlace] = useState(false);
  const here = where?.projects.find((one) => one.id === where.picked);
  const running = tuning?.agents.find((one) => one.id === tuning.agent);
  const model = tuning?.model ?? running?.model;
  const effort = tuning?.effort ?? running?.effort;
  const modelName = running?.models?.find((one) => one.id === model)?.name ?? model ?? running?.name;
  const extra = running?.boost ? (t.boosts[running.boost] ?? { name: running.boost, on: "", off: "" }) : null;
  const plain = !tuning ? null : !running ? t.agentDefaultShort : effort && modelName ? t.modelAnd(modelName, effort) : (modelName ?? running.name);
  const pill = plain && extra && tuning?.boost ? t.modelAndBoost(plain, extra.name) : plain;
  const room = MAX_PHOTOS - draft.photos.length;
  const add = (more: Photo[]) => setDraft((was) => ({ ...was, photos: [...was.photos, ...more].slice(0, MAX_PHOTOS) }));
  useEffect(() => {
    if (draft === EMPTY) drafts.delete(thread);
    else drafts.set(thread, draft);
  }, [thread, draft]);
  const change = (next: Partial<Draft>) => setDraft((was) => ({ ...was, ...next }));

  const said = draft.text.trim();
  const slash = slashAt(draft.text);
  const mention = mentionAt(draft.text);
  const offered = useMemo(() => (slash === null ? [] : props.commands.filter((name) => name.toLowerCase().includes(slash)).slice(0, 40)), [slash, props.commands]);
  const full = draft.refs.length >= MAX_REFS;
  const found = useMemo(() => (mention === null ? [] : props.others.filter((one) => !draft.refs.includes(one.id) && (one.title || t.untitled).toLowerCase().includes(mention)).slice(0, 8)), [mention, props.others, draft.refs]);
  const command = commandOf(draft.text);
  // The computer refuses a command this chat does not offer, so the box says so first.
  const unknown = command !== null && !props.commands.some((name) => name.toLowerCase() === command);
  const off = props.away || busy || said === "" || unknown;

  const send = async () => {
    tap();
    if (off) return;
    setBusy(true);
    setNote(null);
    // Pictures go first; with one missing, nothing is sent and the draft stays.
    const photos: string[] = [];
    for (const photo of draft.photos) {
      const id = await props.onPhoto(photo.data);
      if (id === null) {
        setNote(t.photoNotSent);
        setBusy(false);
        return;
      }
      photos.push(id);
    }
    const reply: Reply = { text: said, ...(draft.research ? { research: true as const } : {}), ...(draft.diagram ? { diagram: true as const } : {}), ...(draft.refs.length > 0 ? { refs: draft.refs } : {}), ...(photos.length > 0 ? { photos } : {}) };
    if (await props.onSend(reply)) setDraft(EMPTY);
    setBusy(false);
  };
  const refer = (id: string) => change({ text: draft.text.replace(/(^|\s)@\S*$/, "$1"), refs: [...draft.refs, id] });
  const titleOf = (id: string) => props.others.find((one) => one.id === id)?.title || t.untitled;
  const round = { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" } as const;

  return (
    <View style={{ borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, gap: space.md }}>
      {note ? <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{note}</Text> : null}
      {place && where ? (
        <Rise>
          <RiseHead words={t.newThreadWhere} />
          {where.projects.map((one) => (
            <RiseRow key={one.id} title={one.name || t.noProject} icon={<ProjectTile project={one} size={22} />} on={one.id === where.picked} onPress={() => (where.onPick(one.id), setPlace(false))} />
          ))}
          {here?.repos?.length ? <RiseHead words={t.newThreadHow} /> : null}
          {here?.repos?.length ? <RiseRow title={t.worktree} note={t.worktreeNote} on={!where.local} onPress={() => where.onLocal(false)} /> : null}
          {here?.repos?.length ? <RiseRow title={t.inPlace} note={t.inPlaceNote} on={where.local} onPress={() => where.onLocal(true)} /> : null}
        </Rise>
      ) : null}
      {plus ? (
        <Rise>
          {CAN_PHOTO ? <RiseRow title={t.choosePhotos} note={room > 0 ? t.choosePhotosNote : t.photosFull} icon={<ImageIcon size={17} color={c.text2} />} onPress={() => (setPlus(false), room > 0 && void pickPhotos(room).then(add, () => {}))} /> : null}
          {CAN_PHOTO ? <RiseRow title={t.takePhoto} note={room > 0 ? t.takePhotoNote : t.photosFull} icon={<Camera size={17} color={c.text2} />} onPress={() => (setPlus(false), room > 0 && void takePhoto().then((one) => one && add([one]), () => {}))} /> : null}
          <RiseRow title={t.researchMode} note={t.researchNote} on={draft.research} icon={<Search size={17} color={draft.research ? c.accent : c.text2} />} onPress={() => (change({ research: !draft.research }), setPlus(false))} />
          <RiseRow title={t.diagramMode} note={t.diagramNote} on={draft.diagram} icon={<GitFork size={17} color={draft.diagram ? c.accent : c.text2} />} onPress={() => (change({ diagram: !draft.diagram }), setPlus(false))} />
          {props.others.length > 0 ? <RiseRow title={t.referThread} note={t.referNote} icon={<AtSign size={17} color={c.text2} />} onPress={() => (change({ text: draft.text === "" || /\s$/.test(draft.text) ? `${draft.text}@` : `${draft.text} @` }), setPlus(false))} /> : null}
          {props.commands.length > 0 ? <RiseRow title={t.commands} note={t.commandsNote} icon={<Text style={{ width: 17, textAlign: "center", color: c.text2, fontFamily: mono, fontSize: type.base }}>/</Text>} onPress={() => (change({ text: "/" }), setPlus(false))} /> : null}
        </Rise>
      ) : slash !== null ? (
        offered.length > 0 ? (
          <Rise>
            {offered.map((name) => (
              <RiseRow key={name} code title={`/${name}`} onPress={() => change({ text: `/${name} ` })} />
            ))}
          </Rise>
        ) : (
          <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{props.fresh ? t.noSlash : props.commands.length > 0 ? t.noSuchCommand : t.noCommands}</Text>
        )
      ) : mention !== null ? (
        full ? (
          <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{t.refsFull}</Text>
        ) : found.length > 0 ? (
          <Rise>
            {found.map((one) => (
              <RiseRow key={one.id} title={one.title || t.untitled} note={one.waiting ? t.needsYou : one.working ? t.working : undefined} onPress={() => refer(one.id)} />
            ))}
          </Rise>
        ) : (
          <Text style={{ color: c.text3, fontSize: type.small, paddingHorizontal: space.sm }}>{t.noThreadsToRefer}</Text>
        )
      ) : unknown ? (
        <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{props.fresh ? t.noSlash : props.commands.length > 0 ? t.noSuchCommand : t.noCommands}</Text>
      ) : null}

      {tune && tuning ? (
        <Sheet onClose={() => setTune(false)} title={t.tunePick}>
          <View style={{ gap: space.xl }}>
            {tuning.pickAgent || tuning.agents.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
                {[...(tuning.pickAgent ? [null] : []), ...tuning.agents].map((one) => {
                  const on = one ? one.id === running?.id : !running;
                  return (
                    <Pressable key={one?.id ?? "default"} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => props.onTune?.({ agent: one?.id ?? null })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.sm, height: 40, paddingHorizontal: space.lg, borderRadius: 20, borderWidth: 1, borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSubtle : pressed ? c.raised : c.surface })}>
                      {one ? <AgentMark id={one.id} size={16} /> : null}
                      <Text style={{ color: on ? c.text : c.text2, fontSize: type.small, fontWeight: "600" }}>{one ? one.name : t.agentDefaultShort}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : running ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <AgentMark id={running.id} size={18} />
                <Text style={{ color: c.text, fontSize: type.base, fontWeight: "600" }}>{running.name}</Text>
              </View>
            ) : null}
            {running?.models?.length ? (
              <View style={{ gap: space.md }}>
                <RiseHead words={t.tuneModel} />
                <ScrollView style={{ maxHeight: 264, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
                  {running.models.map((one) => (
                    <RiseRow key={one.id} title={one.name} on={one.id === model} onPress={() => props.onTune?.({ model: one.id })} />
                  ))}
                </ScrollView>
              </View>
            ) : null}
            {running?.efforts?.length ? (
              <View style={{ gap: space.md }}>
                <RiseHead words={t.tuneEffort} />
                <View style={{ flexDirection: "row", padding: 3, gap: 3, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
                  {running.efforts.map((one) => (
                    <Pressable key={one} accessibilityRole="button" accessibilityState={{ selected: one === effort }} onPress={() => props.onTune?.({ effort: one })} style={{ flex: 1, height: 38, alignItems: "center", justifyContent: "center", borderRadius: radius.lg - 3, backgroundColor: one === effort ? c.raised : "transparent" }}>
                      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: one === effort ? c.text : c.text3, fontSize: type.small, fontWeight: one === effort ? "700" : "500" }}>{one[0]!.toUpperCase() + one.slice(1)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            {extra ? (
              <Pressable accessibilityRole="switch" accessibilityState={{ checked: tuning.boost === true }} onPress={() => props.onTune?.({ boost: !tuning.boost })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 8, paddingHorizontal: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: tuning.boost ? c.accent : c.border, backgroundColor: tuning.boost ? c.accentSubtle : pressed ? c.raised : c.surface })}>
                <Zap size={17} color={tuning.boost ? c.accent : c.text2} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={{ color: c.text, fontSize: type.base, fontWeight: "600" }}>{extra.name}</Text>
                  <Text numberOfLines={2} style={{ color: c.text3, fontSize: type.tiny }}>{tuning.boost ? extra.on : extra.off}</Text>
                </View>
                <View style={{ width: 42, height: 24, borderRadius: 12, padding: 2, backgroundColor: tuning.boost ? c.accent : c.borderStrong, alignItems: tuning.boost ? "flex-end" : "flex-start" }}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff" }} />
                </View>
              </Pressable>
            ) : null}
          </View>
        </Sheet>
      ) : null}

      <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.xl + 8, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.sm + 1, gap: space.sm }}>
        {draft.research || draft.diagram || draft.refs.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md, paddingTop: space.sm, paddingHorizontal: space.sm }}>
            {draft.research ? <Chip label={t.researchMode} icon={<Search size={12} color={c.text2} />} onRemove={() => change({ research: false })} /> : null}
            {draft.diagram ? <Chip label={t.diagramMode} icon={<GitFork size={12} color={c.text2} />} onRemove={() => change({ diagram: false })} /> : null}
            {draft.refs.map((id) => (
              <Chip key={id} label={titleOf(id)} icon={<AtSign size={12} color={c.text2} />} onRemove={() => change({ refs: draft.refs.filter((one) => one !== id) })} />
            ))}
          </View>
        ) : null}
        {draft.photos.length > 0 ? (
          <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingTop: space.sm, paddingHorizontal: space.sm }}>
            {draft.photos.map((photo) => (
              <View key={photo.uri}>
                <Image accessibilityLabel={t.photo} source={{ uri: photo.uri }} style={{ width: 64, height: 64, borderRadius: radius.lg, backgroundColor: c.raised }} />
                <Pressable accessibilityRole="button" accessibilityLabel={t.removeChip(t.photo)} hitSlop={8} onPress={() => change({ photos: draft.photos.filter((one) => one !== photo) })} style={{ position: "absolute", top: -4, right: -4, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: c.overlay, borderWidth: 1, borderColor: c.borderStrong }}>
                  <X size={12} color={c.text} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        ) : null}
        <TextInput
          multiline
          rows={1}
          value={draft.text}
          onChangeText={(text) => (change({ text }), setPlus(false), setTune(false))}
          editable={!props.away}
          placeholder={props.placeholder ?? (props.working ? t.replyQueue : t.reply)}
          accessibilityLabel={t.reply}
          placeholderTextColor={c.textOff}
          selectionColor={c.accent}
          cursorColor={c.accent}
          style={{ minHeight: 46, maxHeight: 180, color: c.text, fontSize: 17, lineHeight: 24, paddingTop: 10, paddingBottom: 8, paddingHorizontal: space.md }}
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.plus} accessibilityState={{ expanded: plus }} hitSlop={6} disabled={props.away} onPress={() => (setTune(false), setPlace(false), setPlus((was) => !was))} style={({ pressed }) => ({ ...round, borderWidth: 1, borderColor: c.border, backgroundColor: plus ? c.raised : "transparent", opacity: props.away ? 0.4 : pressed ? 0.6 : 1 })}>
            <Plus size={18} color={c.text2} style={{ transform: [{ rotate: plus ? "45deg" : "0deg" }] }} />
          </Pressable>
          {where && here ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.newThreadWhere} accessibilityState={{ expanded: place }} hitSlop={6} onPress={() => (setPlus(false), setTune(false), setPlace((was) => !was))} style={({ pressed }) => ({ flexShrink: 1, height: 36, flexDirection: "row", alignItems: "center", gap: space.md, paddingLeft: space.md, paddingRight: space.lg, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: place ? c.raised : "transparent", opacity: pressed ? 0.6 : 1 })}>
              <ProjectTile project={here} size={20} />
              <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text2, fontSize: type.small, fontWeight: "600" }}>
                {here.name || t.noProject}
              </Text>
            </Pressable>
          ) : null}
          {pill ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.tunePick} accessibilityState={{ expanded: tune }} hitSlop={6} disabled={props.away} onPress={() => (setPlus(false), setPlace(false), setTune((was) => !was))} style={({ pressed }) => ({ flexShrink: 1, height: 36, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: tune ? c.raised : "transparent", opacity: props.away ? 0.4 : pressed ? 0.6 : 1 })}>
              {running ? <AgentMark id={running.id} size={15} /> : null}
              <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text2, fontSize: type.small, fontWeight: "600" }}>
                {pill}
              </Text>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }} />
          {props.working ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.stop} hitSlop={6} disabled={props.away} onPress={props.onStop} style={({ pressed }) => ({ ...round, backgroundColor: c.raised, borderWidth: 1, borderColor: c.borderStrong, opacity: props.away ? 0.4 : pressed ? 0.7 : 1 })}>
              <Square size={13} color={c.text} fill={c.text} />
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={props.working ? t.queueIt : t.send} accessibilityState={{ disabled: off }} disabled={off} hitSlop={6} onPress={() => void send()} style={({ pressed }) => ({ ...round, backgroundColor: c.accent, opacity: off ? 0.35 : pressed ? 0.75 : 1 })}>
            <ArrowUp size={19} color={c.onAccent} strokeWidth={2.5} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
