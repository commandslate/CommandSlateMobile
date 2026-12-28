// Sample threads, for looking around with no computer paired. It answers
// the same asks the real link does, from memory, and reaches nothing.
import { NotDone } from "./client";
import type { Link } from "./link";
import type { Act, Archived, Chat, ChatMessage, Making, News, PhoneAgent, PhoneEnvironment, PhoneProject, PhoneThread, SideChat, SpacePrefs, Term, ThreadRepo } from "./wire";

const MIN = 60_000;
const ago = (minutes: number) => new Date(Date.now() - minutes * MIN).toISOString();

const demoSides: SideChat[] = [];
const demoGroups = [{ id: "g-1", name: "This week", on: true }, { id: "g-2", name: "Later", on: false }];
const demoStash: { id: string; text: string; at: number }[] = [{ id: "s1", text: "Add a dry-run flag to the importer and print what would change.", at: Date.now() - 3_600_000 }];
const demoAccount = { on: "a1" };
const demoProposal = { open: true };
const demoMemory = { text: "Prefers small pull requests. The limiter lives in billing-api/src/limits.", paused: false };
const demoMate: ChatMessage[] = [{ id: "d1", kind: "assistant", text: "I read the limiter change. Two things: the key should include the route, and the test for bursts is missing." } as ChatMessage];
const demoArchive: Archived[] = [{ id: "a-1", title: "Try the new gateway locally", space: "billing-api", at: "2026-12-20T10:00:00Z" }, { id: "a-2", title: "Old onboarding copy", space: "", at: "2026-12-11T10:00:00Z" }];
const demoPrefs: SpacePrefs = { access: "full", away: "wait", questions: true, diffBase: "remote", agent: null };
/** The sample project's repos, and which of them its threads work in. */
let demoRepos: ThreadRepo[] = [{ id: "r1", name: "billing-api", on: true }, { id: "r2", name: "storefront-web", on: true }, { id: "r3", name: "design-tokens", on: false }];
let demoBehind = 2;
const demoTerms: Term[] = [{ id: "term1", title: "Terminal 1", running: true, run: false }, { id: "term2", title: "web dev", running: true, run: true }];
const demoTerm: string[] = ["$ npm test", "", "> storefront@1.4.0 test", "> vitest run", "", " ✓ src/login.test.ts (3)", " ✓ src/cart.test.ts (7)", "", " Test Files  2 passed (2)", "$ "];
let seq = 0;
const say = (kind: ChatMessage["kind"], text: string, more: Partial<ChatMessage> = {}): ChatMessage => ({ id: `m${++seq}`, seq, kind, text, at: Date.now() - (100 - seq) * MIN, ...more });

const PROJECTS: PhoneProject[] = [
  { id: "p1", name: "storefront", hue: 212, repos: [{ id: "r1", name: "storefront-web" }, { id: "r2", name: "storefront-api" }], environment: "studio" },
  { id: "p2", name: "billing-api", hue: 334, repos: [{ id: "r3", name: "billing-api" }] },
  { id: "p3", name: "design-system", hue: 152 },
  { id: "p0", name: "" },
];

let tuned: { agent: string; model?: string; effort?: string; boost?: boolean } = { agent: "claude", model: "opus", effort: "medium" };
const AGENTS: PhoneAgent[] = [
  { id: "claude", name: "Claude Code", models: [{ id: "fable", name: "Fable 5.2", description: "Most capable" }, { id: "opus", name: "Opus 5.6", description: "Deep work" }, { id: "sonnet", name: "Sonnet 5.6", description: "Everyday work" }, { id: "haiku", name: "Haiku 5.5", description: "Fastest", more: true }, { id: "opus-old", name: "Opus 5.5", more: true }], efforts: ["low", "medium", "high", "xhigh", "max"], model: "opus", effort: "medium", boost: "ultracode" },
  { id: "codex", name: "Codex", models: [{ id: "gpt", name: "GPT" }], efforts: ["low", "high"], model: "gpt", boost: "fast" },
];

/** The operator's own computer, one that is up and takes no pictures, one that does, and one that is off. */
const ENVIRONMENTS: PhoneEnvironment[] = [
  { id: "local", name: "Work desktop", ready: true, photos: true },
  { id: "studio", name: "Studio Mac", ready: true, photos: true, agents: [AGENTS[0]!] },
  { id: "build", name: "Build server", ready: true, agents: [AGENTS[1]!] },
  { id: "attic", name: "Attic Linux box", ready: false },
];

