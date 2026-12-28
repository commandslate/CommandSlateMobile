// What a new thread runs on: the computer it is given, and an agent, model
// and level that computer has. Picked in the new thread's box and in a new
// project's form.
import { useState } from "react";

import { useSession } from "./session";
import type { TunePick } from "./ui/ModelSheet";
import { LOCAL, type PhoneAgent, type PhoneEnvironment } from "./wire";
import { words as t } from "./words";

export type Tuned = { agent?: string; model?: string; effort?: string; boost?: true };

/** [tuned] without what [agents] do not offer: another computer may have other agents, or fewer models. */
function offered(tuned: Tuned, agents: PhoneAgent[]): Tuned {
  const agent = agents.find((one) => one.id === tuned.agent);
  if (!agent) return {};
  if (tuned.model && !agent.models?.some((one) => one.id === tuned.model)) return { agent: agent.id };
  return { ...tuned, ...(tuned.effort && !agent.efforts?.includes(tuned.effort) ? { effort: undefined } : {}), ...(tuned.boost && !agent.boost ? { boost: undefined } : {}) };
}

/** Another agent has other models, so its pick starts over. */
function tunedBy(was: Tuned, pick: TunePick): Tuned {
  if (pick.agent !== undefined) return pick.agent === null ? {} : { agent: pick.agent, ...(pick.model ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}) };
  return { ...was, ...(pick.model ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}), ...(pick.boost === undefined ? {} : { boost: pick.boost ? (true as const) : undefined }) };
}

export type Runs = {
  /** The computer's id to send; undefined for the operator's own, which an older desktop would refuse to be told. */
  environment?: string;
  /** The computer picked, unless it is no longer listed. */
  on?: PhoneEnvironment;
  /** Every computer there is, the operator's own first. */
  all: PhoneEnvironment[];
  /** Whether there is a computer to pick at all. */
  choice: boolean;
  /** Why it cannot run there now. */
  blocked?: string;
  agents: PhoneAgent[];
  /** What is shown and sent: only what the computer in front offers, however it came to be that one. */
  tuned: Tuned;
  pickComputer: (id: string) => void;
  tune: (pick: TunePick) => void;
};

/** [preset]: the computer when none is picked by hand. [first]: what was picked before. */
export function useRuns(preset?: string, first?: { environment?: string; tuned?: Tuned }): Runs {
  const { environments, agents: own } = useSession();
  /** Undefined leaves the pick to the computer. */
  const [all, setAll] = useState<Tuned>(first?.tuned ?? {});
  /** The computer picked by hand stands whatever the preset becomes. */
  const [byHand, setByHand] = useState<string | null>(first?.environment ?? null);
  // A desktop that names no computers has only itself.
  const wanted = environments.length === 0 ? LOCAL : (byHand ?? preset ?? LOCAL);
  const on = environments.find((one) => one.id === wanted);
  const choice = environments.length > 1 || (environments.length === 1 && !on);
  const agents = on?.agents ?? own;
  return {
    ...(wanted === LOCAL ? {} : { environment: wanted }),
    on,
    all: environments,
    choice,
    blocked: !choice ? undefined : !on ? t.envNotThere : on.ready ? undefined : t.envNowOffline(on.name),
    agents,
    tuned: offered(all, agents),
    pickComputer: (id) => {
      setByHand(id);
      setAll((was) => offered(was, environments.find((one) => one.id === id)?.agents ?? own));
    },
    tune: (pick) => setAll((was) => tunedBy(offered(was, agents), pick)),
  };
}
