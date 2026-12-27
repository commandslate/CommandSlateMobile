import { Platform, Vibration } from "react-native";

/** A short buzz under the thumb, so a press that sent something is felt. The web has none. */
export function tap(): void {
  if (Platform.OS !== "web") Vibration.vibrate(8);
}
