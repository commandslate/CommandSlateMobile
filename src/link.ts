// What the screens ask of a computer, whichever kind it is: the paired one
// over the network, or the samples.
import { act, follow, type Computer, type Listener } from "./client";
import type { Act, Done } from "./wire";

export type Link = {
  /** Sample threads: nothing is reached. */
  demo: boolean;
  follow(thread: string | null, on: Listener): () => void;
  act(asked: Act): Promise<Done>;
};

export const computerLink = (computer: Computer): Link => ({
  demo: false,
  follow: (thread, on) => follow(computer, thread, on),
  act: (asked) => act(computer, asked),
});
