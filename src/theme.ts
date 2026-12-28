// The desktop app's own look: Default's two sides, Carbon in the dark and
// Light in the light, with its spacing, corners and type sizes. The values
// are the desktop's `--cs-*` tokens; a change there is copied here by hand.
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { Platform, useColorScheme } from "react-native";

export type Colors = {
  bg: string;
  list: string;
  surface: string;
  raised: string;
  overlay: string;
  border: string;
  borderStrong: string;
  text: string;
  text2: string;
  text3: string;
  textOff: string;
  accent: string;
  accentSolid: string;
  onAccent: string;
  accentSubtle: string;
  success: string;
  successSubtle: string;
  warning: string;
  warningSubtle: string;
  danger: string;
  dangerSubtle: string;
};

const carbon: Colors = {
  bg: "#303030",
  list: "#242424",
  surface: "#353535",
  raised: "#393939",
  overlay: "#404040",
  border: "rgba(255, 255, 255, 0.10)",
  borderStrong: "rgba(255, 255, 255, 0.20)",
  text: "#ffffff",
  text2: "#e5e5e5",
  text3: "#cbcbcb",
  textOff: "#7d7d7d",
  accent: "#bacbd6",
  accentSolid: "#8c939a",
  onAccent: "#0c0d0e",
  accentSubtle: "rgba(185, 194, 203, 0.24)",
  success: "#62bd8e",
  successSubtle: "rgba(86, 178, 130, 0.16)",
  warning: "#dcb05a",
  warningSubtle: "rgba(212, 164, 67, 0.16)",
  danger: "#f1958e",
  dangerSubtle: "rgba(229, 98, 90, 0.16)",
};

const light: Colors = {
  bg: "#ffffff",
  list: "#f4f5f6",
  surface: "#ffffff",
  raised: "#ebedef",
  overlay: "#ffffff",
  border: "rgba(11, 13, 16, 0.094)",
  borderStrong: "rgba(11, 13, 16, 0.165)",
  text: "#16191d",
  text2: "#474c53",
  text3: "#5f646b",
  textOff: "#9aa0a6",
  accent: "#34496e",
  accentSolid: "#34496e",
  onAccent: "#ffffff",
  accentSubtle: "rgba(74, 100, 145, 0.14)",
  success: "#156a47",
  successSubtle: "rgba(24, 119, 79, 0.10)",
  warning: "#805300",
  warningSubtle: "rgba(242, 178, 55, 0.16)",
  danger: "#b22b33",
  dangerSubtle: "rgba(194, 47, 56, 0.10)",
};

/** The desktop's steps, a little larger where a thumb has to land. */
export const space = { xs: 2, sm: 4, md: 8, lg: 12, xl: 16, xxl: 24 } as const;
export const radius = { sm: 6, md: 8, lg: 10, xl: 12, pill: 999 } as const;
/** The desktop reads at 13px from a desk; a phone in the hand needs two more to read, and one more in a list that is scanned ([row]). */
export const type = { tiny: 12, small: 13, row: 14, base: 15, large: 17, title: 19, headline: 22 } as const;
export const mono = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, Consolas, monospace" });
/** The smallest thing a thumb is asked to hit. */
export const TOUCH = 44;

export type Theme = { dark: boolean; c: Colors };

/** How the app looks: as the phone does, or one side always. */
export type Look = "system" | "light" | "dark";
const LOOK_KEY = "cs.look";
let look: Look = "system";
const lookers = new Set<() => void>();
const heed = (next: Look) => {
  look = next;
  for (const tell of lookers) tell();
};
// The keychain answers after the first frame; the phone's own look stands until then.
if (Platform.OS !== "web") void SecureStore.getItemAsync(LOOK_KEY).then((kept) => (kept === "light" || kept === "dark") && heed(kept), () => undefined);

export function setLook(next: Look): void {
  heed(next);
  if (Platform.OS !== "web") void SecureStore.setItemAsync(LOOK_KEY, next).catch(() => undefined);
}

const watchLook = (tell: () => void) => (lookers.add(tell), () => void lookers.delete(tell));
export const useLook = (): Look => useSyncExternalStore(watchLook, () => look, () => look);

export function useTheme(): Theme {
  const picked = useLook();
  const system = useColorScheme() !== "light";
  const dark = picked === "system" ? system : picked === "dark";
  return { dark, c: dark ? carbon : light };
}
