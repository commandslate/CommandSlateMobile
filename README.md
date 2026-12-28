# CommandSlate Mobile

CommandSlate on your phone: your threads, what each agent is doing, and the
things that wait on you. Read a chat, reply, stop a turn, answer a question,
allow or deny a tool use. Start a thread or a whole project, pick the computer
it runs on, and move a thread to another one later.

A React Native app (Expo). It talks straight to CommandSlate on your own
computer, over your own Tailscale network or your own local network. No relay,
no account, no analytics.

## How it connects

The desktop app already serves phones: Settings > Phone
(`client/src/main/phone/` in the CommandSlate repo, and its `docs/phone.md`).
This app is a second client of that same server, beside the page it serves to a
phone's browser. Nothing on the desktop changes for it.

1. The phone scans the QR code the desktop shows. It holds
   `https://<computer>.<tailnet>.ts.net/#pair=<code>`.
2. The phone shows six digits. The operator checks they match and says yes on
   the computer.
3. The computer hands the phone a key as a cookie. The system's cookie store
   keeps it; this app's code never reads it. The app remembers only the
   computer's address, in the keychain.
4. One stream (`/api/live`) carries the thread list, the open chat, and the
   projects, agents and computers there are. What the phone asks for goes the
   other way (`/api/act`), one verb at a time; `Act` in `src/wire.ts` lists
   them.

The server checks an `Origin` that names the computer, as a browser would send.
The app sends that header itself (`src/client.ts`).

### On the local network, with no Tailscale

The desktop's second switch, **On your local network**, listens on the
computer's private address with a certificate the computer signed itself. No
authority vouches for an address like `192.168.1.20`, so the pairing link
carries the certificate's SHA-256, the pin:

    https://192.168.1.20:<port>/#pair=<code>&pin=<sha256>

`modules/pinned-http` (Swift and Kotlin) talks only to a server that shows
exactly that certificate, and asks no authority. Someone else on the network
can neither read what is said nor stand in the middle. Here the phone's key is
kept beside the pin in the keychain, since no cookie store would send it to a
server the system does not trust.

A link is refused unless it is one of two shapes: an https name with a code,
or a private address with a port, a code and a pin (`readPairLink`).

If the computer's address changes, pair again.

### What it cannot do yet

The limits are the desktop server's, so lifting one is a change there first:

- **No "always allow".** A phone says yes or no to one tool use at a time.
- **No folder of yours as a project.** A new project starts fresh or from a
  repo to clone; picking a folder is the computer's.
- **Photos** go only to a computer that says it takes them. For one that does
  not, the box says so and keeps them.

An older desktop leaves out what it does not know, and the app then hides it:
no computers named, no computer to pick and no moving; no `making` event, no
new projects; no base told, no merge under the message box.

## Threads on other computers

With more than one computer paired to the desktop, the new thread box has a
pill for the one it runs on. It starts at the project's own default, and an
offline one is listed but cannot be picked. Rows and the chat's header name the
computer of a thread that is not on your own.

"Move to another computer" is in a thread's menu, on a long press of its row,
and behind the computer's name in the chat's header. The thread gets a new id
where it lands; the open chat and the words not yet sent go along (`moved` in
`src/session.tsx`, `carry` in `src/kept.ts`).

## Run it

```
npm install
npm run web        # in a browser, for the look and the samples
npm run android    # needs Android Studio or a device
npm run ios        # needs a Mac
```

"Look around with sample threads" on the first screen runs the whole app on
made-up threads held in memory (`src/demo.ts`). It reaches nothing.

The camera, the keychain and certificate pinning are native, so a real pairing
needs a development build on a phone (`npx expo run:android`, or
`npx expo run:ios` on a Mac), not the browser and not Expo Go.

## Map

- `App.tsx`: the stages (connect, pairing, paired, samples) and the paired
  screens on a native stack.
- `src/theme.ts`: the desktop's colours, spacing, corners and type, by hand
  from its `--cs-*` tokens. Carbon in the dark, Light in the light.
- `src/words.ts`: every word shown. New text goes here, a whole sentence per
  variant.
- `src/wire.ts`: what the computer says, as much as this app draws.
- `src/client.ts`: the pairing link, the POSTs and the event stream.
- `src/chatSync.ts`: folding the chat's updates into the chat held.
- `src/session.tsx`: what the paired screens share.
- `src/going.ts`: what runs in a thread, in a turn and between turns.
- `src/runs.ts`: the computer, agent and model a new thread is given.
- `src/kept.ts`: words not yet sent and the last chats seen, by thread.
- `src/alerts.ts`: notices while the app is off screen (Android).
- `src/link.ts`, `src/demo.ts`: the computer, or the samples, behind one shape.
- `src/saved.ts`: the paired computer: its address and, on the local network,
  its pin and this phone's key.
- `modules/pinned-http/`: the native half of the local network's connection.
- `src/screens/`: Connect, Pairing, Threads, Chat, Changes, New thread, New
  project, Settings.
- `src/ui/`: the parts of those screens. `Sheet` is the one every menu and card
  comes up in, `GrowingInput` the box every message is written in,
  `LiveStrip` the line over it that says what works, and `RepoBar` the
  thread's repos under it. `Glass` is Apple's Liquid Glass (iOS 26 and later)
  for what floats: the tab bar, and the title bars a screen scrolls away
  under. Elsewhere it is a plain see-through bubble.
- `src/begun.ts`: threads this phone just started, until their first message.

## Rules that matter

- An agent's text is untrusted. Markdown draws a small known set; anything
  else is plain text. No HTML, no picture is fetched, a link opens only when it
  is http(s).
- An approval shows everything that would run, folded and never cut, with
  hidden characters written out as codes. Its buttons wait a moment before
  they work, so a stray tap does not answer.
- The pairing link comes off a camera or a clipboard: only an `https` link
  with a `pair=` code is ever opened.

## Not checked yet

Picking a computer, moving a thread, new projects, the strip that says what
works and the growing message box are type-checked and clicked through in a
browser on the samples. They have not been run on a phone or against a real
computer.
