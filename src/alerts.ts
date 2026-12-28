// Alerts with no push service and no account: while they are on, the app
// keeps listening to the computer off screen (Android's own "foreground
// service") and raises a notice on this phone when a thread comes to wait on
// the operator or finishes. Android only: iOS gives an app no such way.
import * as SecureStore from "expo-secure-store";
import { PermissionsAndroid, Platform } from "react-native";

import { watch } from "../modules/pinned-http";
import { busy } from "./going";
import type { PhoneThread } from "./wire";
import { words as t } from "./words";

const KEY = "cs.alerts";
/** How soon after one a second "finished" of the same thread is not worth another notice. */
const AGAIN_MS = 2 * 60_000;
/** When each thread's "finished", still standing on this phone, was raised. */
const finished = new Map<string, number>();

/** Whether this phone can raise alerts at all. */
export const canAlert = Platform.OS === "android" && watch !== null;

export async function alertsWanted(): Promise<boolean> {
  if (!canAlert) return false;
  try {
    return (await SecureStore.getItemAsync(KEY)) === "on";
  } catch {
    return false;
  }
}

/** Keeps the operator's choice, asking the system's leave when it is a yes; false when the system said no. */
export async function wantAlerts(on: boolean): Promise<boolean> {
  if (!canAlert) return false;
  if (on) {
    // Before Android 13 there is nothing to ask.
    if (Number(Platform.Version) >= 33) await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS").catch(() => undefined);
    if (!watch!.allowed()) return false;
  }
  await SecureStore.setItemAsync(KEY, on ? "on" : "off").catch(() => undefined);
  return true;
}

export function listenOffScreen(on: boolean): void {
  if (!canAlert) return;
  try {
    if (on) watch!.start(t.alertsListening, t.alertsChannelListening, t.alertsChannel);
    else watch!.stop();
  } catch {
    // The system refused the service: alerts then come only while the app is open.
  }
}

export function clearAlerts(): void {
  finished.clear();
  if (canAlert) watch!.clear();
}

/** What [now] holds that [before] did not: a thread come to wait on the operator, or one that finished. */
export function newsOf(before: PhoneThread[], now: PhoneThread[]): { key: string; title: string; body: string }[] {
  const was = new Map(before.map((one) => [one.id, one]));
  return now.flatMap((one) => {
    const old = was.get(one.id);
    const title = one.title || t.untitled;
    if (one.waiting && old?.waiting !== one.waiting) {
      const body = one.waiting === "question" ? t.asksQuestion : one.waiting === "approval" ? t.asksApproval : one.note || t.needsYou;
      return [{ key: one.id, title, body }];
    }
    // Not while an agent the turn left behind still works: the thread is no more done than it was.
    if (old && busy(old) && !busy(one) && !one.waiting) return [{ key: one.id, title, body: t.alertFinished }];
    return [];
  });
}

export function raise(alerts: { key: string; title: string; body: string }[]): void {
  if (!canAlert) return;
  for (const one of alerts) {
    // What a background agent brings back starts one more short turn, and its end is the same news.
    const last = finished.get(one.key);
    if (one.body !== t.alertFinished) finished.delete(one.key);
    else if (last !== undefined && Date.now() - last < AGAIN_MS) continue;
    else finished.set(one.key, Date.now());
    watch!.alert(one.key, one.title, one.body);
  }
}
