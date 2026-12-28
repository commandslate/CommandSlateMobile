import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { Computer, PairLink } from "./src/client";
import { demoLink } from "./src/demo";
import { computerLink } from "./src/link";
import { saveComputer, savedComputer } from "./src/saved";
import { ChangesScreen } from "./src/screens/ChangesScreen";
import { ChatScreen } from "./src/screens/ChatScreen";
import { ConnectScreen } from "./src/screens/ConnectScreen";
import { NewProjectScreen } from "./src/screens/NewProjectScreen";
import { NewThreadScreen } from "./src/screens/NewThreadScreen";
import { PairingScreen } from "./src/screens/PairingScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { ThreadsScreen } from "./src/screens/ThreadsScreen";
import { SessionProvider, useMoved } from "./src/session";
import { ConfirmSheet } from "./src/ui/ConfirmSheet";
import { OverScreen, OverSheets } from "./src/ui/Sheet";
import { useTheme } from "./src/theme";
import { words as t } from "./src/words";

type Stage =
  | { at: "starting" }
  /** Not paired; [shut] when a pairing this phone had was ended. */
  | { at: "connect"; shut?: "revoked" | "unpaired" }
  | { at: "pairing"; link: PairLink }
  | { at: "paired"; computer: Computer }
  | { at: "demo" };

type Screens = { Threads: undefined; Chat: { thread: string }; NewThread: { project?: string; computer?: string }; NewProject: { retry?: string }; Settings: undefined; Changes: { thread: string } };
const Stack = createNativeStackNavigator<Screens>();

/** A thread that moves to another computer while it is open goes on in place: the same screen, on its new id. */
function ChatAt(props: { thread: string; onBack: () => void; onChanges: (thread: string) => void }) {
  const thread = useMoved(props.thread);
  return <ChatScreen key={thread} thread={thread} onBack={props.onBack} onChanges={() => props.onChanges(thread)} />;
}
function ChangesAt(props: { thread: string; onBack: () => void }) {
  const thread = useMoved(props.thread);
  return <ChangesScreen key={thread} thread={thread} onBack={props.onBack} />;
}

function Paired(props: { computer: Computer | null; onLeave: () => void; onShut: (why: "revoked" | "unpaired") => void }) {
  const { computer } = props;
  const link = useMemo(() => (computer ? computerLink(computer) : demoLink()), [computer]);
  return (
    <SessionProvider link={link} onShut={props.onShut}>
      <OverSheets.Provider value={<ConfirmSheet />}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Threads">{({ navigation }) => <ThreadsScreen onOpen={(thread) => navigation.navigate("Chat", { thread })} onNew={(project, computer) => navigation.navigate("NewThread", { project, computer })} onNewProject={(retry) => navigation.navigate("NewProject", { retry })} onTab={(tab) => tab === "settings" && navigation.navigate("Settings")} />}</Stack.Screen>
        <Stack.Screen name="Settings" options={{ animation: "none" }}>{({ navigation }) => <SettingsScreen computer={computer} onTab={(tab) => tab === "threads" && navigation.popTo("Threads")} onNew={() => navigation.navigate("NewThread", {})} onLeave={props.onLeave} />}</Stack.Screen>
        <Stack.Screen name="NewThread">{({ navigation, route }) => <NewThreadScreen project={route.params.project} computer={route.params.computer} onBack={() => navigation.goBack()} onNewProject={() => navigation.navigate("NewProject", {})} onStarted={(thread) => navigation.replace("Chat", { thread })} />}</Stack.Screen>
        <Stack.Screen name="NewProject">{({ navigation, route }) => <NewProjectScreen retry={route.params.retry} onBack={() => navigation.goBack()} onStarted={(thread) => (navigation.popTo("Threads"), navigation.navigate("Chat", { thread }))} onCloned={(project) => (navigation.popTo("Threads"), navigation.navigate("NewThread", { project }))} />}</Stack.Screen>
        <Stack.Screen name="Chat">{({ navigation, route }) => <ChatAt thread={route.params.thread} onBack={() => navigation.goBack()} onChanges={(thread) => navigation.navigate("Changes", { thread })} />}</Stack.Screen>
        <Stack.Screen name="Changes">{({ navigation, route }) => <ChangesAt thread={route.params.thread} onBack={() => navigation.goBack()} />}</Stack.Screen>
      </Stack.Navigator>
      <OverScreen />
      </OverSheets.Provider>
    </SessionProvider>
  );
}

export default function App() {
  const { dark, c } = useTheme();
  const [stage, setStage] = useState<Stage>({ at: "starting" });
  useEffect(() => {
    void savedComputer().then((computer) => setStage(computer ? { at: "paired", computer } : { at: "connect" }));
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
            onPaired={(computer) => {
              void saveComputer(computer);
              setStage({ at: "paired", computer });
            }}
          />
        ) : (
          <NavigationContainer theme={navigation}>
            <Paired key={stage.at === "paired" ? stage.computer.address : "demo"} computer={stage.at === "paired" ? stage.computer : null} onLeave={() => forget()} onShut={forget} />
          </NavigationContainer>
        )}
      </View>
    </SafeAreaProvider>
  );
}
