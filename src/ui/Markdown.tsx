// An agent's words, drawn. They are not to be trusted: this reads a small,
// known part of markdown and draws everything else as the text it is. No
// HTML, no picture is ever fetched, and a link opens only when it is http(s).
import { memo, type ReactNode } from "react";
import { Copy } from "lucide-react-native";
import { Linking, Pressable, ScrollView, Share, Text, View } from "react-native";

import { mono, radius, space, type, useTheme, type Colors } from "../theme";
import { words as t } from "../words";

type Block =
  | { kind: "code"; text: string }
  | { kind: "table"; rows: string[][] }
  | { kind: "heading"; level: number; text: string }
  | { kind: "item"; mark: string; depth: number; text: string }
  | { kind: "quote"; text: string }
  | { kind: "rule" }
  | { kind: "para"; text: string };

export function blocksOf(source: string): Block[] {
  const out: Block[] = [];
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: "para", text: para.join("\n") });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = /^\s*(```+|~~~+)/.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trimStart().startsWith(fence[1]); i++) code.push(lines[i]);
      out.push({ kind: "code", text: code.join("\n") });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      flush();
      const rows = [line];
      while (i + 1 < lines.length && /^\s*\|.*\|\s*$/.test(lines[i + 1])) rows.push(lines[++i]);
      // The line of dashes under the heading row only says where it ends.
      const cells = rows.filter((row) => !/^\s*\|[\s:|-]+\|\s*$/.test(row)).map((row) => row.trim().slice(1, -1).split("|").map((cell) => cell.trim()));
      out.push(cells.length > 0 ? { kind: "table", rows: cells } : { kind: "code", text: rows.join("\n") });
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const item = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/.exec(line);
    const quote = /^\s*>\s?(.*)$/.exec(line);
    if (line.trim() === "") flush();
    else if (heading) (flush(), out.push({ kind: "heading", level: heading[1].length, text: heading[2] }));
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) (flush(), out.push({ kind: "rule" }));
    else if (item) (flush(), out.push({ kind: "item", mark: /\d/.test(item[2]) ? item[2].replace(")", ".") : "•", depth: Math.min(3, Math.floor(item[1].length / 2)), text: item[3] }));
    else if (quote) (flush(), out.push({ kind: "quote", text: quote[1] }));
    else para.push(line);
  }
  flush();
  return out;
}

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\s][^*\n]*\*)|(\[[^\]\n]+\]\([^)\s]+\))/g;

function inline(text: string, c: Colors): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index;
    if (at > last) out.push(text.slice(last, at));
    const [whole] = match;
    if (match[1])
      out.push(
        <Text key={at} style={{ fontFamily: mono, fontSize: type.small, backgroundColor: c.raised }}>
          {whole.slice(1, -1)}
        </Text>,
      );
    else if (match[2])
      out.push(
        <Text key={at} style={{ fontWeight: "600" }}>
          {whole.slice(2, -2)}
        </Text>,
      );
    else if (match[3])
      out.push(
        <Text key={at} style={{ fontStyle: "italic" }}>
          {whole.slice(1, -1)}
        </Text>,
      );
    else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(whole)!;
      const href = link[2];
      out.push(
        /^https?:\/\//i.test(href) ? (
          <Text key={at} accessibilityRole="link" style={{ color: c.accent, textDecorationLine: "underline" }} onPress={() => void Linking.openURL(href).catch(() => {})}>
            {link[1]}
          </Text>
        ) : (
          link[1]
        ),
      );
    }
    last = at + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Fixed-width text. It scrolls sideways to keep its lines, or with [wrap] folds them so every character is on screen. */
export function Code(props: { text: string; label?: string; wrap?: boolean; share?: string }) {
  const { c } = useTheme();
  if (props.wrap)
    return (
      <View accessibilityLabel={props.label} style={{ backgroundColor: c.list, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: space.lg }}>
        <Text selectable style={{ fontFamily: mono, fontSize: type.small, lineHeight: 19, color: c.text }}>
          {props.text}
        </Text>
      </View>
    );
  return (
    <View>
      <ScrollView horizontal accessibilityLabel={props.label} style={{ backgroundColor: c.list, borderRadius: radius.md, borderWidth: 1, borderColor: c.border }} contentContainerStyle={{ padding: space.lg, paddingRight: props.share ? 44 : space.lg }}>
        <Text selectable style={{ fontFamily: mono, fontSize: type.small, lineHeight: 19, color: c.text2 }}>
          {props.text}
        </Text>
      </ScrollView>
      {props.share ? (
        <Pressable accessibilityRole="button" accessibilityLabel={props.share} hitSlop={8} onPress={() => void Share.share({ message: props.text }).catch(() => undefined)} style={({ pressed }) => ({ position: "absolute", top: 5, right: 5, width: 30, height: 30, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: c.raised, opacity: pressed ? 0.6 : 0.9 })}>
          <Copy size={14} color={c.text3} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A table as a grid that scrolls sideways when it is wider than the page. */
function Table(props: { rows: string[][] }) {
  const { c } = useTheme();
  const columns = Math.max(...props.rows.map((row) => row.length));
  // Each column is as wide as its longest cell, within reason.
  const widths = Array.from({ length: columns }, (_, at) => Math.min(220, Math.max(56, 16 + 8 * Math.max(...props.rows.map((row) => (row[at] ?? "").length)))));
  return (
    <ScrollView horizontal style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border }}>
      <View>
        {props.rows.map((row, y) => (
          <View key={y} style={{ flexDirection: "row", backgroundColor: y === 0 ? c.raised : "transparent", borderTopWidth: y === 0 ? 0 : 1, borderTopColor: c.border }}>
            {widths.map((width, x) => (
              <Text key={x} selectable style={{ width, paddingHorizontal: space.md, paddingVertical: space.md, color: y === 0 ? c.text : c.text2, fontSize: type.small, lineHeight: 19, fontWeight: y === 0 ? "600" : "400" }}>
                {inline(row[x] ?? "", c)}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export const Markdown = memo(function Markdown(props: { text: string }) {
  const { c } = useTheme();
  const body = { color: c.text, fontSize: type.base, lineHeight: 23 } as const;
  return (
    <View style={{ gap: space.md }}>
      {blocksOf(props.text).map((block, at) => {
        switch (block.kind) {
          case "code":
            return <Code key={at} text={block.text} share={t.share} />;
          case "table":
            return <Table key={at} rows={block.rows} />;
          case "heading":
            return (
              <Text key={at} accessibilityRole="header" selectable style={{ color: c.text, fontSize: block.level <= 1 ? type.title : block.level === 2 ? type.large + 1 : type.large, fontWeight: "600", marginTop: at === 0 ? 0 : space.sm }}>
                {inline(block.text, c)}
              </Text>
            );
          case "item":
            return (
              <View key={at} style={{ flexDirection: "row", paddingLeft: block.depth * space.xl, gap: space.md }}>
                <Text style={[body, { color: c.text3, minWidth: 16 }]}>{block.mark}</Text>
                <Text selectable style={[body, { flex: 1 }]}>
                  {inline(block.text, c)}
                </Text>
              </View>
            );
          case "quote":
            return (
              <View key={at} style={{ borderLeftWidth: 2, borderLeftColor: c.borderStrong, paddingLeft: space.lg }}>
                <Text selectable style={[body, { color: c.text2 }]}>
                  {inline(block.text, c)}
                </Text>
              </View>
            );
          case "rule":
            return <View key={at} style={{ height: 1, backgroundColor: c.border, marginVertical: space.sm }} />;
          case "para":
            return (
              <Text key={at} selectable style={body}>
                {inline(block.text, c)}
              </Text>
            );
        }
      })}
    </View>
  );
});