function sample(): { threads: PhoneThread[]; chats: Map<string, Chat> } {
  const threads: PhoneThread[] = [
    { id: "t1", title: "Fix the flaky login test", space: "storefront", waiting: "approval", working: true, at: ago(1), row: { provider: "claude", model: "opus", repo: "storefront-web", branch: "fix/flaky-login", diff: { added: 42, removed: 9 }, ci: "running", state: { kind: "waiting" }, workedMs: 1260000 } },
    { id: "t2", title: "Add dark mode to the invoice page", space: "storefront", waiting: "question", working: true, at: ago(4), row: { provider: "codex", repo: "storefront-web", moreRepos: 1, branch: "feat/invoice-dark", diff: { added: 118, removed: 31 }, state: { kind: "questions", count: 1 } } },
    { id: "t3", title: "Upgrade the payments SDK", space: "billing-api", computer: "Studio Mac", working: true, at: ago(2), row: { provider: "claude", repo: "billing-api", branch: "chore/payments-sdk-9", diff: { added: 230, removed: 187 }, ci: "failed", request: { label: "#48", merged: false }, ticket: "PAY-212", state: { kind: "worked" } } },
    { id: "t6", title: "Audit every page for contrast", space: "design-system", working: true, watching: { count: 3, agents: 2, label: "Check the forms", since: Date.now() - 12 * MIN }, at: ago(9), row: { provider: "claude", repo: "design-system", branch: "a11y/contrast", state: { kind: "worked" } } },
    { id: "t4", title: "Write release notes for 2.4", space: "", working: false, at: ago(55), row: { provider: "claude", state: { kind: "ready" }, asleep: true } },
    { id: "t9", title: "Plan the spring sale page", space: "storefront", computer: "Build server", working: true, at: ago(1), row: { provider: "claude", model: "opus" } },
    { id: "t7", title: "New thread", space: "billing-api", working: false, at: ago(60 * 24 * 5), row: { provider: "codex", asleep: true } },
    { id: "t8", title: "Look into slow refunds", space: "billing-api", computer: "Attic Linux box", working: false, at: ago(60 * 30) },
    { id: "t5", title: "Tidy the onboarding copy", space: "storefront", working: false, at: ago(60 * 26), row: { provider: "claude", repo: "storefront-web", branch: "copy/onboarding", ci: "passed", request: { label: "#41", merged: true }, state: { kind: "merged" }, asleep: true } },
    { id: "t10", title: "Retry failed webhooks", space: "billing-api", working: false, away: "tidied", at: ago(60 * 24 * 6), row: { provider: "claude", repo: "billing-api", branch: "feat/webhook-retry", request: { label: "#44", merged: true }, state: { kind: "merged" }, asleep: true } },
    { id: "t11", title: "Test the webhook retries", space: "billing-api", parent: "t10", working: false, at: ago(60 * 24 * 6), row: { provider: "codex", asleep: true } },
    { id: "t12", title: "Renew the font licence", space: "design-system", working: false, away: "snoozed", until: Date.now() + 26 * 60 * MIN, at: ago(60 * 50), row: { provider: "claude", asleep: true } },
  ];
  const chats = new Map<string, Chat>();
  chats.set("t1", {
    threadId: "t1",
    working: true,
    more: false,
    messages: [
      say("user", "The login test fails about one run in five on CI. Can you find out why and fix it?"),
      say("thinking", "A test that fails some of the time usually waits on something it does not control: a timer, the network or the order things finish in."),
      say("tool", "Plan", { tool: "TodoWrite", resolvedAt: Date.now(), plan: [{ text: "Find why the test is flaky", status: "completed" }, { text: "Replace the fixed waits", status: "inProgress", activeForm: "Replacing the fixed waits" }, { text: "Run it 30 times", status: "pending" }] }),
      say("tool", "Read", { tool: "Read", detail: "tests/login.spec.ts", resolvedAt: Date.now(), result: "142 lines" }),
      say("tool", "Search", { tool: "Grep", detail: "waitForTimeout", resolvedAt: Date.now(), result: "3 matches in 2 files" }),
      say(
        "assistant",
        "Found it. The test waits a fixed **500 ms** for the session cookie, then reads it. On a slow CI machine the cookie lands later.\n\nThe fix:\n\n- wait for the `session` cookie itself, not for time to pass\n- drop the two other fixed waits in the same file\n\n```ts\nawait expect.poll(() => cookies.get(\"session\")).toBeDefined();\n```\n\nI'll run the test 30 times to check it holds.",
      ),
      say("tool", "Edit", { tool: "Edit", detail: "tests/login.spec.ts", resolvedAt: Date.now(), diff: "-  await page.waitForTimeout(500);\n+  await expect.poll(() => cookies.get(\"session\")).toBeDefined();", diffStat: { added: 1, removed: 1 } }),
    ],
    goal: { objective: "Login test green 30 runs in a row", status: "pursuing", elapsedMs: 240000 },
    turnOutputTokens: 1840,
    subAgents: [{ id: "s1", description: "Check the other specs for fixed waits", name: "Explore", model: "haiku", status: "finished", startedAt: Date.now() - 90000, endedAt: Date.now() - 48000, toolCalls: 7, tokens: 12400, prompt: "List every fixed wait in tests/.", answer: "Two more: `cart.spec.ts` and `checkout.spec.ts`." }],
    slashCommands: ["compact", "code-review", "review", "security-review", "context"],
    approvals: [{ requestId: "a1", tool: "Bash", input: { command: "npx playwright test tests/login.spec.ts --repeat-each=30", description: "Run the login test 30 times to check the fix holds" } }],
  });
  chats.set("t2", {
    threadId: "t2",
    working: true,
    more: false,
    messages: [
      say("user", "Give the invoice page a dark mode that follows the rest of the app."),
      say("assistant", "The page has its own colours written straight into the stylesheet, so it ignores the app's theme. Before I change it I need one decision from you."),
    ],
    question: {
      requestId: "q1",
      question: "The invoice PDF is made from the same page. Should the PDF go dark too?",
      multi: false,
      options: [
        { label: "Keep the PDF light", description: "People print these. Only the on-screen page changes." },
        { label: "Match the screen", description: "The PDF looks like whatever the person had open." },
      ],
      allowFreeText: true,
    },
  });
  chats.set("t3", {
    threadId: "t3",
    working: true,
    more: false,
    messages: [
      say("user", "Move us to version 9 of the payments SDK.", { at: Date.now() - 4 * MIN }),
      say("assistant", "Version 9 renames three calls and drops one. I'm working through each place they are used."),
      say("tool", "Read a file", { tool: "Read", detail: "src/pay/charge.ts", resolvedAt: Date.now() }),
      say("tool", "Read a file", { tool: "Read", detail: "src/pay/refund.ts", resolvedAt: Date.now() }),
      say("tool", "Searched the code", { tool: "Grep", detail: "createCharge", resolvedAt: Date.now(), result: "9 matches in 4 files" }),
      say("tool", "Ran a command", { tool: "Bash", detail: "npm ls @pay/sdk", resolvedAt: Date.now(), result: "@pay/sdk@8.4.1" }),
      say("tool", "Started a sub-agent", { id: "spawn1", tool: "Task", detail: "Find every renamed call", resolvedAt: Date.now() }),
      say("tool", "Started a sub-agent", { id: "spawn2", tool: "Task", detail: "Check the webhook handlers" }),
      say("tool", "Edited a file", { tool: "Edit", detail: "src/pay/charge.ts", resolvedAt: Date.now(), diff: "-  sdk.createCharge(amount)\n+  sdk.charges.create({ amount })", diffStat: { added: 1, removed: 1 } }),
      say("assistant", "The charge path is moved over. Here is the checkout after the change, and a page to try the new error states."),
      say("tool", "Showed a file", { id: "shot1", tool: "mcp__commandslate-mcp__show_in_chat", resolvedAt: Date.now(), shown: { title: "Checkout after the change", kind: "image" } }),
      say("tool", "Showed a file", { id: "page1", tool: "mcp__commandslate-mcp__show_in_chat", resolvedAt: Date.now(), shown: { title: "Error states", kind: "page" } }),
      say("tool", "Workflow", { id: "wf1", tool: "Workflow", detail: "migrate-callers" }),
      say("tool", "Ran a command", { tool: "Bash", detail: "npm test -- payments" }),
    ],
    subAgents: [
      { id: "a1", messageId: "spawn1", description: "Find every renamed call", name: "Explore", model: "haiku", status: "finished", startedAt: Date.now() - 200000, endedAt: Date.now() - 120000, toolCalls: 12, tokens: 20300, prompt: "List every call to createCharge, createRefund and listCharges.", answer: "**14 calls** in 6 files. The list is in `notes/calls.md`.", feed: [say("tool", "Searched the code", { tool: "Grep", detail: "createRefund", resolvedAt: Date.now() }), say("tool", "Read a file", { tool: "Read", detail: "src/pay/refund.ts", resolvedAt: Date.now() }), say("assistant", "Found them all.")] },
      { id: "a2", messageId: "spawn2", description: "Check the webhook handlers", name: "Explore", status: "running", startedAt: Date.now() - 60000, toolCalls: 3, lastActivity: "Reading src/hooks/paid.ts", feed: [say("tool", "Read a file", { tool: "Read", detail: "src/hooks/paid.ts" })] },
    ],
    workflowRuns: [
      { id: "w1", messageId: "wf1", name: "migrate-callers", status: "running", startedAt: Date.now() - 95000, phases: ["Rewrite", "Verify"], totalTokens: 48200, agents: [
        { label: "rewrite:cart", phase: "Rewrite", state: "done", tokens: 9100 },
        { label: "rewrite:checkout", phase: "Rewrite", state: "done", tokens: 12400 },
        { label: "rewrite:admin", phase: "Rewrite", state: "running", activity: "Editing src/admin/refunds.ts", tokens: 7700 },
        { label: "verify:cart", phase: "Verify", state: "running", activity: "Running npm test -- cart", tokens: 3000 },
        { label: "verify:checkout", phase: "Verify", state: "queued", tokens: 0 },
        { label: "verify:admin", phase: "Verify", state: "failed", error: "2 tests failed in refunds.spec.ts", tokens: 16000 },
      ] },
    ],
  });
  // Between turns: its agent has answered and waits for what it left running.
  chats.set("t6", {
    threadId: "t6",
    working: false,
    live: true,
    more: false,
    messages: [
      say("user", "Check every page for text that is too faint to read, and fix what you find.", { at: Date.now() - 13 * MIN }),
      say("tool", "Started a sub-agent", { id: "spawn3", tool: "Task", detail: "Check the forms", at: Date.now() - 12 * MIN }),
      say("tool", "Started a sub-agent", { id: "spawn4", tool: "Task", detail: "Check the charts", at: Date.now() - 12 * MIN }),
      say("assistant", "Two agents are going through the forms and the charts, and the page crawl runs beside them. I'll put their findings together when they are done.", { at: Date.now() - 11 * MIN }),
    ],
    turns: [{ endedAt: Date.now() - 11 * MIN, outputTokens: 2100 }],
    watching: { count: 3, agents: 2, label: "Check the forms", since: Date.now() - 12 * MIN },
    subAgents: [
      { id: "f1", messageId: "spawn3", description: "Check the forms", name: "Explore", status: "running", startedAt: Date.now() - 12 * MIN, toolCalls: 31, tokens: 58200, prompt: "Find every form label or hint below a contrast of 4.5 to 1.", lastActivity: "Reading src/forms/hint.tsx", feed: [say("tool", "Searched the code", { tool: "Grep", detail: "color: var(--hint)", resolvedAt: Date.now(), result: "18 matches in 11 files" }), say("tool", "Read a file", { tool: "Read", detail: "src/forms/label.tsx", resolvedAt: Date.now() }), say("assistant", "The hints are at 3.1 to 1 on the raised surface. I'm going through the rest."), say("tool", "Read a file", { tool: "Read", detail: "src/forms/hint.tsx" })] },
      { id: "f2", messageId: "spawn4", description: "Check the charts", name: "Explore", status: "running", startedAt: Date.now() - 10 * MIN, toolCalls: 12, tokens: 20900, prompt: "Find every axis label and legend that is too faint.", lastActivity: "Searching for axisLabel", feed: [say("tool", "Searched the code", { tool: "Grep", detail: "axisLabel" })] },
    ],
    backgroundWork: [{ id: "b1", kind: "command", label: "npm run crawl", status: "running", startedAt: Date.now() - 11 * MIN }],
  });
  chats.set("t4", {
    threadId: "t4",
    working: false,
    more: false,
    messages: [
      say("user", "Draft release notes for 2.4 from the merged pull requests."),
      say("assistant", "## 2.4\n\n### New\n\n1. Invoices can be exported as CSV.\n2. Teams can set a default currency.\n\n### Fixed\n\n- Sign-in no longer loops on an expired link.\n- The orders table keeps its place when you go back.\n\nSay the word and I'll open the pull request."),
    ],
  });
  chats.set("t5", { threadId: "t5", working: false, more: false, messages: [say("user", "Make the first-run screens shorter."), say("assistant", "Done. Three screens became one, and the copy is half the length.\n\n| Screen | Before | After |\n| --- | --- | --- |\n| Welcome | 84 words | 31 words |\n| Sign in | 52 words | 20 words |\n\n```\nnpm run copy:check\n```")] });
  return { threads, chats };
}

