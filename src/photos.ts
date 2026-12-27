// Pictures for a message: picked from the phone's library or taken with its
// camera, shrunk, and held as JPEG bytes until the message is sent. The
// computer takes bytes alone and names the file itself.
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

/** The most pictures on one message: the computer's own cap. */
export const MAX_PHOTOS = 4;
/** The longest side sent. An agent reads no more than this. */
const LONGEST = 2000;

export type Photo = { uri: string; data: string };

async function shrunk(asset: ImagePicker.ImagePickerAsset): Promise<Photo | null> {
  const wide = asset.width >= asset.height;
  const resize = Math.max(asset.width, asset.height) > LONGEST ? [{ resize: wide ? { width: LONGEST } : { height: LONGEST } }] : [];
  const made = await manipulateAsync(asset.uri, resize, { compress: 0.72, format: SaveFormat.JPEG, base64: true });
  return made.base64 ? { uri: made.uri, data: made.base64 } : null;
}

/** The pictures the person picked, [room] at most; none when they backed out. */
export async function pickPhotos(room: number): Promise<Photo[]> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: room > 1, selectionLimit: room, quality: 1 });
  if (picked.canceled) return [];
  const out: Photo[] = [];
  for (const asset of picked.assets.slice(0, room)) {
    const one = await shrunk(asset);
    if (one) out.push(one);
  }
  return out;
}

/** One picture from the camera; null when the person backed out or said no to the camera. */
export async function takePhoto(): Promise<Photo | null> {
  const allowed = await ImagePicker.requestCameraPermissionsAsync();
  if (!allowed.granted) return null;
  const taken = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
  return taken.canceled || !taken.assets[0] ? null : shrunk(taken.assets[0]);
}
