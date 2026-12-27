import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { NotDone, post, type PairLink } from "../client";
import { mono, radius, space, type, useTheme } from "../theme";
import { Button } from "../ui/parts";
import { PATHS } from "../wire";
import { words as t } from "../words";

const POLL_MS = 1_500;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function wordsOf(error: unknown): string {
  const refused = error instanceof NotDone ? error.refused : "offline";
  if (refused === "refused") return t.pairRefused;
  if (refused === "tooMany") return t.pairTooMany;
  return refused === "offline" ? t.pairOffline : t.pairClosed;
}

/** A code works once, so it is shown to the computer once per scan, whatever React does with the screen. */
const begun = new Map<string, Promise<{ claim: string; digits: string }>>();

/** One code's pairing: the digits to compare with the computer's, until the operator answers there. */
export function PairingScreen(props: { link: PairLink; onPaired: () => void; onCancel: () => void }) {
  const { c } = useTheme();
  const { address, code } = props.link;
  const [digits, setDigits] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let over = false;
    const pair = async () => {
      const asking = begun.get(code) ?? post<{ claim: string; digits: string }>(address, PATHS.begin, { code });
      begun.set(code, asking);
      const { claim, digits } = await asking;
      if (over) return;
      setDigits(digits);
      while (!over) {
        const said = await post<{ state: "waiting" | "paired" }>(address, PATHS.wait, { claim }).catch((error: unknown) => {
          // A dropped connection is waited out: the claim still stands.
          if (error instanceof NotDone && error.refused === "offline") return null;
          throw error;
        });
        if (over) return;
        if (said?.state === "paired") return props.onPaired();
        await wait(POLL_MS);
      }
    };
    pair().catch((error: unknown) => !over && setFailed(wordsOf(error)));
    return () => {
      over = true;
    };
    // The parent makes a new handler each render; one pairing is one run.
  }, [address, code]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.list }}>
      <View style={{ flex: 1, justifyContent: "center", padding: space.xxl, gap: space.xxl }}>
        <View style={{ gap: space.lg }}>
          <Text accessibilityRole="header" style={{ color: c.text, fontSize: type.headline, fontWeight: "600" }}>
            {t.pairTitle}
          </Text>
          <Text accessibilityRole={failed ? "alert" : undefined} style={{ color: failed ? c.danger : c.text2, fontSize: type.base, lineHeight: 23 }}>
            {failed ?? (digits ? t.pairWaiting : t.pairing)}
          </Text>
          <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.small, fontFamily: mono }}>
            {address}
          </Text>
        </View>
        {failed ? null : digits ? (
          <View accessible accessibilityLabel={`${digits.slice(0, 3)} ${digits.slice(3)}`} style={{ flexDirection: "row", justifyContent: "center", gap: space.md }}>
            {[...digits].map((digit, at) => (
              <View key={at} style={{ width: 44, height: 58, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", marginLeft: at === 3 ? space.lg : 0 }}>
                <Text style={{ color: c.text, fontSize: 28, fontWeight: "600", fontFamily: mono }}>{digit}</Text>
              </View>
            ))}
          </View>
        ) : (
          <ActivityIndicator color={c.accent} />
        )}
        <Button kind="plain" label={failed ? t.tryAgain : t.cancel} onPress={props.onCancel} />
      </View>
    </SafeAreaView>
  );
}
