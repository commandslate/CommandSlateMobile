// The one thing this app remembers: where the paired computer is. The key
// that proves the pairing is not here; the system's cookie store holds it.
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "cs.computer";
const web = Platform.OS === "web";

export async function savedComputer(): Promise<string | null> {
  try {
    return web ? globalThis.localStorage?.getItem(KEY) ?? null : await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function saveComputer(address: string | null): Promise<void> {
  try {
    if (web) address === null ? globalThis.localStorage?.removeItem(KEY) : globalThis.localStorage?.setItem(KEY, address);
    else if (address === null) await SecureStore.deleteItemAsync(KEY);
    else await SecureStore.setItemAsync(KEY, address);
  } catch {
    // Storage refused: the pairing then lasts until the app is closed.
  }
}
