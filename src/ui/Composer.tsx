// The reply box, after the desktop's composer: words, the chat's own `/`
// commands, `@` for another thread, and research and diagram modes behind +.
// What is typed is kept per thread, so leaving a chat loses nothing.
import { Archive, ArchiveRestore, ArrowUp, AtSign, Camera, Check, ChevronDown, Folder, FolderPlus, GitBranch, GitFork, Image as ImageIcon, Monitor, Plus, Search, Square, X } from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Image, Platform, Pressable, ScrollView, Text, View } from "react-native";

import { MAX_PHOTOS, pickPhotos, takePhoto, type Photo } from "../photos";
import { GrowingInput } from "./GrowingInput";
import { AgentMark, ProjectTile } from "./Marks";
import { ModelSheet, tuningWords, type Tuning, type TunePick } from "./ModelSheet";
import { busy as isBusy } from "../going";
import { useSession } from "../session";
import { StashSheet } from "./StashSheet";
import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import { LOCAL, type PhoneEnvironment, type PhoneProject, type PhoneThread } from "../wire";
import { drafts, type Draft } from "../kept";
import { tap } from "../touch";
import { words as t } from "../words";

/** The most threads one message refers to: the computer's own cap. */
const MAX_REFS = 8;

/** The most repos a new thread is tagged with: the computer's own cap. */
const MAX_REPOS = 20;

export type Reply = { text: string; research?: true; diagram?: true; refs?: string[]; /** A new thread's tagged repos. */ repos?: string[]; photos?: string[] };

const EMPTY: Draft = { text: "", research: false, diagram: false, refs: [], repos: [], photos: [] };
/** A browser has no picker of this kind. */
const CAN_PHOTO = Platform.OS !== "web";

/** The command being typed: the whole box is `/` and a name with nothing after it yet. */
const slashAt = (text: string): string | null => /^\/(\S*)$/.exec(text)?.[1]?.toLowerCase() ?? null;
/** The `@` word the box ends with. */
const mentionAt = (text: string): string | null => /(?:^|\s)@(\S*)$/.exec(text)?.[1]?.toLowerCase() ?? null;
/** Whether [text] says `@name`, whatever follows it but more of a name. */
const says = (text: string, name: string): boolean => {
  const at = `@${name.toLowerCase()}`;
  return text.toLowerCase().split(/\s+/).some((word) => word.startsWith(at) && !/^[\w-]/.test(word.slice(at.length)));
};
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
/** The computer a new thread runs on. [on] is undefined when the one picked is no longer listed. */
export type OnComputer = { all: PhoneEnvironment[]; on?: PhoneEnvironment; onPick: (id: string) => void };
/** Where a new thread works: its project, and in worktrees of the repos it is tagged with or, [local], in their checkouts themselves. */
export type Where = { projects: PhoneProject[]; picked?: string; local: boolean; onPick: (project: string) => void; onLocal: (local: boolean) => void; /** Absent where the computer makes no project from a phone. */ onNew?: () => void };
export type { Tuning, TunePick } from "./ModelSheet";

/** A small pill over the words that opens a list. */
function Pill(props: { label: string; words: string; icon: ReactNode; open: boolean; warn?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.label} accessibilityState={{ expanded: props.open }} hitSlop={6} onPress={props.onPress} style={({ pressed }) => ({ maxWidth: "100%", height: 32, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, borderRadius: 16, backgroundColor: props.open ? c.raised : c.accentSubtle, opacity: pressed ? 0.6 : 1 })}>
      {props.icon}
      <Text numberOfLines={1} style={{ flexShrink: 1, color: props.warn ? c.warning : c.text2, fontSize: type.small, fontWeight: "600" }}>
        {props.words}
      </Text>
      <ChevronDown size={14} color={c.text3} />
    </Pressable>
  );
}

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

function RiseRow(props: { title: string; note?: string; code?: boolean; icon?: ReactNode; on?: boolean; /** Listed, but not to be picked. */ off?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={props.on === undefined ? undefined : { selected: props.on, disabled: props.off }} disabled={props.off} onPress={props.onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH, paddingHorizontal: space.xl, paddingVertical: space.md, backgroundColor: pressed ? c.raised : "transparent" })}>
      {props.icon}
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={{ color: props.off ? c.textOff : props.on ? c.accent : c.text, fontSize: props.code ? type.small : type.base, fontFamily: props.code ? mono : undefined, fontWeight: props.on ? "600" : "400" }}>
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
 * always there while one runs. [onBegin] hears a send before its pictures go.
 * With [where], `@` tags a repo of the project, as the desktop's idea box does.
 */