/** A link to nothing: sample threads that answer, held in memory. */
export function demoLink(): Link {
  const { threads, chats } = sample();
  let confirmed = false;
  const listeners = new Set<{ thread: string | null; tell: (news: News) => void }>();
  const publish = (thread?: string) => {
    for (const one of listeners) {
      one.tell({ event: "agents", data: AGENTS });
      one.tell({ event: "environments", data: ENVIRONMENTS });
      one.tell({ event: "projects", data: PROJECTS });
      one.tell({ event: "threads", data: threads.map((t) => ({ ...t })) });
      const chat = one.thread && (!thread || thread === one.thread) ? chats.get(one.thread) : undefined;
      if (chat) one.tell({ event: "chat", data: { type: "threadChat", ...chat } });
    }
  };
  /** Clones: one from a link with "private" in it fails the first time. */
  const making: Making[] = [];
  const cloned = new Set<string>();
  const tellMaking = () => listeners.forEach((one) => one.tell({ event: "making", data: making.map((m) => ({ ...m })) }));
  const nowOn = (id: string) => ENVIRONMENTS.find((one) => one.name === row(id).computer)?.id ?? "local";
  /** What the card that is up does with its yes or no. */
  let onConfirm: ((yes: boolean) => void) | null = null;
  const tellConfirm = (data: Extract<News, { event: "confirm" }>["data"]) => listeners.forEach((one) => one.tell({ event: "confirm", data }));
  /** Takes [id] to [on]: a push to say yes to, the way there, then its new id. The first try at the build server fails. */
  let refusedOnce = false;
  const takeAlong = (id: string, on: PhoneEnvironment) => {
    const at = (moving: PhoneThread["moving"]) => (Object.assign(row(id), { moving }), publish(id));
    const chat = chats.get(id)!;
    chats.set(id, { ...chat, working: false, watching: undefined, subAgents: chat.subAgents?.map((one) => (one.status === "running" ? { ...one, status: "aborted" } : one)), workflowRuns: undefined, backgroundWork: undefined, approvals: undefined, question: undefined });
    Object.assign(row(id), { working: false, waiting: undefined, watching: undefined });
    at({ to: on.name, state: "moving" });
    setTimeout(() => {
      onConfirm = (yes) => {
        if (!yes) return at({ to: on.name, state: "failed", why: "You said no to the push. The thread is where it was." });
        setTimeout(() => {
          if (!threads.some((one) => one.id === id)) return;
          if (on.id === "build" && !refusedOnce) {
            refusedOnce = true;
            return at({ to: on.name, state: "failed", why: "The branch is pushed, but Build server could not fetch it: it is not signed in to GitHub." });
          }
          const to = `${id}-${on.id}`;
          threads.splice(threads.indexOf(row(id)), 1, { ...row(id), id: to, moving: undefined, computer: on.id === "local" ? undefined : on.name });
          chats.set(to, { ...chats.get(id)!, threadId: to, messages: [...chats.get(id)!.messages, say("assistant", `This thread is on ${on.name} now.`, { at: Date.now() })] });
          chats.delete(id);
          listeners.forEach((one) => one.tell({ event: "moved", data: { from: id, to } }));
          publish();
        }, 2_500);
      };
      tellConfirm({ id: `mv-${id}`, kind: "push", by: "CommandSlate", title: `Push ${row(id).row?.branch ?? "the branch"} to move this thread`, detail: [`${row(id).row?.repo ?? "repo"}  ${row(id).row?.branch ?? "main"}`, "1 commit, 3 files"] });
    }, 900);
  };
  const row = (id: string) => threads.find((t) => t.id === id)!;
  const settle = (id: string, words: string) => {
    setTimeout(() => {
      const chat = chats.get(id);
      if (!chat) return;
      chats.set(id, { ...chat, working: false, messages: [...chat.messages, say("assistant", words, { at: Date.now() })] });
      Object.assign(row(id), { working: chat.watching !== undefined, at: new Date().toISOString() });
      publish(id);
    }, 1_600);
  };

  return {
    demo: true,
    follow(thread, on) {
      const mine = { thread, tell: on.news };
      listeners.add(mine);
      const start = setTimeout(() => {
        on.state("online");
        on.news({ event: "engine", data: { ready: true } });
        on.news({ event: "agents", data: AGENTS });
        on.news({ event: "environments", data: ENVIRONMENTS });
        on.news({ event: "projects", data: PROJECTS });
        on.news({ event: "making", data: making.map((m) => ({ ...m })) });
        on.news({ event: "threads", data: threads.map((t) => ({ ...t })) });
        // One card to try, the first time the payments thread is opened.
        if (thread === "t3" && !confirmed) {
          confirmed = true;
          on.news({ event: "confirm", data: { id: "c1", kind: "push", by: "Claude Code", title: "Push chore/payments-sdk-9 to origin", detail: ["billing-api  chore/payments-sdk-9", "3 commits, 11 files", "a41c9e2 Move charges to sdk.charges.create", "77d0b1f Move refunds", "e09f3aa Update tests"] } });
        }
        const chat = thread ? chats.get(thread) : undefined;
        if (chat) on.news({ event: "chat", data: { type: "threadChat", ...chat } });
        else if (thread) on.news({ event: "gone", data: { thread } });
      }, 250);
      return () => {
        clearTimeout(start);
        listeners.delete(mine);
      };
    },
    async act(asked: Act) {
      if (asked.verb === "start") {
        const id = `n${++seq}`;
        // As a computer does: a while to make it, then for its agent, which then finds its repo.
        await new Promise((done) => setTimeout(done, 900));
        const project = PROJECTS.find((one) => one.id === asked.project);
        const space = project?.name ?? "";
        const tagged = project?.repos?.filter((one) => asked.repos?.includes(one.id)) ?? [];
        const repo = (tagged[0] ?? project?.repos?.[0])?.name;
        const facts = { repo, ...(tagged.length > 1 ? { moreRepos: tagged.length - 1 } : {}) };
        const on = ENVIRONMENTS.find((one) => one.id === asked.environment);
        threads.unshift({ id, title: asked.text.split("\n", 1)[0]!.slice(0, 80), space, ...(on ? { computer: on.name } : {}), working: true, at: new Date().toISOString(), row: tagged.length > 0 ? facts : {} });
        chats.set(id, { threadId: id, working: false, more: false, messages: [] });
        setTimeout(() => {
          chats.set(id, { threadId: id, working: true, more: false, messages: [say("user", asked.text, { at: Date.now() })] });
          publish(id);
          setTimeout(() => {
            if (repo && threads.some((one) => one.id === id)) Object.assign(row(id), { row: facts });
            publish(id);
            settle(id, "These are sample threads, so nothing ran. On a paired computer an agent would start on this now.");
          }, 2_500);
        }, 1_800);
        publish();
        return { thread: id };
      }
      if (asked.verb === "projectNew") {
        if (PROJECTS.some((one) => one.name === asked.name)) throw new NotDone("refused", `there is a project called ${asked.name} already`);
        const project: PhoneProject = { id: `p${++seq}`, name: asked.name, hue: (seq * 47) % 360, repos: [{ id: `r${seq}`, name: asked.name }], ...(asked.environment ? { environment: asked.environment } : {}) };
        if (asked.clone === undefined) {
          PROJECTS.unshift(project);
          const { thread } = await this.act({ verb: "start", project: project.id, text: asked.text ?? "", ...(asked.environment ? { environment: asked.environment } : {}) });
          return { project: project.id, thread };
        }
        const one: Making = { id: `mk${seq}`, name: asked.name, state: "cloning" };
        const link = asked.clone;
        making.unshift(one);
        tellMaking();
        setTimeout(() => {
          if (link.includes("private") && !cloned.has(link)) Object.assign(one, { state: "failed", why: "The repo was not found, or this computer is not signed in to see it." });
          else {
            PROJECTS.unshift(project);
            Object.assign(one, { state: "done", project: project.id });
          }
          cloned.add(link);
          tellMaking();
          publish();
        }, 4_000);
        return { making: one.id };
      }
      if (asked.verb === "changes")
        return {
          turns: [
            { id: "u2", number: 2, prompt: "Run it 30 times to be sure.", endedAt: 0, live: true, repos: [{ name: "storefront", files: 1, added: 2, removed: 0 }] },
            { id: "u1", number: 1, prompt: "The login test fails about one run in five on CI.", endedAt: Date.now() - 5 * MIN, repos: [{ name: "storefront", files: 2, added: 4, removed: 5 }] },
          ],
        };
      if (asked.verb === "diff")
        return {
          files: [
            { path: "tests/login.spec.ts", change: "modified", added: 3, removed: 4, hunks: "  test(\"signs in\", async ({ page }) => {\n    await page.click(\"#submit\");\n-  await page.waitForTimeout(500);\n-  const cookie = cookies.get(\"session\");\n+  await expect.poll(() => cookies.get(\"session\")).toBeDefined();\n  …\n-  await page.waitForTimeout(200);\n+  await page.waitForURL(\"/home\");" },
            { path: "tests/helpers/wait.ts", oldPath: "tests/wait.ts", change: "renamed", added: 1, removed: 1, hunks: "-export const SLOW = 500;\n+export const SLOW = 0;" },
          ],
        };
      if (asked.verb === "rename") {
        Object.assign(row(asked.thread), { title: asked.title });
        publish();
        return {};
      }
      if (asked.verb === "archive") {
        const [gone] = threads.splice(threads.findIndex((t) => t.id === asked.thread), 1);
        if (gone) demoArchive.unshift({ id: gone.id, title: gone.title, space: gone.space, at: new Date().toISOString() });
        chats.delete(asked.thread);
        publish();
        return {};
      }
      if (asked.verb === "movePlan") {
        const one = row(asked.thread);
        const from = nowOn(one.id);
        const base = { from: ENVIRONMENTS.find((on) => on.id === from)!.name, running: one.working, subs: one.id === "t3" ? 2 : 0 };
        if (!one.row?.repo) return { move: { ...base, repos: [], targets: [], why: "This thread has no repo, so there is nothing another computer could pick up." } };
        return { move: { ...base, repos: [{ name: one.row.repo, uncommitted: one.row.ci === "passed" ? 0 : 3 }], targets: ENVIRONMENTS.filter((on) => on.id !== from).map((on) => ({ id: on.id, name: on.name, ok: on.ready, ...(on.ready ? {} : { why: "It is off or out of reach." }) })) } };
      }
      if (asked.verb === "moveThread") {
        const on = ENVIRONMENTS.find((one) => one.id === asked.environment)!;
        if (asked.when !== "wait") return (takeAlong(asked.thread, on), {});
        Object.assign(row(asked.thread), { moving: { to: on.name, state: "waiting" } });
        publish(asked.thread);
        // Its turn ends in a while; by then the wait may have been called off.
        setTimeout(() => threads.find((one) => one.id === asked.thread)?.moving?.state === "waiting" && takeAlong(asked.thread, on), 8_000);
        return {};
      }
      if (asked.verb === "moveCancel") {
        Object.assign(row(asked.thread), { moving: undefined });
        publish(asked.thread);
        return {};
      }
      if (asked.verb === "prs") return { prs: [{ name: "billing-api", branch: "chore/payments-sdk-9", note: "none", requests: [{ number: 212, title: "Move to payments SDK 9", url: "https://github.com/example/billing-api/pull/212", state: "open", draft: false, mergeRequest: false, author: "kieran", into: "main", review: "reviewRequired", checks: "failed" }] }, { name: "storefront-web", branch: "chore/payments-sdk-9", note: "unpushed", requests: [] }] };
      if (asked.verb === "sides" || asked.verb === "sideAsk") {
        if (asked.verb === "sideAsk") demoSides.push({ id: "s" + (demoSides.length + 1), title: asked.text.slice(0, 40), exchanges: [{ id: "x1", question: asked.text, answer: "From the thread so far: the wait is on the **session cookie**, set in `login.ts`. Nothing else reads it before the redirect.", state: "answered" }] });
        return { sides: [...demoSides] };
      }
      if (asked.verb === "snooze" || asked.verb === "tidy") {
        const one = row(asked.thread);
        delete one.away;
        delete one.until;
        if (asked.verb === "tidy" && asked.tidied) one.away = "tidied";
        if (asked.verb === "snooze" && asked.hours > 0) Object.assign(one, { away: "snoozed", until: Date.now() + asked.hours * 60 * MIN });
        publish();
        return {};
      }
      if (asked.verb === "groups" || asked.verb === "group") {
        if (asked.verb === "group") for (const one of demoGroups) one.on = one.id === asked.group;
        return { groups: demoGroups.map((one) => ({ ...one })) };
      }
      if (asked.verb === "insights") return { insights: { total: { turns: 184, tokens: 2_340_000, cost: 41.2 }, models: [{ model: "claude-opus-5-6", turns: 120, tokens: 1_800_000, cost: 36.1 }, { model: "gpt-5.5-codex", turns: 64, tokens: 540_000, cost: 5.1 }], days: [3, 5, 2, 8, 6, 9, 4, 7, 10, 6, 3, 8, 12, 9].map((n, i) => ({ day: `2026-12-${String(14 + i).padStart(2, "0")}`, turns: n, tokens: n * 18_000, cost: n * 0.3 })), threads: [{ title: "Rate limit the public API", space: "billing-api", turns: 42, tokens: 610_000, cost: 12.4 }, { title: "Fix the flaky login test", space: "storefront", turns: 31, tokens: 420_000, cost: 8.9 }] } };
      if (asked.verb === "stash" || asked.verb === "stashKeep" || asked.verb === "stashDrop") {
        if (asked.verb === "stashKeep") demoStash.unshift({ id: "s" + Date.now(), text: asked.text, at: Date.now() });
        if (asked.verb === "stashDrop") demoStash.splice(demoStash.findIndex((one) => one.id === asked.stash), 1);
        return { stash: [...demoStash] };
      }
      if (asked.verb === "mateShown") return {};
      if (asked.verb === "accounts" || asked.verb === "account" || asked.verb === "mateAccounts" || asked.verb === "mateAccount") {
        if (asked.verb === "account" || asked.verb === "mateAccount") demoAccount.on = asked.slot;
        return { accounts: [{ agent: "claude", name: "Claude Code", on: demoAccount.on, slots: [{ id: "a1", name: "", plan: "max", signedIn: true, system: true }, { id: "a2", name: "Work", plan: "team", signedIn: true, system: false }, { id: "a3", name: "", signedIn: false, system: false }] }] };
      }
      if (asked.verb === "mateTune") return {};
      if (asked.verb === "mateClear") return (demoMate.splice(0), { mate: { working: false, messages: [] } });
      if (asked.verb === "mateForm") return { form: { roles: ["scoper", "reviewer", "researcher", "teacher", "builder"] } };
      if (asked.verb === "mateSave" || asked.verb === "mateRemove") return { team: [] };
      if (asked.verb === "team") return { team: [{ id: "m-1", project: "p2", name: "Ada", role: "reviewer", hue: 0, face: { body: "squircle", tone: "dark", eyes: "oval", top: "antenna", cheeks: "blush" }, model: "claude-opus-5-6", agent: "claude", space: "billing-api", state: "newReply", caption: "Reviewed the limiter" }, { id: "m-2", project: "p1", name: "Rui", role: "researcher", hue: 2, face: { body: "ghost", tone: "vivid", eyes: "dot", top: "none", cheeks: "freckles" }, agent: "codex", space: "storefront", state: "idle" }, { id: "m-3", project: "p1", name: "Kit", role: "builder", hue: 6, face: { body: "sphere", tone: "light", eyes: "arc", top: "sprout", cheeks: "none" }, agent: "claude", space: "storefront", state: "asleep" }] };
      if (asked.verb === "mateMemory" || asked.verb === "mateMemorySave") {
        if (asked.verb === "mateMemorySave" && asked.text !== undefined) demoMemory.text = asked.text;
        return { memory: { text: demoMemory.text, canUndo: false } };
      }
      if (asked.verb === "mateAccess") return { mate: { working: false, messages: [], access: asked.access } };
      if (asked.verb === "mateHome" || asked.verb === "mateAuto" || asked.verb === "mateRefused" || asked.verb === "mateAutoSave" || asked.verb === "mateAutoRemove") {
        if (asked.verb === "mateAuto" && asked.paused !== undefined) demoMemory.paused = asked.paused;
        return { home: { automations: [{ id: "a1", name: "Morning review", prompt: "Review yesterday's merged pull requests.", when: { every: "weekdays", at: "09:00" }, paused: demoMemory.paused, nextMs: Date.now() + 5_400_000 }, { id: "a2", name: "Watch failing checks", prompt: "Look at the failure and say what broke.", when: { on: "check.failed" }, paused: false }], runs: [{ id: "r1", name: "Morning review", trigger: "schedule", startedMs: Date.now() - 86_400_000, endedMs: Date.now() - 86_000_000, status: "done", result: "Three merged. One needs a follow-up test." }], refused: [], threads: [{ thread: "t-rate", title: "Rate limit the public API", status: "other" }] } };
      }
      if (asked.verb === "mateApprove" || asked.verb === "mateProposal") {
        demoProposal.open = false;
        return { mate: { working: false, messages: [...demoMate] } };
      }
      if (asked.verb === "mate" || asked.verb === "mateSay" || asked.verb === "mateStop") {
        if (asked.verb === "mateSay") demoMate.push({ id: `u${demoMate.length}`, kind: "user", text: asked.text } as ChatMessage, { id: `a${demoMate.length}`, kind: "assistant", text: "On it. I will read the diff and come back with what I find." } as ChatMessage);
        return { mate: { working: false, messages: asked.mate === "m-3" ? [] : [...demoMate], ...(demoProposal.open && asked.mate === "m-1" ? { proposal: { id: "p1", title: "Key the limiter by route", brief: "The rate limiter keys on the caller alone, so one busy route starves the rest.\n\nKey it by caller and route, and add the missing burst test.", repo: "billing-api", branch: "fix/limiter-route-key", busy: false } } : {}) } };
      }
      if (asked.verb === "archived" || asked.verb === "restore") {
        if (asked.verb === "restore") {
          const [back] = demoArchive.splice(demoArchive.findIndex((one) => one.id === asked.thread), 1);
          if (back) threads.push({ id: back.id, title: back.title, space: back.space, working: false, at: back.at });
          publish();
        }
        return { archived: [...demoArchive] };
      }
      if (asked.verb === "pin") return {};
      if (asked.verb === "search") return { hits: [{ thread: "t-rate", title: "Rate limit the public API", space: "billing-api", mine: false, at: Date.now(), text: `The limiter keys on the caller's token, so ${asked.text} is counted per key.`, start: 43, end: 43 + asked.text.length }] };
      if (asked.verb === "usage") return { usage: [{ agent: "claude", name: "Claude Code", known: true, windows: [{ label: "5-hour limit", percent: 38, reset: "resets 4:10 pm" }, { label: "Weekly", percent: 72, reset: "resets Mon" }] }, { agent: "codex", name: "Codex", known: true, percent: 12, window: "Weekly", windows: [] }] };
      if (asked.verb === "prefs" || asked.verb === "prefSet") {
        if (asked.verb === "prefSet" && asked.thread) Object.assign(demoPrefs, { [asked.pref]: asked.value ?? (asked.pref === "agent" ? null : demoPrefs[asked.pref as keyof typeof demoPrefs]) });
        return asked.thread ? { prefs: { space: { ...demoPrefs } } } : { prefs: {} };
      }
      if (asked.verb === "termOpen") {
        demoTerms.push({ id: "term" + Date.now(), title: "Terminal " + (demoTerms.filter((one) => !one.run).length + 1), running: true, run: false });
        return { opened: demoTerms.at(-1)!.id, terms: [...demoTerms] };
      }
      if (asked.verb === "termEnd") {
        demoTerms.splice(demoTerms.findIndex((one) => one.id === asked.term), 1);
        return { terms: [...demoTerms] };
      }
      if (asked.verb === "terms") return { terms: [...demoTerms] };
      if (asked.verb === "term" || asked.verb === "termType") {
        if (asked.verb === "termType") demoTerm.push((asked.text ?? "") + (asked.key && asked.key !== "enter" ? `^${asked.key}` : ""), asked.text === "ls" ? "README.md  package.json  src" : "", "$ ");
        return { term: { text: demoTerm.join("\n").replace(/\$ \n/g, "$ "), running: true } };
      }
      if (asked.verb === "checks") return { checks: [{ name: "billing-api", branch: "chore/payments-sdk-9", note: "none", state: "failed", checks: [{ name: "lint", state: "passed" }, { name: "unit tests", state: "failed" }, { name: "e2e", state: "running" }, { name: "preview deploy", state: "skipped", optional: true }] }, { name: "storefront-web", branch: "chore/payments-sdk-9", note: "unpushed", checks: [] }] };
      if (asked.verb === "files") return { folder: { cut: false, entries: asked.path ? [{ name: "charges.ts", dir: false, size: 2140 }, { name: "refunds.ts", dir: false, size: 980 }] : [{ name: "src", dir: true }, { name: "README.md", dir: false, size: 512 }, { name: "logo.png", dir: false, size: 48213 }] } };
      if (asked.verb === "file") return { file: asked.path.endsWith(".png") ? { kind: "refused", why: "binary" } : { kind: "text", version: "v1", text: "import { sdk } from \"./sdk\";\n\nexport async function charge(amount: number) {\n  return sdk.charges.create({ amount });\n}\n" } };
      if (asked.verb === "fileSave") return { saved: { ok: true, version: "v" + Date.now() } };
      if (asked.verb === "git") {
        const clean = { branch: "chore/payments-sdk-9", base: "main", upstream: false, ahead: 0, behind: 0, changed: 0, added: 0, removed: 0, conflicts: 0 };
        const git = demoRepos.filter((one) => one.on).map(({ id, name }) => ({ ...clean, id, name, ...(id === "r1" ? { upstream: true, ahead: 3, behind: 1, behindBase: demoBehind, changed: 4, added: 230, removed: 187 } : {}) }));
        return { git: asked.thread === "t4" ? [] : git };
      }
      if (asked.verb === "mergeBase") {
        const count = demoBehind;
        demoBehind = 0;
        return { gitDone: { ok: true, message: `Merged ${count} commits from main into chore/payments-sdk-9 in billing-api.` } };
      }
      if (asked.verb === "repos") return { repos: demoRepos };
      if (asked.verb === "repoSet") return { repos: (demoRepos = demoRepos.map((one) => (one.id === asked.repo ? { ...one, on: asked.on } : one))) };
      if (asked.verb === "gitDo") return { gitDone: { ok: asked.op !== "pull", message: asked.op === "pull" ? "fatal: Not possible to fast-forward, aborting." : asked.op === "commit" ? "[chore/payments-sdk-9 4f1c2aa] " + asked.message : "Everything up-to-date" } };
      if (asked.verb === "runs") return { runs: asked.thread === "t3" ? [{ id: "run1", title: "billing-api:dev", at: "localhost:5173", byAgent: true }] : [] };
      if (asked.verb === "preview") return { preview: "https://example.com/" };
      if (asked.verb === "confirm") {
        tellConfirm(null);
        onConfirm?.(asked.approve);
        onConfirm = null;
        return {};
      }
      if (asked.verb === "shown")
        return asked.message === "page1"
          ? { shown: { title: "Error states", kind: "page", mime: "text/html", data: btoa('<body style="font:16px system-ui;padding:24px"><h2>Card declined</h2><p id="n">Tapped 0 times</p><button style="font:inherit;padding:12px 18px" onclick="n.textContent=\'Tapped \'+(++window.k||(window.k=1))+\' times\'">Try again</button></body>') } }
          : { shown: { title: "Checkout after the change", kind: "image", mime: "image/svg+xml", data: btoa('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#eef1f6"/><rect x="40" y="40" width="560" height="60" rx="10" fill="#fff"/><rect x="40" y="120" width="360" height="240" rx="10" fill="#fff"/><rect x="420" y="120" width="180" height="240" rx="10" fill="#5b8def"/></svg>') } };
      if (asked.verb === "photo") return { photo: "0".repeat(32) };
      const chat = chats.get(asked.thread);
      if (!chat) return {};
      if (asked.verb === "unqueue" || asked.verb === "sendNow") return {};
      if (asked.verb === "tuning") return { tuning: tuned };
      if (asked.verb === "tune") return { tuning: (tuned = { ...tuned, ...(asked.model ? { model: asked.model } : {}), ...(asked.effort ? { effort: asked.effort } : {}), ...(asked.boost === undefined ? {} : { boost: asked.boost }) }) };
      const at = new Date().toISOString();
      if (asked.verb === "reply") {
        chats.set(asked.thread, { ...chat, working: true, messages: [...chat.messages, say("user", asked.text, { at: Date.now() })] });
        Object.assign(row(asked.thread), { working: true, at });
        settle(asked.thread, "These are sample threads, so nothing ran. On a paired computer your agent would pick this up from here.");
      } else if (asked.verb === "stopTurn") {
        chats.set(asked.thread, { ...chat, working: false, messages: [...chat.messages, say("error", "", { cancelled: true })] });
        Object.assign(row(asked.thread), { working: false, waiting: undefined, at });
      } else if (asked.verb === "approve") {
        chats.set(asked.thread, { ...chat, approvals: undefined, messages: [...chat.messages, say("tool", "Run", { tool: "Bash", detail: asked.allow ? "30 passed" : "Denied", resolvedAt: Date.now(), resultIsError: !asked.allow })] });
        Object.assign(row(asked.thread), { waiting: undefined, at });
        settle(asked.thread, asked.allow ? "All 30 runs passed. The fix holds, and I've pushed it to the branch." : "Understood, I won't run it. Tell me how you'd like the fix checked.");
      } else if (asked.verb === "answer") {
        chats.set(asked.thread, { ...chat, question: undefined });
        Object.assign(row(asked.thread), { waiting: undefined, at });
        settle(asked.thread, "dismissed" in asked ? "I'll keep the PDF light: it is the safer of the two for printing." : "Thanks, I'll do it that way.");
      }
      publish(asked.thread);
      return {};
    },
  };
}
