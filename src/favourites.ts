// The models starred in the picker, as `agent/model`, kept on this phone so
// the Favourites tab is the same on every thread.
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

const KEY = "cs.modelFavourites";
const web = Platform.OS === "web";
const listeners = new Set<() => void>();

let favourites: ReadonlySet<string> = new Set();

function take(kept: string | null | undefined): void {
  try {
    const stored: unknown = JSON.parse(kept ?? "[]");
    favourites = new Set(Array.isArray(stored) ? stored.filter((s): s is string => typeof s === "string") : []);
    for (const listener of listeners) listener();
  } catch {
    // An unreadable list is an empty one.
  }
}

if (web) take(globalThis.localStorage?.getItem(KEY));
else SecureStore.getItemAsync(KEY).then(take, () => undefined);

export const favouriteKey = (agent: string, model: string): string => `${agent}/${model}`;

export function toggleFavourite(agent: string, model: string): void {
  const next = new Set(favourites);
  const key = favouriteKey(agent, model);
  if (!next.delete(key)) next.add(key);
  favourites = next;
  const kept = JSON.stringify([...next].sort());
  try {
    if (web) globalThis.localStorage?.setItem(KEY, kept);
    else void SecureStore.setItemAsync(KEY, kept).catch(() => undefined);
  } catch {
    // Storage refused: the stars then last until the app is closed.
  }
  for (const listener of listeners) listener();
}

export function useFavourites(): ReadonlySet<string> {
  return useSyncExternalStore(
    (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    () => favourites,
  );
}
