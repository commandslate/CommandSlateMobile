// HTTPS to a server held to one certificate: the native half is in `ios/`
// and `android/`. Null where there is none (a browser), which cannot pin.
import { requireOptionalNativeModule } from "expo";

type Subscription = { remove(): void };

export type PinnedHttp = {
  /** POSTs [body]; the answer's status and headers. Its body follows as `onChunk` events for [id], then one `onEnd`. */
  request(id: string, url: string, headers: Record<string, string>, body: string, pin: string): Promise<{ status: number; headers: Record<string, string> }>;
  cancel(id: string): void;
  addListener(event: "onChunk", heard: (said: { id: string; text: string }) => void): Subscription;
  addListener(event: "onEnd", heard: (said: { id: string; error?: string }) => void): Subscription;
};

export const pinnedHttp = requireOptionalNativeModule<PinnedHttp>("PinnedHttp");
