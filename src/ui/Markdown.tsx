// An agent's words, drawn. They are not to be trusted: this reads a small,
// known part of markdown and draws everything else as the text it is. No
// HTML, no picture is ever fetched, and a link opens only when it is http(s).
import { memo, type ReactNode } from "react";
import { Linking, ScrollView, Text, View } from "react-native";

import { mono, radius, space, type, useTheme, type Colors } from "../theme";

type Block =
  | { kind: "code"; text: string }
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
    // A table keeps its columns only in fixed-width type.
    if (/^\s*\|.*\|\s*$/.test(line)) {
      flush();
      const rows = [line];
      while (i + 1 < lines.length && /^\s*\|.*\|\s*$/.test(lines[i + 1])) rows.push(lines[++i]);
      out.push({ kind: "code", text: rows.join("\n") });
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
export function Code(props: { text: string; label?: string; wrap?: boolean }) {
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
    <ScrollView horizontal accessibilityLabel={props.label} style={{ backgroundColor: c.list, borderRadius: radius.md, borderWidth: 1, borderColor: c.border }} contentContainerStyle={{ padding: space.lg }}>
      <Text selectable style={{ fontFamily: mono, fontSize: type.small, lineHeight: 19, color: c.text2 }}>
        {props.text}
      </Text>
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
            return <Code key={at} text={block.text} />;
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
