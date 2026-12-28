import { CameraView, useCameraPermissions } from "expo-camera";
import { QrCode } from "lucide-react-native";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { readPairLink, type PairLink } from "../client";
import { radius, space, TOUCH, type, useTheme } from "../theme";
import { Button } from "../ui/parts";
import { words as t } from "../words";

/** The camera, until it reads a pairing code. Any other code is said to be not ours and looked past. */
function Scanner(props: { onLink: (link: PairLink) => void; onCancel: () => void }) {
  const { c } = useTheme();
  const [permission, request] = useCameraPermissions();
  const [notOurs, setNotOurs] = useState(false);
  const done = useRef(false);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.list }}>
      <View style={{ flex: 1, padding: space.xxl, gap: space.xl }}>
        <View style={{ gap: space.md }}>
          <Text accessibilityRole="header" style={{ color: c.text, fontSize: type.title, fontWeight: "600" }}>
            {t.scanTitle}
          </Text>
          <Text style={{ color: c.text3, fontSize: type.base, lineHeight: 22 }}>{t.scanWords}</Text>
        </View>
        <View style={{ flex: 1, borderRadius: radius.xl, overflow: "hidden", borderWidth: 1, borderColor: c.border, backgroundColor: c.bg, alignItems: "center", justifyContent: "center" }}>
          {permission?.granted ? (
            <CameraView
              style={{ alignSelf: "stretch", flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => {
                if (done.current) return;
                const link = readPairLink(data);
                if (!link) return setNotOurs(true);
                done.current = true;
                props.onLink(link);
              }}
            />
          ) : (
            <View style={{ padding: space.xxl, gap: space.xl, alignItems: "center" }}>
              <Text style={{ color: c.text2, fontSize: type.base, textAlign: "center", lineHeight: 22 }}>{t.scanNeedsCamera}</Text>
              <Button label={t.scanAllow} onPress={() => void request()} />
            </View>
          )}
        </View>
        {notOurs ? (
          <Text accessibilityRole="alert" style={{ color: c.warning, fontSize: type.small, textAlign: "center" }}>
            {t.scanNotOurs}
          </Text>
        ) : null}
        <Button kind="plain" label={t.cancel} onPress={props.onCancel} />
      </View>
    </SafeAreaView>
  );
}

/** Where an unpaired phone starts: scan the computer's code, paste its link, or look at the samples. */
export function ConnectScreen(props: { notice?: { title: string; words: string }; onLink: (link: PairLink) => void; onDemo: () => void }) {
  const { c } = useTheme();
  const [scanning, setScanning] = useState(false);
  const [pasted, setPasted] = useState("");
  const [bad, setBad] = useState(false);
  if (scanning) return <Scanner onLink={props.onLink} onCancel={() => setScanning(false)} />;
  const pair = () => {
    const link = readPairLink(pasted);
    if (link) props.onLink(link);
    else setBad(true);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.list }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: space.xxl, gap: space.xxl }}>
          <View style={{ gap: space.lg }}>
            <Text style={{ color: c.text3, fontSize: type.small, fontWeight: "600", letterSpacing: 0.4 }}>{t.appName}</Text>
            <Text accessibilityRole="header" style={{ color: c.text, fontSize: type.headline, fontWeight: "600", lineHeight: 28 }}>
              {props.notice?.title ?? t.connectTitle}
            </Text>
            <Text style={{ color: c.text2, fontSize: type.base, lineHeight: 23 }}>{props.notice?.words ?? t.connectWords}</Text>
          </View>

          <Button label={t.scan} icon={<QrCode size={18} color={c.onAccent} />} onPress={() => setScanning(true)} />

          <View style={{ gap: space.md }}>
            <Text style={{ color: c.text3, fontSize: type.small }}>{t.paste}</Text>
            <View style={{ flexDirection: "row", gap: space.md }}>
              <TextInput
                value={pasted}
                onChangeText={(text) => (setPasted(text), setBad(false))}
                onSubmitEditing={pair}
                placeholder={t.pasteHint}
                accessibilityLabel={t.paste}
                placeholderTextColor={c.textOff}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="go"
                style={{ flex: 1, minHeight: TOUCH, color: c.text, fontSize: type.base, backgroundColor: c.surface, borderWidth: 1, borderColor: bad ? c.danger : c.border, borderRadius: radius.lg, paddingHorizontal: space.lg }}
              />
              <Button kind="plain" label={t.pasteGo} disabled={pasted.trim() === ""} onPress={pair} />
            </View>
            {bad ? (
              <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: type.small }}>
                {t.pasteBad}
              </Text>
            ) : null}
          </View>

          <View style={{ gap: space.lg }}>
            <Text style={{ color: c.text3, fontSize: type.small, lineHeight: 19 }}>{t.tailscaleNote}</Text>
            <Button kind="quiet" label={t.demo} onPress={props.onDemo} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
