// The pictures the desktop app draws beside a name: an agent's own mark, and
// a project's tile (its picture, or its first letter on its own colour).
import { Bot, MessageSquare } from "lucide-react-native";
import { Image, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { MARKS } from "../marks";
import { useTheme } from "../theme";
import type { PhoneProject } from "../wire";

/** An agent's mark; a one-colour mark takes the ink of the theme it sits in. */
export function AgentMark(props: { id: string; size?: number }) {
  const { dark, c } = useTheme();
  const size = props.size ?? 16;
  const xml = MARKS[props.id] ?? MARKS[`${props.id}_${dark ? "dark" : "light"}`];
  return xml ? <SvgXml xml={xml} width={size} height={size} /> : <Bot size={size} color={c.text2} />;
}

const SVG = "data:image/svg+xml;base64,";

function svgOf(icon: string): string | null {
  if (!icon.startsWith(SVG)) return null;
  try {
    return decodeURIComponent(escape(atob(icon.slice(SVG.length))));
  } catch {
    return null;
  }
}

/** A project's tile, as the desktop's rail draws it. */
export function ProjectTile(props: { project: Pick<PhoneProject, "name" | "icon" | "hue">; size: number; round?: number }) {
  const { c } = useTheme();
  const { project, size } = props;
  const box = { width: size, height: size, borderRadius: props.round ?? Math.round(size * 0.28), overflow: "hidden", alignItems: "center", justifyContent: "center" } as const;
  if (project.icon) {
    const xml = svgOf(project.icon);
    // A drawn mark is often one dark colour with nothing behind it: it stands on the project's own tint, as its letter would.
    const tint = `hsl(${project.hue ?? 210}, 62%, 84%)`;
    return <View style={{ ...box, backgroundColor: xml ? tint : undefined }}>{xml ? <SvgXml xml={xml} color={`hsl(${project.hue ?? 210}, 45%, 22%)`} width={size} height={size} /> : <Image source={{ uri: project.icon }} style={{ width: size, height: size }} />}</View>;
  }
  if (!project.name) {
    return (
      <View style={{ ...box, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
        <MessageSquare size={Math.round(size * 0.45)} color={c.text3} />
      </View>
    );
  }
  return (
    <View style={{ ...box, backgroundColor: `hsl(${project.hue ?? 210}, 62%, 62%)` }}>
      <Text style={{ color: "#16181d", fontSize: Math.round(size * 0.42), fontWeight: "700" }}>{[...project.name.trim()][0]?.toUpperCase()}</Text>
    </View>
  );
}
