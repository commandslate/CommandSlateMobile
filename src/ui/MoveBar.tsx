// Over the reply box while a thread moves to another computer, waits to, or
// stopped part way: where it goes, and the way out where there is one.
import { MonitorUp } from "lucide-react-native";
import { ActivityIndicator, Text, View } from "react-native";

import { space, TOUCH, type, useTheme } from "../theme";
import type { Moving } from "../wire";
import { words as t } from "../words";
import { Button } from "./parts";

export function MoveBar(props: { moving: Moving; away: boolean; onCancel: () => void; onAgain: () => void }) {
  const { c } = useTheme();
  const { moving } = props;
  const failed = moving.state === "failed";
  const small = { minHeight: TOUCH, paddingHorizontal: space.lg } as const;
  return (
    <View accessibilityRole={failed ? "alert" : undefined} style={{ borderTopWidth: 1, borderTopColor: c.border, backgroundColor: failed ? c.warningSubtle : c.accentSubtle, paddingHorizontal: space.xl, paddingVertical: space.sm + 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH }}>
        {moving.state === "moving" ? <ActivityIndicator size="small" color={c.accent} /> : <MonitorUp size={18} color={failed ? c.warning : c.text2} />}
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={{ color: failed ? c.warning : c.text, fontSize: type.small + 1, fontWeight: "600" }}>{t.moveState[moving.state](moving.to)}</Text>
          {moving.why ? <Text style={{ color: c.text2, fontSize: type.small, lineHeight: 18 }}>{moving.why}</Text> : null}
        </View>
        {moving.state === "waiting" ? <Button kind="quiet" label={t.cancel} disabled={props.away} onPress={props.onCancel} style={small} /> : null}
      </View>
      {failed ? (
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: space.md }}>
          <Button kind="quiet" label={t.moveKeep} disabled={props.away} onPress={props.onCancel} style={small} />
          <Button kind="plain" label={t.moveAgain} disabled={props.away} onPress={props.onAgain} style={small} />
        </View>
      ) : null}
    </View>
  );
}
