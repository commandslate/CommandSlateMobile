// What the screens ask of a computer, whichever kind it is: the paired one
// over the network, or the samples.
import { act, follow, type Listener } from "./client";
import type { Act, ChatUpdate } from "./wire";

export type Link = {
  /** Sample threads: nothing is reached. */
  demo: boolean;
  follow(thread: string | null, on: Listener): () => void;
  act(asked: Act): Promise<{ page?: ChatUpdate }>;
};

export const computerLink = (address: string): Link => ({
  demo: false,
  follow: (thread, on) => follow(address, thread, on),
  act: (asked) => act(address, asked),
});
