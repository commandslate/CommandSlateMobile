// Threads this phone just started, held until their first message shows: the
// computer lists a thread before its agent is up, and its chat is empty then.

/** What was asked and when. [worktrees]: how many the computer cuts first. [finding]: it starts on no repo, and its agent finds the ones it needs. */
export type Begun = { text: string; at: number; photos: number; worktrees: number; finding: boolean };

const held = new Map<string, Begun>();

export const begin = (thread: string, begun: Begun): void => void held.set(thread, begun);
export const begunOf = (thread: string): Begun | undefined => held.get(thread);
export const forgetBegun = (thread: string): void => void held.delete(thread);