export function Composer(props: { thread: string; working: boolean; away: boolean; commands: string[]; others: PhoneThread[]; fresh?: boolean; /** Words and pictures alone: a teammate's chat takes no research or diagram mode. */ bare?: boolean; placeholder?: string; tuning?: Tuning; onTune?: (pick: TunePick) => void; where?: Where; /** Only where there is more than one computer to pick from. */ computers?: OnComputer; /** The computer a thread that is under way runs on, where it is known. */ on?: PhoneEnvironment; /** Why nothing can be sent now, said over the box; the draft stays. */ blocked?: string; onPhoto: (data: string) => Promise<string | null>; onBegin?: (text: string, photos: number, repos: number) => void; onSend: (reply: Reply) => Promise<boolean>; onStop: () => void }) {
  const { c } = useTheme();
  const { thread } = props;
  const [draft, setDraft] = useState<Draft>(() => drafts.get(thread) ?? EMPTY);
  const [busy, setBusy] = useState(false);
  const [plus, setPlus] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [tune, setTune] = useState(false);
  const [stash, setStash] = useState(false);
  const { ask } = useSession();
  const tuning = props.tuning;
  const { where } = props;
  const [place, setPlace] = useState<"project" | "computer" | "repos" | "checkout" | null>(null);
  const { computers } = props;
  const on = computers?.on ?? props.on;
  const noPhotos = on && !on.photos && on.id !== LOCAL ? on.name : null;
  const here = where?.projects.find((one) => one.id === where.picked);
  const repos = here?.repos ?? [];
  // Those of another project stay in the draft, unsent, for when it is picked again.
  const tagged = repos.filter((one) => draft.repos.includes(one.id));
  const running = tuning?.agents.find((one) => one.id === tuning.agent);
  const pill = !tuning ? null : (tuningWords(tuning) ?? t.agentDefaultShort);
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
  const taggable = mention === null ? [] : repos.filter((one) => !tagged.includes(one) && one.name.toLowerCase().includes(mention));
  const rising = place !== null || plus || offered.length > 0 || found.length > 0 || taggable.length > 0;
  const command = commandOf(draft.text);
  // The computer refuses a command this chat does not offer, so the box says so first.
  const unknown = command !== null && !props.commands.some((name) => name.toLowerCase() === command);
  const blocked = props.blocked ?? (noPhotos && draft.photos.length > 0 ? t.envNoPhotos(noPhotos) : undefined);
  const off = props.away || busy || said === "" || unknown || blocked !== undefined;

  const send = async () => {
    tap();
    if (off) return;
    setBusy(true);
    setNote(null);
    props.onBegin?.(said, draft.photos.length, tagged.length);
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
    const reply: Reply = { text: said, ...(draft.research ? { research: true as const } : {}), ...(draft.diagram ? { diagram: true as const } : {}), ...(draft.refs.length > 0 ? { refs: draft.refs } : {}), ...(tagged.length > 0 ? { repos: tagged.map((one) => one.id) } : {}), ...(photos.length > 0 ? { photos } : {}) };
    if (await props.onSend(reply)) {
      // A started thread takes this box off the screen before its state can settle, so what it kept goes here.
      drafts.delete(thread);
      setDraft(EMPTY);
    }
    setBusy(false);
  };
  const refer = (id: string) => change({ text: draft.text.replace(/(^|\s)@\S*$/, "$1"), refs: [...draft.refs, id] });
  const untag = (id: string) => change({ repos: draft.repos.filter((one) => one !== id) });
  /** Tags [repo] and completes the `@` word being typed to its name. */
  const tag = (repo: { id: string; name: string }) => change({ text: draft.text.replace(/(^|\s)@\S*$/, (_, before: string) => `${before}@${repo.name} `), repos: [...draft.repos, repo.id] });
  /** Taking a repo's `@name` out of the words takes its tag off too. */
  const typed = (text: string) => {
    const dropped = tagged.filter((one) => says(draft.text, one.name) && !says(text, one.name)).map((one) => one.id);
    change({ text, ...(dropped.length > 0 ? { repos: draft.repos.filter((one) => !dropped.includes(one)) } : {}) });
  };
  const toggle = (what: NonNullable<typeof place>) => (setPlus(false), setTune(false), setPlace((was) => (was === what ? null : what)));
  const titleOf = (id: string) => props.others.find((one) => one.id === id)?.title || t.untitled;
  const round = { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" } as const;

  return (
    // Short of room, with the keyboard up, the open list gives way and never the box, so Send stays in view. With none open, nothing here does.
    <View style={{ flexShrink: rising ? 1 : 0, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, gap: space.md }}>
      {note ? <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{note}</Text> : null}
      {blocked ? <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{blocked}</Text> : null}
      {place === "computer" && computers ? (
        <Rise>
          <RiseHead words={t.envPick} />
          {computers.all.map((one) => (
            <RiseRow key={one.id} title={one.name} note={!one.ready ? t.envOffline : one.id === LOCAL ? t.envOwn : undefined} icon={<Monitor size={17} color={one.ready ? c.text2 : c.textOff} />} on={one.id === computers.on?.id} off={!one.ready} onPress={() => (computers.onPick(one.id), setPlace(null))} />
          ))}
        </Rise>
      ) : place === "project" && where ? (
        <Rise>
          <RiseHead words={t.newThreadWhere} />
          {where.projects.map((one) => (
            <RiseRow key={one.id} title={one.name || t.noProject} icon={<ProjectTile project={one} size={22} />} on={one.id === where.picked} onPress={() => (where.onPick(one.id), setPlace(null))} />
          ))}
          {where.onNew ? <RiseRow title={t.newProjectMore} icon={<View style={{ width: 22, alignItems: "center" }}><FolderPlus size={18} color={c.text2} /></View>} onPress={() => (setPlace(null), where.onNew!())} /> : null}
        </Rise>
      ) : place === "repos" ? (
        <Rise>
          <RiseHead words={t.reposPick} />
          {repos.map((one) => {
            const on = tagged.includes(one);
            return <RiseRow key={one.id} title={one.name} icon={on ? <Check size={17} color={c.accent} /> : <Folder size={17} color={c.text2} />} on={on} off={!on && tagged.length >= MAX_REPOS} onPress={() => (on ? untag(one.id) : change({ repos: [...draft.repos, one.id] }))} />;
          })}
        </Rise>
      ) : place === "checkout" && where ? (
        <Rise>
          <RiseHead words={t.newThreadHow} />
          <RiseRow title={t.worktree} note={t.worktreeNote} on={!where.local} onPress={() => (where.onLocal(false), setPlace(null))} />
          <RiseRow title={t.inPlace} note={t.inPlaceNote} on={where.local} onPress={() => (where.onLocal(true), setPlace(null))} />
        </Rise>
      ) : null}
      {plus ? (
        <Rise>
          {CAN_PHOTO ? <RiseRow title={t.choosePhotos} note={noPhotos ? t.envNoPhotosNote(noPhotos) : room > 0 ? t.choosePhotosNote : t.photosFull} off={noPhotos !== null} icon={<ImageIcon size={17} color={c.text2} />} onPress={() => (setPlus(false), room > 0 && void pickPhotos(room).then(add, () => {}))} /> : null}
          {CAN_PHOTO ? <RiseRow title={t.takePhoto} note={noPhotos ? t.envNoPhotosNote(noPhotos) : room > 0 ? t.takePhotoNote : t.photosFull} off={noPhotos !== null} icon={<Camera size={17} color={c.text2} />} onPress={() => (setPlus(false), room > 0 && void takePhoto().then((one) => one && add([one]), () => {}))} /> : null}
          {said !== "" ? <RiseRow title={t.stashKeep} note={t.stashKeepNote} icon={<Archive size={17} color={c.text2} />} onPress={() => (setPlus(false), void ask({ verb: "stashKeep", text: said }).then(() => change({ text: "" }), () => setNote(t.stashNotKept)))} /> : null}
          <RiseRow title={t.stashOpen} note={t.stashOpenNote} icon={<ArchiveRestore size={17} color={c.text2} />} onPress={() => (setPlus(false), setStash(true))} />
          {props.bare ? null : <RiseRow title={t.researchMode} note={t.researchNote} on={draft.research} icon={<Search size={17} color={draft.research ? c.accent : c.text2} />} onPress={() => (change({ research: !draft.research }), setPlus(false))} />}
          {props.bare ? null : <RiseRow title={t.diagramMode} note={t.diagramNote} on={draft.diagram} icon={<GitFork size={17} color={draft.diagram ? c.accent : c.text2} />} onPress={() => (change({ diagram: !draft.diagram }), setPlus(false))} />}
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
      ) : mention !== null && where ? (
        taggable.length > 0 && tagged.length < MAX_REPOS ? (
          <Rise>
            {taggable.map((one) => (
              <RiseRow key={one.id} title={one.name} icon={<Folder size={17} color={c.text2} />} onPress={() => tag(one)} />
            ))}
          </Rise>
        ) : repos.length === 0 || tagged.some((one) => one.name.toLowerCase() === mention) ? null : (
          <Text style={{ color: c.text3, fontSize: type.small, paddingHorizontal: space.sm }}>{tagged.length >= MAX_REPOS ? t.reposFull : t.noRepoToTag}</Text>
        )
      ) : mention !== null ? (
        full ? (
          <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{t.refsFull}</Text>
        ) : found.length > 0 ? (
          <Rise>
            {found.map((one) => (
              <RiseRow key={one.id} title={one.title || t.untitled} note={one.waiting ? t.needsYou : isBusy(one) ? t.working : undefined} onPress={() => refer(one.id)} />
            ))}
          </Rise>
        ) : (
          <Text style={{ color: c.text3, fontSize: type.small, paddingHorizontal: space.sm }}>{t.noThreadsToRefer}</Text>
        )
      ) : unknown ? (
        <Text style={{ color: c.warning, fontSize: type.small, paddingHorizontal: space.sm }}>{props.fresh ? t.noSlash : props.commands.length > 0 ? t.noSuchCommand : t.noCommands}</Text>
      ) : null}

      {stash ? <StashSheet onClose={() => setStash(false)} onTake={(text) => change({ text: draft.text.trim() === "" ? text : `${draft.text.trimEnd()}\n\n${text}` })} /> : null}
      {tune && tuning ? <ModelSheet tuning={tuning} onPick={(pick) => props.onTune?.(pick)} onClose={() => setTune(false)} /> : null}

      <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.xl + 8, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.sm + 1, gap: space.sm }}>
        {draft.research || draft.diagram || draft.refs.length > 0 || tagged.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md, paddingTop: space.sm, paddingHorizontal: space.sm }}>
            {draft.research ? <Chip label={t.researchMode} icon={<Search size={12} color={c.text2} />} onRemove={() => change({ research: false })} /> : null}
            {draft.diagram ? <Chip label={t.diagramMode} icon={<GitFork size={12} color={c.text2} />} onRemove={() => change({ diagram: false })} /> : null}
            {tagged.map((one) => (
              <Chip key={one.id} label={one.name} icon={<Folder size={12} color={c.text2} />} onRemove={() => untag(one.id)} />
            ))}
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
        {/* On lines of their own: the row under the words has no room for a third pill on a small phone. */}
        {computers || repos.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md, marginTop: space.sm }}>
            {computers ? <Pill label={`${t.envPick}: ${computers.on?.name ?? t.envGone}`} words={computers.on?.name ?? t.envGone} icon={<Monitor size={14} color={computers.on?.ready ? c.text2 : c.warning} />} warn={!computers.on?.ready} open={place === "computer"} onPress={() => toggle("computer")} /> : null}
            {repos.length > 0 ? <Pill label={tagged.length > 0 ? t.reposAdd : t.reposPick} words={tagged.length > 0 ? t.reposAdd : t.reposPick} icon={<AtSign size={14} color={c.text2} />} open={place === "repos"} onPress={() => toggle("repos")} /> : null}
            {where && tagged.length > 0 ? <Pill label={`${t.newThreadHow}: ${where.local ? t.inPlace : t.worktree}`} words={where.local ? t.inPlace : t.worktree} icon={where.local ? <Folder size={14} color={c.text2} /> : <GitBranch size={14} color={c.text2} />} open={place === "checkout"} onPress={() => toggle("checkout")} /> : null}
          </View>
        ) : null}
        <GrowingInput
          value={draft.text}
          onChangeText={(text) => (typed(text), setPlus(false), setTune(false), setPlace(null))}
          editable={!props.away}
          placeholder={props.placeholder ?? (props.working ? t.replyQueue : t.reply)}
          accessibilityLabel={t.reply}
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.plus} accessibilityState={{ expanded: plus }} hitSlop={6} disabled={props.away} onPress={() => (setTune(false), setPlace(null), setPlus((was) => !was))} style={({ pressed }) => ({ ...round, borderWidth: 1, borderColor: c.border, backgroundColor: plus ? c.raised : "transparent", opacity: props.away ? 0.4 : pressed ? 0.6 : 1 })}>
            <Plus size={18} color={c.text2} style={{ transform: [{ rotate: plus ? "45deg" : "0deg" }] }} />
          </Pressable>
          {where && here ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.newThreadWhere} accessibilityState={{ expanded: place === "project" }} hitSlop={6} onPress={() => toggle("project")} style={({ pressed }) => ({ flexShrink: 1, height: 36, flexDirection: "row", alignItems: "center", gap: space.md, paddingLeft: space.md, paddingRight: space.lg, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: place === "project" ? c.raised : "transparent", opacity: pressed ? 0.6 : 1 })}>
              <ProjectTile project={here} size={20} />
              <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text2, fontSize: type.small, fontWeight: "600" }}>
                {here.name || t.noProject}
              </Text>
            </Pressable>
          ) : null}
          {pill ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t.tunePick} accessibilityState={{ expanded: tune }} hitSlop={6} disabled={props.away} onPress={() => (setPlus(false), setPlace(null), setTune((was) => !was))} style={({ pressed }) => ({ flexShrink: 1, height: 36, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: tune ? c.raised : "transparent", opacity: props.away ? 0.4 : pressed ? 0.6 : 1 })}>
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
