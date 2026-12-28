# CommandSlate Mobile

CommandSlate on your phone: your threads, what each agent is doing, and the
things that wait on you. Read a chat, reply, stop a turn, answer a question,
allow or deny a tool use.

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
4. One stream (`/api/live`) carries the thread list and the open chat. Five
   asks go the other way (`/api/act`): `earlier`, `reply`, `stopTurn`, `answer`,
   `approve`.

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

- **No new threads.** A phone can reply in a thread, not start one.
- **No "always allow"**, attachments, slash commands, terminals, files or git.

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

- `App.tsx`: the stages (connect, pairing, paired, samples) and the two paired
  screens on a native stack.
- `src/theme.ts`: the desktop's colours, spacing, corners and type, by hand
  from its `--cs-*` tokens. Carbon in the dark, Light in the light.
- `src/words.ts`: every word shown. New text goes here, a whole sentence per
  variant.
- `src/wire.ts`: what the computer says, as much as this app draws.
- `src/client.ts`: the pairing link, the POSTs and the event stream.
- `src/chatSync.ts`: folding the chat's updates into the chat held.
- `src/session.tsx`: what the paired screens share.
- `src/link.ts`, `src/demo.ts`: the computer, or the samples, behind one shape.
- `src/saved.ts`: the paired computer: its address and, on the local network,
  its pin and this phone's key.
- `modules/pinned-http/`: the native half of the local network's connection.
- `src/begun.ts`: threads this phone just started, until their first message.
- `src/screens/`: Connect, Pairing, Threads, Chat.
- `src/ui/`: Markdown, Message, the approval and question cards, small parts.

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

Type-checked, and clicked through in a browser on the samples. Not yet run on
a real phone, and not yet paired with a real computer.
