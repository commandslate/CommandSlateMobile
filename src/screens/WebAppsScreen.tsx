// The web apps a thread's runs serve on the computer, and a browser to try
// one in. The phone names a run, never an address: the computer answers with
// a link that works once, and passes the page through from there.
import { ChevronLeft, Globe, RotateCw, X } from "lucide-react-native";
import { createElement, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "../session";
import { mono, radius, space, TOUCH, type, useTheme } from "../theme";
import { tap } from "../touch";
import { Banner, Button, Skeleton } from "../ui/parts";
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

export function WebAppsScreen(props: { thread: string; onBack: () => void }) {
  const { c } = useTheme();
  const { ask } = useSession();
  const [runs, setRuns] = useState<PhoneRun[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [shown, setShown] = useState<{ run: PhoneRun; url: string } | null>(null);

  const read = useCallback(() => {
    setFailed(null);
    ask({ verb: "runs", thread: props.thread }).then(
      (done) => setRuns(done.runs ?? []),
      () => (setRuns([]), setFailed(t.webListFailed)),
    );
  }, [ask, props.thread]);
  useEffect(read, [read]);

  const open = (run: PhoneRun) => {
    tap();
    setOpening(run.id);
    setFailed(null);
    ask({ verb: "preview", thread: props.thread, run: run.id })
      .then(
        (done) => (done.preview && originOf(done.preview) ? setShown({ run, url: done.preview }) : setFailed(t.webOpenFailed)),
        () => setFailed(t.webOpenFailed),
      )
      .finally(() => setOpening(null));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, minHeight: TOUCH + 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={6} onPress={props.onBack} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <ChevronLeft size={26} color={c.text} />
        </Pressable>
        <Text accessibilityRole="header" style={{ flex: 1, color: c.text, fontSize: type.base + 1, fontWeight: "600" }}>
          {t.webApps}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t.webReload} hitSlop={6} onPress={read} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <RotateCw size={19} color={c.text2} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        {failed ? <Banner tone="warn" words={failed} /> : null}
        {runs === null ? (
          <Skeleton rows={2} />
        ) : runs.length === 0 ? (
          <View style={{ alignItems: "center", gap: space.lg, paddingVertical: space.xxl * 2 }}>
            <Globe size={28} color={c.textOff} />
            <Text style={{ color: c.text2, fontSize: type.base, fontWeight: "600" }}>{t.webNone}</Text>
            <Text style={{ color: c.text3, fontSize: type.small, lineHeight: 20, textAlign: "center" }}>{t.webNoneWords}</Text>
            <Button kind="plain" label={t.webLookAgain} onPress={read} />
          </View>
        ) : (
          <View style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}>
            {runs.map((run, at) => (
              <Pressable key={run.id} accessibilityRole="button" disabled={opening !== null} onPress={() => open(run)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: TOUCH + 12, paddingHorizontal: space.lg + 2, paddingVertical: space.md, borderTopWidth: at === 0 ? 0 : 1, borderTopColor: c.border, backgroundColor: pressed ? c.raised : "transparent" })}>
                <Globe size={18} color={c.accent} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: type.small + 1, fontWeight: "600" }}>
                    {run.title}
                  </Text>
                  <Text numberOfLines={1} style={{ color: c.text3, fontSize: type.tiny, fontFamily: mono }}>
                    {run.byAgent ? t.webByAgent(run.at) : run.at}
                  </Text>
                </View>
                {opening === run.id ? <ActivityIndicator color={c.text3} /> : <Text style={{ color: c.accent, fontSize: type.small, fontWeight: "600" }}>{t.shownOpen}</Text>}
              </Pressable>
            ))}
          </View>
        )}
        {runs && runs.length > 0 ? <Text style={{ color: c.textOff, fontSize: type.tiny, lineHeight: 17, textAlign: "center" }}>{t.webNote}</Text> : null}
      </ScrollView>
      {shown ? <Browser run={shown.run} url={shown.url} onClose={() => setShown(null)} /> : null}
    </SafeAreaView>
  );
}
