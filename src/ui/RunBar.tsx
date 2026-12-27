// The web apps a thread's runs serve on the computer, as a strip in its chat,
// and a browser to try one in. The phone names a run, never an address: the computer answers with
// a link that works once, and passes the page through from there.
import { RotateCw, X } from "lucide-react-native";
import { createElement, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Modal, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "../session";
import { mono, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import type { PhoneRun } from "../wire";
import { words as t } from "../words";

const originOf = (url: string): string => /^https:\/\/[^/]+/.exec(url)?.[0] ?? "";

/** The page, full screen, with a way out and a reload. A link that leaves the web app opens in the phone's own browser. */
function Browser(props: { run: PhoneRun; url: string; onClose: () => void }) {
  const { c } = useTheme();
  const origin = originOf(props.url);
  const view = useRef<{ reload: () => void } | null>(null);
  const [loading, setLoading] = useState(true);
  const page = () => {
    if (Platform.OS === "web") return createElement("iframe", { src: props.url, style: { flex: 1, border: 0, background: "#fff" } });
    // Loaded here, not at the top, so the web build never asks for it.
    const { WebView } = require("react-native-webview") as typeof import("react-native-webview");
    return (
      <WebView
        ref={view as never}
        source={{ uri: props.url }}
        originWhitelist={["https://*"]}
        onShouldStartLoadWithRequest={(request) => {
          if (request.url.startsWith(`${origin}/`) || request.url === origin || request.url.startsWith("about:")) return true;
          if (request.isTopFrame !== false && /^https?:\/\//.test(request.url)) void Linking.openURL(request.url);
          return request.isTopFrame === false;
        }}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        allowFileAccess={false}
        setSupportMultipleWindows={false}
        mixedContentMode="never"
        geolocationEnabled={false}
        style={{ flex: 1, backgroundColor: "#fff" }}
      />
    );
  };
  const button = (label: string, icon: React.ReactNode, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={4} onPress={onPress} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      {icon}
    </Pressable>
  );
  return (
    <Modal animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, minHeight: TOUCH + 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
          {button(t.close, <X size={22} color={c.text2} />, props.onClose)}
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small + 1, fontWeight: "600" }}>
              {props.run.title}
            </Text>
            <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
              {props.run.at}
            </Text>
          </View>
          {loading && Platform.OS !== "web" ? <View style={{ width: TOUCH, alignItems: "center" }}><ActivityIndicator color={c.text3} /></View> : button(t.webReload, <RotateCw size={19} color={c.text2} />, () => view.current?.reload())}
        </View>
        {page()}
      </SafeAreaView>
    </Modal>
  );
}

/**
 * A strip above the composer for each web app the thread runs now: its name,
 * its local address, and Open. It is there only while one runs.
 */
export function RunBar(props: { thread: string; working: boolean; steps: number }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [runs, setRuns] = useState<PhoneRun[]>([]);
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState<{ run: PhoneRun; url: string } | null>(null);

  const read = useCallback(() => {
    // A computer that does not know the ask shows no strip.
    ask({ verb: "runs", thread: props.thread }).then(
      (done) => setRuns(done.runs ?? []),
      () => undefined,
    );
  }, [ask, props.thread]);
  // A run starts or stops as the agent works, so it is read again as steps come, and now and then besides.
  useEffect(() => {
    const soon = setTimeout(read, 600);
    return () => clearTimeout(soon);
  }, [read, props.working, props.steps]);
  useEffect(() => {
    const timer = setInterval(read, 20_000);
    return () => clearInterval(timer);
  }, [read]);

  const open = (run: PhoneRun) => {
    tap();
    setOpening(run.id);
    setFailed(false);
    ask({ verb: "preview", thread: props.thread, run: run.id })
      .then(
        (done) => (done.preview && originOf(done.preview) ? setShown({ run, url: done.preview }) : setFailed(true)),
        () => setFailed(true),
      )
      .finally(() => setOpening(null));
  };

  if (runs.length === 0) return null;
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }}>
      {runs.map((run) => (
        <Pressable key={run.id} accessibilityRole="button" accessibilityLabel={t.webOpen(run.title)} disabled={opening !== null} onPress={() => open(run)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: TOUCH, paddingHorizontal: space.xl, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.success }} />
          <Text numberOfLines={1} style={{ flexShrink: 1, color: c.text2, fontSize: type.small, fontWeight: "600" }}>
            {run.title}
          </Text>
          <Text numberOfLines={1} style={{ flex: 1, color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
            {run.at}
          </Text>
          {opening === run.id ? <ActivityIndicator color={c.text3} /> : <Text style={{ color: c.accent, fontSize: type.small, fontWeight: "600" }}>{t.shownOpen}</Text>}
        </Pressable>
      ))}
      {failed ? <Text style={{ color: c.danger, fontSize: type.tiny, lineHeight: 17, paddingHorizontal: space.xl, paddingBottom: space.md }}>{t.webOpenFailed}</Text> : null}
      {shown ? <Browser run={shown.run} url={shown.url} onClose={() => setShown(null)} /> : null}
    </View>
  );
}
