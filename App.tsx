import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { PairLink } from "./src/client";
import { demoLink } from "./src/demo";
import { computerLink } from "./src/link";
import { saveComputer, savedComputer } from "./src/saved";
import { ChatScreen } from "./src/screens/ChatScreen";
import { ConnectScreen } from "./src/screens/ConnectScreen";
import { PairingScreen } from "./src/screens/PairingScreen";
import { ThreadsScreen } from "./src/screens/ThreadsScreen";
import { SessionProvider } from "./src/session";
import { useTheme } from "./src/theme";
import { words as t } from "./src/words";

type Stage =
  | { at: "starting" }
  /** Not paired; [shut] when a pairing this phone had was ended. */
  | { at: "connect"; shut?: "revoked" | "unpaired" }
  | { at: "pairing"; link: PairLink }
  | { at: "paired"; address: string }
  | { at: "demo" };

type Screens = { Threads: undefined; Chat: { thread: string } };
const Stack = createNativeStackNavigator<Screens>();

function Paired(props: { address: string | null; onLeave: () => void; onShut: (why: "revoked" | "unpaired") => void }) {
  const { address } = props;
  const link = useMemo(() => (address ? computerLink(address) : demoLink()), [address]);
  return (
    <SessionProvider link={link} onShut={props.onShut}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Threads">{({ navigation }) => <ThreadsScreen onOpen={(thread) => navigation.navigate("Chat", { thread })} onLeave={props.onLeave} />}</Stack.Screen>
        <Stack.Screen name="Chat">{({ navigation, route }) => <ChatScreen thread={route.params.thread} onBack={() => navigation.goBack()} />}</Stack.Screen>
      </Stack.Navigator>
    </SessionProvider>
  );
}

export default function App() {
  const { dark, c } = useTheme();
  const [stage, setStage] = useState<Stage>({ at: "starting" });
  useEffect(() => {
    void savedComputer().then((address) => setStage(address ? { at: "paired", address } : { at: "connect" }));
  }, []);

  const forget = (shut?: "revoked" | "unpaired") => {
    void saveComputer(null);
    setStage({ at: "connect", shut });
  };
  const base = dark ? DarkTheme : DefaultTheme;
  const navigation = { ...base, colors: { ...base.colors, background: c.list, card: c.bg, text: c.text, border: c.border, primary: c.accent } };
  const notice = stage.at === "connect" && stage.shut ? (stage.shut === "revoked" ? { title: t.revokedTitle, words: t.revoked } : { title: t.unpairedTitle, words: t.unpaired }) : undefined;

  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? "light" : "dark"} />
      <View style={{ flex: 1, backgroundColor: c.list }}>
        {stage.at === "starting" ? null : stage.at === "connect" ? (
          <ConnectScreen notice={notice} onLink={(link) => setStage({ at: "pairing", link })} onDemo={() => setStage({ at: "demo" })} />
        ) : stage.at === "pairing" ? (
          <PairingScreen
            link={stage.link}
            onCancel={() => setStage({ at: "connect" })}
            onPaired={() => {
              void saveComputer(stage.link.address);
              setStage({ at: "paired", address: stage.link.address });
            }}
          />
        ) : (
          <NavigationContainer theme={navigation}>
            <Paired key={stage.at === "paired" ? stage.address : "demo"} address={stage.at === "paired" ? stage.address : null} onLeave={() => forget()} onShut={forget} />
          </NavigationContainer>
        )}
      </View>
    </SafeAreaProvider>
  );
}
