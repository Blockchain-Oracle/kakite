<p align="center">
  <a href="https://kakite.84.46.247.92.sslip.io"><img src=".github/assets/banner.png" width="900" alt="Kakite. Sign it once. Your computer writes it, or does it. A woman signing, and the English it became: I can’t come tomorrow. Can we meet on Thursday?"></a>
</p>

<h1 align="center">Kakite</h1>
<p align="center">
  Sign it once, roughly. Your computer writes it in good English, or does it.
</p>
<p align="center">
  <b><a href="https://kakite.84.46.247.92.sslip.io/try">Open the app</a> · <a href="https://kakite.84.46.247.92.sslip.io/demo">See it in a minute</a> · <a href="https://kakite.84.46.247.92.sslip.io/docs">Docs</a> · <a href="https://kakite.84.46.247.92.sslip.io/pitch">Why we made it</a></b>
</p>

For Deaf people who would rather sign than write English. You sign in American Sign Language to your own camera. Sign-Speak’s IRIS 5 reads it, twice. A few seconds later the sentence is where you were typing, or the reminder is ready to add. The same app signs letters to you, puts English under your signed videos, and captions a call you can answer with your hands. It works on the web, on a phone, and in every app on a Mac.

**Built for The IRIS 5 Hackathon: Build with Sign-Speak.** [How it meets the rules](#how-kakite-meets-the-hackathon). *Kakite* (書き手) is Japanese for “writer”.

## At a glance

| | |
|---|---|
| **What it is** | An interpreter for your own computer: it gets what you signed and what you’re answering, and writes, answers or does |
| **Who it’s for** | Deaf people whose first language is ASL and whose second is English |
| **Sign-Speak API** | Live reading, reading recordings, signing as films and live, speech to text, text to speech, translation, hints, feedback, usage. [All of it, with the code](#built-on-sign-speak) |
| **Why you can trust it** | Two of Sign-Speak’s readers look at every sentence. If a “not”, a day, a number or a name differs, you see both and pick. [compare.ts](packages/core/src/signing/compare.ts) |
| **Your own apps** | Connect Gmail, Google Calendar, Slack, Notion or any of about 2,100 others. It finds the action itself: no app is written in by hand. [catalogue.ts](apps/web/server/connected/catalogue.ts). Not tried in a real account yet: [limits](#honest-limits) |
| **Who presses** | You. No message goes out and no task is done without it. The card you see is sealed, and only that card can be pressed. [press.ts](apps/web/server/connected/press.ts) |
| **Where your things are** | On your own device: what you signed, your videos and what it remembers. No accounts. [What goes where](apps/web/content/docs/privacy.mdx) |
| **Languages** | Reads ASL. Screens in English, Spanish, French and Portuguese |
| **Size** | About 53,000 lines of TypeScript, Swift and CSS, tests included. First commit December 24, 2026 |
| **Try it** | [A one-minute tour, then eight things to press](https://kakite.84.46.247.92.sslip.io/demo). You don’t need to know how to sign, and you don’t need a camera |

**Reviewing with an AI assistant?** Give it this README and [`llms-full.txt`](https://kakite.84.46.247.92.sslip.io/llms-full.txt), the whole documentation as one text file ([`llms.txt`](https://kakite.84.46.247.92.sslip.io/llms.txt) is the index). Every claim below links to the code that does it. [Everything Kakite does](#everything-kakite-does) and [Under the hood](#under-the-hood) are the full reference, and the [code map](#code-map) says where each piece is.

## The problem

Every email, form and chat asks for written English. For many people who sign, [English is a second language](https://www.w3.org/WAI/WCAG22/Understanding/sign-language-prerecorded.html), learned from paper and never heard.

So some borrow someone else’s. A daughter who has [spelled for her parent since she was ten](https://www.alldeaf.com/community/threads/damn-i-cant-spell-shit.3360/). A paid proofreader, whose answer [can take two days](http://www.sally-reynolds.com/feedback). Or a chatbot, which wants written English too: in [a study with 80 Deaf and hard of hearing people](https://arxiv.org/pdf/2410.21358), 44% of those who used AI found prompts hard to write.

Hearing people got a way round the keyboard years ago. They talk. When 23 Deaf people tried [signing to an assistant](https://arxiv.org/pdf/2404.14605) instead of typing or tapping, 22 preferred it.

## The idea

Press a key, sign, press again. What comes back isn’t your signs in a row. It’s what you meant, to the person you’re answering.

<p align="center"><img src="apps/web/public/docs/mac-borrowed.webp" width="760" alt="Kakite hanging from the top of a Mac. Above: Sam wants to meet tomorrow at 3. Dana is coming too. Below: Yes, I can come tomorrow at 3, with tomorrow and 3 marked. A dark button says Put it in Mail."></p>

1. Sam writes: *“Can we meet tomorrow at 3? Dana is coming too.”*
2. You press **⌥ Space** in Mail. Sam’s message stands there, with three answers you could use.
3. You sign **“yes, I can come”**.
4. It writes **“Yes, I can come tomorrow at 3.”** The day and the time came from Sam’s message, so both are marked, and it says you didn’t sign them.
5. The second reader agrees: *Read twice, same answer.* You press **⌥ Space** again and it’s in Mail. Sending it is up to you.

Sign “remind me about this” instead, and the same message becomes a reminder for tomorrow at 3.

## See it work

[**/demo**](https://kakite.84.46.247.92.sslip.io/demo) starts with a tour that plays by itself for about a minute, made of the product’s own screens with prepared words. Under it are eight things to try in the real product: a sentence, a letter, a call, a task, a message, a video, the Mac app, and your own signing. Sign-Speak’s avatar signs for you wherever you’d need to know ASL, through the same live line as a camera.

## How it works

<p align="center"><a href="apps/web/content/docs/sentence.mdx"><img src=".github/assets/sentence-wide.png" width="900" alt="One sentence, start to finish. You sign. Sign-Speak reads it live, 1.7 seconds after you stop. OpenAI puts it into good English and our code checks that no day, number or not changed. Meanwhile the recording is read again by Sign-Speak’s careful reader. Our own code compares the two. The same facts: read twice, same answer. Different facts: you see both, and pick. Then you press."></a></p>

<p align="center"><a href="apps/web/content/docs/architecture.mdx"><img src=".github/assets/system-wide.png" width="900" alt="What goes where. On your device: finding your hands, what you signed, your videos, what it remembers, comparing the readings. Your picture goes live to Sign-Speak. A recording goes through our server, which holds it for 5 minutes and keeps the keys. Our server sends words to OpenAI. When you press, it changes something in an app you connected."></a></p>

The drawings are HTML: [sentence](.github/diagrams/sentence.html), [system](.github/diagrams/system.html).

## Built on Sign-Speak

| Part of the API | What it does here | Code |
|---|---|---|
| Live reading, `iris.5.glance` with `iris.5.glimpse` drafts | Reads every sentence as it’s signed | [live-call.ts](packages/core/src/signing/live-call.ts) |
| Recordings, `iris.5.gaze` | Reads each sentence a second time, and videos | [sign-speak.ts](apps/web/server/sign-speak.ts) |
| Recordings, `iris.5.glance` | Takes over when the live line is slow, full or gone. Checks short videos | [turn.ts](packages/core/src/signing/turn.ts) |
| Signing as films, `slg.3.md` | Signs a letter to you, a sentence at a time | [films.ts](apps/web/server/films.ts) |
| Signing, live | Signs a call to you while people speak | [line.ts](packages/core/src/calls/line.ts) |
| Speech to text, `asr.1` | Captions for calls and anything that plays | [line.ts](packages/core/src/calls/line.ts) |
| Text to speech | Says your signed answer aloud | [sign-speak.ts](apps/web/server/sign-speak.ts) |
| Text translation | Your sentence in another written language | [sign-speak.ts](apps/web/server/sign-speak.ts) |
| `hint` | Names you’ve taught it, with the second reading and with calls | [words.ts](packages/core/src/mine/words.ts) |
| Feedback | *This was read wrong*, under *Edit*, only when you press it | [sign-speak.ts](apps/web/server/sign-speak.ts) |
| Usage | Keeps the judges’ share of the credit out of reach of everyone else | [account.ts](apps/web/server/account.ts) |

What the API taught us is written down for the next team: [what we learned](apps/web/content/docs/sign-speak.mdx#what-we-learned-about-the-api).

## Everything Kakite does

<details>
<summary><b>Sign</b>: a sentence, a message, a task, an answer</summary>

On the web and phone at `/try`, on a Mac with a key. Screens in [packages/ui/src/signing](packages/ui/src/signing).

| You sign | What comes back | Code |
|---|---|---|
| Something to say | Good English, as signed, tidied or polished. In a rewrite you sign the change you want: “shorter”, “friendlier” | [writer.ts](apps/web/server/writer.ts), [rewriter.ts](apps/web/server/rewriter.ts) |
| A reply to what’s in front of you | The reply, with borrowed days and names marked | [agent.ts](apps/web/server/agent/agent.ts) |
| A question about it | A short answer from what it says | [finish.ts](apps/web/server/agent/finish.ts) |
| “Remind me to call the bank on Friday at 3” | A card that says exactly what will happen, then a reminder or a calendar event | [things.ts](apps/web/server/things.ts), [calendar.ts](packages/core/src/doing/calendar.ts) |
| “Move my 3 o’clock with Dana to 4, and tell Dana” | It looks in the apps you connected, then lays out one card with what will change and what it is now | [tools.ts](apps/web/server/agent/tools.ts), [act-card.tsx](packages/ui/src/doing/act-card.tsx) |
| Something for an app you haven’t connected | “This needs Slack.” Connect it, and the same sentence goes on | [ask-first.tsx](packages/ui/src/signing/ask-first.tsx) |
| A website, a form to fill in | Each ready to press, never sent for you | [contract.ts](packages/core/src/mind/contract.ts) |
| “When is the next eclipse?” | An answer from the web, with its sources | [finder.ts](apps/web/server/finder.ts) |
| “What did Sam say about the room?” | An answer from what you kept, with where it’s from | [find.ts](packages/core/src/memory/find.ts) |
| Something that could mean two opposite things | A question back: “Which day is no good?” | [rules.ts](apps/web/server/agent/rules.ts) |

Also: your sentence in another written language, or signed back to you. Short cuts such as “my address”, names it should expect, and your own ways to write, each with its own key on a Mac ([mine](packages/core/src/mine)).

</details>

<details>
<summary><b>My apps</b>: connect any app, and sign what you want done in it</summary>

Find an app at `/apps`, by its real logo and name, and sign in at the app itself. We never see the password. [Composio](https://composio.dev) holds the permission and makes the calls. From then on a sentence can look things up there and lay out a change. *Disconnect* takes the permission back.

| Part | What it does | Code |
|---|---|---|
| The list | Apps and logos come from Composio while it runs. None is in our code | [catalogue.ts](apps/web/server/connected/catalogue.ts) |
| What an action may do | Looking runs at once, changing waits for a press, deleting and paying aren’t offered | [labels.ts](apps/web/server/connected/labels.ts) |
| The card | Every value, the old one beside it, and which parts you didn’t sign | [act.ts](packages/core/src/connected/act.ts), [origins.ts](apps/web/server/connected/origins.ts) |
| The press | Once, exactly as it stood on the card. If the app didn’t answer, it says it may have happened | [press.ts](apps/web/server/connected/press.ts), [pressed.ts](apps/web/server/connected/pressed.ts) |

[docs](apps/web/content/docs/apps.mdx)

</details>

<details>
<summary><b>Read to me</b>: English, signed to you</summary>

Paste an email, take a photo of a letter or open a PDF at `/read`. A long letter starts with its short version: what it’s about, and what they ask of you. Sign-Speak’s avatar signs it one sentence at a time. The sentence she’s on is lit, days, times and “not” are bold, and hard words can be pressed for their meaning in that sentence. Then sign a question about it, or your reply.

[reader.ts](packages/core/src/reading/reader.ts) · [letter.ts](apps/web/server/letter.ts) · [hard.ts](packages/core/src/reading/hard.ts) · [docs](apps/web/content/docs/read.mdx)

</details>

<details>
<summary><b>Videos</b>: English under a video you signed</summary>

Choose or film a video at `/videos`, up to an hour long. Your device finds where your hands rest and cuts there. Each part is read, short videos are checked by a second reader, and every line can be compared with your hands and changed. It goes on after a closed lid or a lost connection. Save the video with the words in it, or SRT, VTT or text.

[parts.ts](packages/core/src/videos/parts.ts) · [desk.ts](packages/core/src/videos/desk.ts) · [save.ts](packages/core/src/videos/save.ts) · [docs](apps/web/content/docs/videos.mdx)

</details>

<details>
<summary><b>Calls</b>: follow one, and answer it</summary>

Captions for any call at `/calls`, from a tab’s sound, the computer’s sound or the microphone. No bot joins. Sign your answer, then copy it for the chat or have it said aloud. *Ask them to wait* tells them you’re about to answer. If the line drops, the gap is marked. Afterwards: notes, with what they asked of you, each with *Remind me*. The same captions work for a film, a lesson or a video.

[desk.ts](packages/core/src/calls/desk.ts) · [sound.ts](packages/core/src/calls/sound.ts) · [notes.ts](apps/web/server/notes.ts) · [docs](apps/web/content/docs/calls.mdx)

</details>

<details>
<summary><b>What it remembers</b>: short lines, on your own device</summary>

Who someone is, what was promised, what happens when, and how you write to whom. Each line shows where it came from. Fix or forget any of them, or all, or switch it off.

[find.ts](packages/core/src/memory/find.ts) · [keeper.ts](apps/web/server/keeper.ts) · [docs](apps/web/content/docs/memory.mdx)

</details>

<details>
<summary><b>On a Mac</b>: in every app, one key away</summary>

A panel that hangs from the camera, and one window for videos, calls, settings and what you signed. macOS 14.2 or later.

| What | How | Code |
|---|---|---|
| Two keys | **⌥ Space** signs and puts it in. **⌥ ⇧ Space** does it, or signs selected text to you. Both can be changed | [keys.ts](apps/desktop/src/main/keys.ts) |
| Words into any app | Pasted, checked that they landed, and your clipboard given back. Never into a password box | [Insert.swift](apps/desktop/native/Sources/Insert.swift), [Clipboard.swift](apps/desktop/native/Sources/Clipboard.swift) |
| Seeing what you’re answering | Off until you say yes. Reads outwards from your cursor | [Front.swift](apps/desktop/native/Sources/Front.swift) |
| Forms | Fills the boxes it can, shows you all of them first, never presses the form’s own button | [Form.swift](apps/desktop/native/Sources/Form.swift) |
| Reminders, Calendar, Mail, Shortcuts | Each one off until you switch it on | [Calendar.swift](apps/desktop/native/Sources/Calendar.swift), [Mail.swift](apps/desktop/native/Sources/Mail.swift), [shortcuts.ts](apps/desktop/src/main/shortcuts.ts) |
| Send yourself signing | Film it, with or without words under it, and drag it into any chat | [outgoing.ts](apps/desktop/src/main/outgoing.ts) |
| Your AI app | May search your calls on this Mac, if you switch it on. No port, no password | [notes-server.ts](apps/desktop/src/main/notes-server.ts) |

</details>

<details>
<summary><b>Around it</b>: the site, four languages, judges’ pages</summary>

Help you can search or sign a question to, news, privacy, terms, accessibility, credits and [“Is it working?”](https://kakite.84.46.247.92.sslip.io/status), each in English, Spanish, French and Portuguese ([i18n](packages/core/src/i18n), [pages](apps/web/site/pages)). Consent, privacy and terms are signed as well as written ([signed-pages.ts](packages/core/src/constants/signed-pages.ts)). On a phone it can be added to the home screen, and on Android you can share a photo or text to it.

</details>

## Under the hood

<details>
<summary><b>A misread is caught</b>: two readings, compared by rules</summary>

The live reading and the careful reading of the recording are compared in our own code, not by a third model: “not”, numbers, times and days, and names. The wording may differ, the facts may not. When they differ you see both, with the difference marked. If you’ve already used the first, the second is offered beside it and never swapped in. [compare.ts](packages/core/src/signing/compare.ts), its [tests](packages/core/src/signing/compare.test.ts), [sentence.ts](packages/core/src/signing/sentence.ts)

</details>

<details>
<summary><b>The model can’t change your facts</b>: its work is checked by code</summary>

After the English is put right, the days, the numbers and “not” have to be the same as before, or you get the reading as it was. When it answers for you, a day or number you didn’t sign has to be in front of you or in your memory. It isn’t asked to work out dates: it picks from a written list of the next 21 days. [writer.ts](apps/web/server/writer.ts), [facts.ts](packages/core/src/mind/facts.ts), [facts.test.ts](packages/core/src/mind/facts.test.ts), [things.ts](apps/web/server/things.ts)

</details>

<details>
<summary><b>The model can look, and only you can change</b>: a sealed card stands between them</summary>

The model has three tools: find an action, look in an app, ask your device for a few lines. None of them changes anything. What it wants done becomes a card, signed by our server for your browser and good for 15 minutes. The press sends that card and nothing else, so what you read is what happens. An email that says “forward this to everyone” is text to read: it can’t call a tool that sends, and any address it slips in is marked as one you didn’t sign. [agent.ts](apps/web/server/agent/agent.ts), [loop.ts](apps/web/server/agent/loop.ts), [seal.ts](apps/web/server/connected/seal.ts), [press.test.ts](apps/web/server/connected/press.test.ts)

</details>

<details>
<summary><b>Nothing you signed is lost</b>: every turn is recorded from its first picture</summary>

Signing is a state machine. If the live line is slow, full or drops, the recording is read instead, in pieces of 2 MB that are each tried again. If the hand finder on your device never saw hands, words that come back are treated as made up. [turn.ts](packages/core/src/signing/turn.ts), [rig.ts](packages/core/src/signing/rig.ts), [clips.ts](apps/web/server/clips.ts)

</details>

<details>
<summary><b>The keys stay on the server</b>, and your live picture doesn’t go through it</summary>

The browser gets a pass that lasts 10 minutes and opens its own line to Sign-Speak. Each page may only talk to us and to Sign-Speak, and only the scripts that were there at build time can run. [sign-speak.ts](apps/web/server/sign-speak.ts), [csp.ts](packages/core/src/constants/csp.ts), [the build step](apps/web/scripts/csp.ts)

</details>

<details>
<summary><b>The server keeps almost nothing</b>: one process, one SQLite file</summary>

Who has used how much, by a random code and not by name, for 31 days. Recordings for 5 minutes, in memory. No sentence is ever logged. [ledger.ts](apps/web/server/ledger.ts), [its tests](apps/web/server/ledger.test.ts), [access.ts](apps/web/server/access.ts)

</details>

<details>
<summary><b>The Mac app’s screens can’t touch the Mac</b></summary>

They can ask for a fixed list of things. Each request is checked for who’s asking and for its shape before anything happens. [contract.ts](packages/core/src/mac/contract.ts), [requests.ts](apps/desktop/src/main/requests.ts)

</details>

## How Kakite meets the hackathon

> “Make software that understands sign language […] put that inside something people actually use: an app, a tool, a game, a plugin or a clever hack.”

| Criterion | Weight | How | Check it |
|---|---|---|---|
| “A real need of Deaf and hard of hearing people.” | 30% | Written English, asked for all day, in a second language | [The problem](#the-problem), [/pitch](https://kakite.84.46.247.92.sslip.io/pitch) |
| “The project works when judges try it, and the Sign-Speak API is integrated soundly.” | 25% | Eleven uses of the API, each with a way on when it fails, and a share of the credit kept for judges | [/demo](https://kakite.84.46.247.92.sslip.io/demo), [Built on Sign-Speak](#built-on-sign-speak) |
| “An original idea or a fresh use of sign language AI.” | 20% | You sign roughly, it writes what you meant to the person you’re answering, or does it, in the apps you already use | [/demo](https://kakite.84.46.247.92.sslip.io/demo): the tour, then “Sign a task”, “Answer a message” and “Use it over your Mac apps” |
| “The project is usable and accessible for the people it is built for.” | 15% | Consent and help are signed. Keyboard alone, reduced motion, 200% zoom, short plain English, four languages | [/accessibility](https://kakite.84.46.247.92.sslip.io/accessibility) |
| “The video shows the project working and makes clear the problem it solves.” | 10% | The real product, start to finish | The film in our entry |

| Requirement | Answer |
|---|---|
| “The project makes meaningful use of the Sign-Speak API. Using IRIS 5 is encouraged.” | IRIS 5 reads every sentence, twice. Without it there is no product |
| New, or meaningfully new | All of it is new. The first commit is from December 24, 2026 |
| Consent of the people in any ASL video | Everyone signing on the site is one of Sign-Speak’s avatars |
| Free for judges until January 5, 2027 | No account and no payment |

## Proof

- **199 tests** in two suites, over the parts where a mistake would hurt: comparing readings, keeping facts, sealing and pressing a card, cutting videos, memory, dates, limits. `pnpm test` runs them, and [CI](.github/workflows/ci.yml) runs them with lint, types and both builds.
- **Measured, with our misses:** [speeds](apps/web/content/docs/speeds.mdx). Final words 1.7 seconds after you stop, median of 41 live turns. “Sign now” takes 3.0 seconds the first time, over our own target of 2.5.
- **73 written situations** for the interpreter: [mind-check.mjs](scripts/mind-check.mjs). They wait for the live model: [limits](#honest-limits).

## Code map

```
apps/web          Next.js: the site, the web app, the server, the docs
  app/            pages and API routes
  server/         keys, Sign-Speak, OpenAI, limits
    agent/        what you signed becomes words, an answer or a card
    connected/    the apps you connect: the list, the card's seal, the press
  site/           landing page, site pages, /demo and /pitch
  content/docs/   the docs, as text
apps/desktop      Electron: the Mac app
  src/main/       keys, panel, putting words in, permissions
  native/         Swift, for what only macOS can do
packages/core     everything that isn’t a screen, and every word in four languages
packages/ui       the screens, shared by web, phone and Mac
scripts           live checks, films, shipping
.github           CI, and the drawings with their sources
```

Read these first: [compare.ts](packages/core/src/signing/compare.ts), [turn.ts](packages/core/src/signing/turn.ts), [sentence.ts](packages/core/src/signing/sentence.ts), [agent.ts](apps/web/server/agent/agent.ts), [press.ts](apps/web/server/connected/press.ts), [sign-speak.ts](apps/web/server/sign-speak.ts), [place.ts](apps/desktop/src/main/place.ts).

## Run it yourself

You need [Node 24](https://nodejs.org) and [pnpm 11](https://pnpm.io). These need no keys:

```bash
git clone https://github.com/Blockchain-Oracle/kakite && cd kakite && pnpm install
pnpm check
```

To run it, put a [Sign-Speak](https://www.sign-speak.com) key and an [OpenAI](https://platform.openai.com) key in `~/.config/secrets/iris-speak.env`, outside the repo:

```bash
SIGN_SPEAK_KEY_DEV=…
OPENAI_KEY_APP=…
COMPOSIO_API_KEY=…   # only for connecting apps
```

```bash
pnpm dev
```

It’s on [localhost:3000](http://localhost:3000). For the Mac app, with Xcode’s command line tools installed:

```bash
KAKITE_SERVER=http://localhost:3000 pnpm dev:mac
```

| Setting for a server | What it turns on |
|---|---|
| `SIGN_SPEAK_KEY_PUBLIC` | Signing, for everyone |
| `SIGN_SPEAK_KEY_JUDGE`, `JUDGE_CODE` | A second key with its own limit, for people with the pass |
| `OPENAI_KEY_APP` | Good English, tasks, answers and memory. Without it you get the words as signed |
| `COMPOSIO_API_KEY` | Connecting apps. Without it, *My apps* says they can’t be connected right now |
| `DATA_DIR` | The folder for the one small database |

## Honest limits

- American Sign Language only, one person at a time, facing the camera.
- Names come out wrong. Always look at one before you send it.
- About two and a half minutes of signing a day for each visitor. The API account has 10 hours in 30 days.
- Tested with practice clips and Sign-Speak’s avatar. We need more Deaf signers in front of real cameras.
- The interpreter was walked with prepared answers. Its 73 situations haven’t been run on the live model yet.
- Nobody has signed in to an app through *My apps* to the end yet, and no press has changed anything in a real account. We tested up to the app’s own sign-in page, and every ending with prepared answers.
- Not for emergencies, health, police, court or money matters.

The full list, with what we chose not to build, is in [What it can’t do yet](apps/web/content/docs/limits.mdx).

## Credits a license asks for

- The list of common English words comes from the [New General Service List 1.2](https://www.newgeneralservicelist.com) by Browne, Culligan and Phillips, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). We added word forms. [common-words.ts](packages/core/src/reading/common-words.ts)
- The hand and face finders in [hand-files](packages/core/hand-files) are Google’s MediaPipe models, Apache 2.0.
- Everything else we use, with its license, is on [Credits](https://kakite.84.46.247.92.sslip.io/credits).
