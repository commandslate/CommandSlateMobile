// The one thing this app remembers: the paired computer. Over Tailscale
// that is only where it is, and the key that proves the pairing stays in the
// system's cookie store. On the local network it is also the certificate's
// pin and this phone's key, which no cookie store would send to a server the
// system does not trust. All of it is in the keychain.
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import type { Computer } from "./client";

const KEY = "cs.computer";
const web = Platform.OS === "web";

const text = (v: unknown): v is string => typeof v === "string" && v !== "";

export async function savedComputer(): Promise<Computer | null> {
  try {
    const kept = web ? (globalThis.localStorage?.getItem(KEY) ?? null) : await SecureStore.getItemAsync(KEY);
    if (!kept) return null;
    // The first build kept the address alone.
    if (!kept.startsWith("{")) return { address: kept };
    const read = JSON.parse(kept) as Partial<Computer>;
    if (!text(read.address)) return null;
    return { address: read.address, ...(text(read.pin) ? { pin: read.pin } : {}), ...(text(read.key) ? { key: read.key } : {}) };
  } catch {
    return null;
  }
}

export async function saveComputer(computer: Computer | null): Promise<void> {
  try {
    const kept = computer && JSON.stringify(computer);
    if (web) kept === null ? globalThis.localStorage?.removeItem(KEY) : globalThis.localStorage?.setItem(KEY, kept);
    else if (kept === null) await SecureStore.deleteItemAsync(KEY);
    else await SecureStore.setItemAsync(KEY, kept);
  } catch {
    // Storage refused: the pairing then lasts until the app is closed.
  }
}
