<p align="center">
  <a href="https://getkakite.xyz"><img src=".github/assets/banner.jpg" alt="Kakite, the AI assistant for people who sign. Somebody signs into their camera at the top of a Mac, and “I’m on my way home.” stands under them, ready for the chat behind it." width="100%"></a>
</p>

<h1 align="center">Kakite</h1>

<p align="center">
  <b>The AI assistant for people who sign.</b><br>
  Sign to your computer, and it writes, answers and gets things done in your apps.<br>
  Sign to people who don’t sign, and they hear you. They talk, and it’s signed to you.<br>
  <b>Your hands are your voice. Everywhere.</b>
</p>

<p align="center">
  <b><a href="https://youtu.be/XmJfK43xaQU">Watch the film</a> · <a href="https://getkakite.xyz">Website</a> · <a href="#quick-start">Quick start</a> · <a href="#see-it">See it</a> · <a href="#how-kakite-uses-sign-speak">How it uses Sign-Speak</a> · <a href="#how-it-works">How it works</a> · <a href="#everything-kakite-does">Everything it does</a> · <a href="https://x.com/getkakite">X</a></b>
</p>

**Everybody else can talk to their computer now.** They say what they need, and an assistant writes the email, finds the flight and moves the meeting. If your voice is your hands, you get a keyboard, in a language that may not be yours. And when somebody talks to you, captions let you read along, but they don’t let you answer.

**Kakite reads American Sign Language, signs back, speaks for you, writes where you are, and does things in your apps.** It’s one assistant for both halves of your day: you and your computer, and you and the people around you. It’s built on [Sign-Speak’s IRIS 5](https://www.sign-speak.com), on the Mac and in any browser. [Every call it makes, and the line that makes it](#how-kakite-uses-sign-speak).

**Six things we’re proudest of:**

| | | In the code |
|---|---|---|
| **Sign into any app** | Press one key, sign, and your words stand in the box you were in: Slack, Gmail, WhatsApp, Notes, the prompt of a coding agent. Sign “Send”, and it presses that app’s own button for you | [`Insertion.swift`](apps/desktop/native/Sources/Insertion.swift), [`in-the-box.tsx`](packages/ui/src/moments/in-the-box.tsx) |
| **Be heard in any meeting** | Join on Zoom or Google Meet like always. What they say is signed beside the window, and what you sign comes out of Kakite’s own microphone as a voice. No bot joins, and nobody else installs anything | [`over/call.tsx`](apps/desktop/src/page/over/call.tsx), [`native/microphone`](apps/desktop/native/microphone/Microphone.cpp) |
| **It makes sure of “don’t”** | One small movement turns a sentence round. When it matters, the film of the same signing is read a second time, and plain code compares every “not”, name, number and day. If they differ, it asks you | [`signing/same-words.ts`](packages/core/src/signing/same-words.ts), [`signing/disputes.ts`](packages/core/src/signing/disputes.ts) |
| **One request, several apps** | “Find my flight, put it in my calendar and wake me in time.” It works through it step by step, goes on when you close the window, and shows what it did with an arrow to take it back | [`agent/loop.ts`](packages/server/src/agent/loop.ts), [`agent/queue.ts`](packages/server/src/agent/queue.ts) |
| **Videos and voice messages, signed** | A voice note from Mom, a lesson on YouTube: when somebody talks in another app, a signer stands beside it. A song is left alone | [`over/use-plays.ts`](apps/desktop/src/page/over/use-plays.ts), [`hearing/plays.ts`](packages/core/src/hearing/plays.ts) |
| **A link instead of an app** | Send somebody a link. They open it in their browser, without an account, and talk. You see it signed, and they hear what you sign. Up to eight people | [`places/link-talk.tsx`](packages/ui/src/places/link-talk.tsx), [`t/[code]/visit.tsx`](apps/web/app/t/%5Bcode%5D/visit.tsx) |

And the small things that decide if you’d really use it: what others will see waits for your yes, it never cuts in while your hands are up, every button can be signed, and the camera opens when you press, not by itself.

Built from the first line for **Sign-Speak’s IRIS 5 Hackathon**, since 24 December 2026.

## Quick start

**For a person.** This starts all of Kakite on your computer: the page, the live line and its own database. You need [Node.js](https://nodejs.org) 24, [pnpm](https://pnpm.io) 11 and [PostgreSQL](https://www.postgresql.org/download/) 16 or newer, with `initdb` on your path.

```bash
git clone https://github.com/Blockchain-Oracle/kakite
cd kakite && pnpm install && pnpm dev
```

Open `http://localhost:3400`. It says “Please sign something.”

- **You don’t know sign language?** Press **I don’t know sign language** and pick one of the three. They sign for you: they answer Maya’s email and ask for bigger letters, and you watch it happen. It takes about a minute, and no camera, no account and no key.
- **You sign?** Press **Use my camera**. For that Kakite needs a key from [Sign-Speak](https://www.sign-speak.com), because IRIS 5 is what reads your hands: `SIGN_SPEAK_KEY_DEV=… pnpm dev`.
- **Should it think for itself too?** Give it an OpenAI key and how many dollars it may spend: `OPENAI_API_KEY=… PAID=2 pnpm dev`. Without `PAID` it never spends a cent. [All settings](#settings) are further down.

**For an agent, or anybody with a terminal.** This needs only Git and Node.js 24. Nothing is installed, and no key, camera or account is used:

```bash
git clone https://github.com/Blockchain-Oracle/kakite
cd kakite/packages/core/test
node --test watching.test.ts signing-start.test.ts agree.test.ts disputes.test.ts now/call.test.ts
```

```text
ℹ tests 21
ℹ pass 21
ℹ fail 0
```

It takes about a second and ends with exit code 0, or 1 when something doesn’t hold. Five of them are worth opening:

| You’d like to know | The test that says it |
|---|---|
| Does a hand that vanishes for a moment end my sentence? | [`watching.test.ts`](packages/core/test/watching.test.ts) |
| Is the start of my first sign lost while the camera opens? | [`signing-start.test.ts`](packages/core/test/signing-start.test.ts) |
| What if “Don’t send it to Maya” is read as “I’ll send it to Maya”? | [`agree.test.ts`](packages/core/test/agree.test.ts) |
| It read Friday, then Monday. Does fixing the day change the rest of the sentence? | [`disputes.test.ts`](packages/core/test/disputes.test.ts) |
| How does it know a real meeting from an open chat window? | [`now/call.test.ts`](packages/core/test/now/call.test.ts) |

And every rule that decides something, 307 tests, after an install of about 15 seconds:

```bash
pnpm install && node --test "packages/core/test/**/*.test.ts"
```

**The seven files to read first:** who gets the camera, the voice and the card, [`now/first.ts`](packages/core/src/now/first.ts) · the path of every sentence, [`sentence/path.ts`](packages/core/src/sentence/path.ts) · when a sentence starts and ends, [`signing/watching.ts`](packages/core/src/signing/watching.ts) · the second reading, [`signing/same-words.ts`](packages/core/src/signing/same-words.ts) · everything we ask of Sign-Speak, [`sign-speak.ts`](packages/server/src/sign-speak.ts) · what may happen without a yes, [`kinds.ts`](packages/server/src/kinds.ts) · how something goes out exactly once, [`cards/out.ts`](packages/server/src/cards/out.ts).

## At a glance

| | |
|---|---|
| **Who it’s for** | Deaf and hard of hearing people who use American Sign Language, and everybody they talk to |
| **What it does** | Reads your signing, signs back, speaks for you, hears the people around you, writes in the app you’re in, and does things in your apps |
| **Where it runs** | A Mac app that lives at the notch, and any browser. Whoever you talk to needs only a browser |
| **Sign-Speak in it** | IRIS 5 in both directions on one live line: `iris.5.glance` reads, `slg.3.md` signs, `iris.5.gaze` reads again when it has to be sure. And its voice, in every talk. [Every call, line by line](#every-call-and-the-line-that-makes-it) |
| **Your apps** | Gmail, Google Calendar, Slack, Notion, Todoist, Google Drive, Docs, Outlook, Teams, Zoom, Trello, Dropbox, Canva and YouTube stand ready. Others you find by name, or add by their MCP address: [`apps/app.ts`](packages/core/src/apps/app.ts) |
| **Your yes** | What other people will see waits on a card for it. You can let an app you trust send right away. Either way you have five seconds to change your mind, and raising your hands holds the clock: [`cards/card.ts`](packages/core/src/cards/card.ts) |
| **AI comes last** | Fourteen plain rules read every sentence first. Only what none of them can do reaches a model: [`sentence/path.ts`](packages/core/src/sentence/path.ts) |
| **Your video** | Goes live from your device straight to Sign-Speak: while you sign, and in a conversation while your camera is on. [What leaves your device](#what-leaves-your-device) |
| **Without signing** | Everything can be typed too, every button can be pressed, and every button can be signed |
| **Tested by** | 532 test cases in 94 files. [Run them](#proof) |
| **Made of** | 109,000 lines of TypeScript and 4,400 of Swift, in one repository |

## On this page

| | |
|---|---|
| **See it** | [The film](#the-film) · [Write where you are](#write-where-you-are) · [Your yes](#your-yes) · [Ask for anything](#ask-for-anything) · [Signed to you](#signed-to-you) · [In person](#in-person) · [Meetings](#meetings) · [A link](#a-link-instead-of-an-app) · [Library](#library) · [Time](#time-that-you-can-see) · [The first minute](#the-first-minute) |
| **Why it’s here** | [The problem](#the-problem) · [What there is today](#what-there-is-today) · [How we’re different](#how-were-different) |
| **Sign-Speak in it** | [Three places you see it](#how-kakite-uses-sign-speak) · [One sentence, call by call](#one-sentence-call-by-call) · [Every call, and the line that makes it](#every-call-and-the-line-that-makes-it) |
| **How it works** | [The parts](#the-parts) · [From your hands to words](#from-your-hands-to-words) · [A sentence finds its way](#a-sentence-finds-its-way) · [Who gets the camera](#who-gets-the-camera) · [The assistant](#the-assistant) · [On the Mac](#on-the-mac) |
| **Why it’s safe** | [What counts as yes](#what-counts-as-yes) · [What leaves your device](#what-leaves-your-device) · [What’s kept, and how long](#whats-kept-and-how-long) · [Words that give orders](#words-that-give-orders) |
| **All of it** | [Everything Kakite does](#everything-kakite-does) · [Numbers](#numbers) |
| **For developers** | [How to run](#how-to-run) · [Settings](#settings) · [Code map](#code-map) · [Proof](#proof) · [Decisions, and why](#decisions-and-why) |
| **The event** | [How Kakite meets the hackathon](#how-kakite-meets-the-hackathon) · [What’s next](#whats-next) · [Questions people ask](#questions-people-ask) |

## The film

<p align="center">
  <a href="https://youtu.be/XmJfK43xaQU"><img src=".github/assets/film.jpg" alt="Watch the film: Abu, who makes Kakite, beside its logo" width="82%"></a>
</p>

[**Kakite, an AI agent you talk to with your hands**](https://youtu.be/XmJfK43xaQU), three minutes. Jump to [a question asked and answered in ASL](https://youtu.be/XmJfK43xaQU?t=34), [an in person conversation](https://youtu.be/XmJfK43xaQU?t=79), [what was agreed becoming a to-do](https://youtu.be/XmJfK43xaQU?t=93) or [one meeting, seen from both sides](https://youtu.be/XmJfK43xaQU?t=165).

<sub>The question, the conversation and the to-do are the app itself, with Sign-Speak’s avatars signing and sample data. The meetings and the connected apps show the design.</sub>

## The problem

Ada wants to tell her dad she’ll be late. Her phone listens, her laptop listens, and so does the speaker in her kitchen. None of them understands her. ASL is “a complete, natural language” with “grammar that differs from English” ([NIDCD](https://www.nidcd.nih.gov/health/american-sign-language)). So she puts her hands down and types, in her second language, what she could have signed in two seconds.

Then her sister calls everybody to the table. Somebody asks her something, and by the time she’s read it, the talk is two jokes further on. She has an answer. How does she give it, to people who don’t sign?

That’s most families: “More than 90% of deaf children are born to hearing parents” ([NIDCD](https://www.nidcd.nih.gov/health/statistics/quick-statistics-hearing)). And at work it goes on. Meeting apps look for whoever makes a sound and show them big, so the person who signs stays small ([Ang and others, CHI 2022](https://ej-mcdonnell.github.io/chi22-384.pdf)).

It’s one problem with two sides: **everything around her was built for people who talk or type.** Her computer, and the people in the room.

### What there is today

| | What it gives | Where it stops |
|---|---|---|
| **Captions** | You can read what they say | One way. They don’t carry your answer |
| **Typing** | Works everywhere | It’s English, not ASL, and too slow for a table full of people |
| **An interpreter** | The best there is for what matters | You book them. Nobody books one for a voice note, a joke at dinner or a message to Dad |
| **Voice assistants** | Do things in your apps | They want a voice |
| **Texting back and forth** | Everybody can do it | Both of you look down at a phone instead of at each other |

### How we’re different

| | Usually | With Kakite | In the code |
|---|---|---|---|
| **Both halves** | One tool for your computer, another for people | One assistant. What you agreed on at the table goes onto your to-do list | [`kept-talk.tsx`](packages/ui/src/places/kept-talk.tsx) |
| **Where your words land** | In the tool’s own box, and you copy them | In the app you were in, at your cursor, with **Undo** | [`Place.swift`](apps/desktop/native/Sources/Place.swift) |
| **When it’s not sure** | It picks the likelier word | It shows you both words and asks. A message doesn’t go out on a guess | [`second-reading.ts`](packages/core/src/signing/second-reading.ts) |
| **What counts as yes** | A nod, an “ok”, a click nearby | “Yes, that’s fine” is an answer to Maya, and the card says how it does go. Only “Send” sends | [`cards/card.ts`](packages/core/src/cards/card.ts) |
| **Who hears you** | You keep track | In a meeting your words go to the people. In Kakite’s own window it says “What you sign here is for me. Click your call to talk to them” | [`over/call.tsx`](apps/desktop/src/page/over/call.tsx) |
| **In a group** | Captions run on | The others see “Still being signed”, and **My turn** says “Excuse me, I’d like to say something.” | [`talk-words.tsx`](packages/ui/src/frame/talk-words.tsx), [`talk/steer.ts`](packages/core/src/talk/steer.ts) |
| **The other person** | Installs something, makes an account | Opens a link, or only talks | [`talk-link.ts`](packages/server/src/talk-link.ts) |
| **The AI** | Everything goes to a model | Rules first. “Mute”, “Set a timer for 3 minutes” and “Call an ambulance” never wait for one | [`sentence/path.ts`](packages/core/src/sentence/path.ts) |

## How Kakite uses Sign-Speak

**Without IRIS 5 there’s no Kakite.** It has no second way to read a sign, to sign, or to speak for you. It talks to the [Sign-Speak API](https://docs.sign-speak.com) directly, over REST and WebRTC, with no SDK in between. In one conversation you see all three at once:

<p align="center">
  <img src=".github/assets/three-places.webp" alt="A conversation in Kakite with three places marked. 1, your own small picture: it reads you, live over WebRTC, with slr.start and iris.5.glance. 2, the signer: it signs to you what they said, on the same line, with slg.render. 3, Said out loud: it speaks for you, with POST /v1/audio/speech." width="100%">
</p>

| | What Kakite sends | The line that sends it | Where the answer comes in |
|---|---|---|---|
| **1 · It reads you** | `slr.start` and `slr.stop`, to `iris.5.glance` | [`call.ts:185`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L185-L186) | [`line.ts:48`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/line.ts#L48-L53) |
| **2 · It signs to you** | `slg.render`, on the same line | [`call.ts:190`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L190) | [`signer.ts:176`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/signer.ts#L176-L189) |
| **3 · It speaks for you** | `POST /v1/audio/speech` | [`sign-speak.ts:249`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L249-L251) | [`room.ts:82`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/ui/src/engine/room.ts#L82-L92) in the room, [`Speaks.swift:13`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/apps/desktop/native/Sources/Speaks.swift#L13-L22) in a meeting |

Everything our server asks of Sign-Speak stands in one file, [`sign-speak.ts`](packages/server/src/sign-speak.ts). Everything your device says to it on the live line stands in another, [`signing/call.ts`](packages/core/src/signing/call.ts).

### One sentence, call by call

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/sign-speak-dark.png">
    <img src=".github/assets/sign-speak-light.png" alt="A line opens: your device asks Kakite’s server, which gets a two-minute pass with POST /v1/realtime/client_secrets, and your device opens POST /v1/realtime/calls over WebRTC. You sign, and it’s read: slr.start, slr.stop, and slr.transcript.done brings your words. It’s said aloud: POST /v1/audio/speech. They answer, and it’s signed: slg.render on the same line brings the signer." width="100%">
  </picture>
</p>
<p align="center"><sub><a href=".github/diagrams/sign-speak.mmd">Mermaid source</a></sub></p>

**The session it asks for.** One line that reads and signs: [`sign-speak.ts, lines 102 to 116`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L102-L116)

```ts
'/realtime/client_secrets',
json({
  expires_after_seconds: PASS_LASTS_S,
  session: {
    modalities: ['slr', 'slg'],
    slr: { model: QUICK, fps: PICTURE.fps, interim: { model: DRAFT, rate_hz: 1 } },
    slg: { avatar: SIGNERS[signer], ...SIGNS_LIVE },
  },
}),
```

**What your device says on it.** [`call.ts, lines 185 to 192`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L185-L192)

```ts
start: (picturesBefore: number) => send({ type: 'slr.start', preroll_frames: picturesBefore }),
stop: () => send({ type: 'slr.stop' }),
showSigner: (isOn: boolean) => send({ type: isOn ? 'slg.enable' : 'slg.disable' }),
sign: (name: string, words: string) => send({ event_id: name, type: 'slg.render', text: words }),
hush: () => send({ type: 'slg.cancel' }),
```

### Every call, and the line that makes it

| When you | Kakite asks Sign-Speak | The line that asks | Where it’s needed |
|---|---|---|---|
| **Open Kakite** | `POST /realtime/client_secrets`: a pass for one device, good for two minutes and made ahead, so your first sign doesn’t wait | [`sign-speak.ts:102`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L102-L116) | [`signing.ts:58`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/signing.ts#L58-L67), [`signing.ts:86`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/signing.ts#L86-L100) |
| **Open the camera** | `POST /realtime/calls`: the live line over WebRTC, from your device and not through us | [`call.ts:129`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L129-L134) | [`place.ts:167`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/place.ts#L167-L183) |
| **Sign** | `slr.start`, `slr.stop`, read by `iris.5.glance` | [`call.ts:185`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L185-L186) | [`line.ts:72`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/line.ts#L72-L87) |
| **Sign something for somebody** | `POST /files`, then `POST /sign/translations`: `iris.5.gaze` reads the same signing again, with the names you use as a hint. Plain code compares the two | [`sign-speak.ts:139`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L139-L147), [`sign-speak.ts:174`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L174-L179) | [`reviews.ts:78`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/ui/src/engine/kept/reviews.ts#L78-L85), [`disputes.ts:88`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/disputes.ts#L88-L89) |
| **Sign without internet** | The same two, when you’re back, with `iris.5.glance` | [`sign-speak.ts:174`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L174-L179) | [`films.ts:66`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/ui/src/engine/kept/films.ts#L66-L72) |
| **Are talked to, or ask something** | `slg.render`: one of three signers, `v2-subject-1`, `-2` or `-3`, on a see-through background | [`call.ts:190`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L190) | [`signer.ts:195`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/signer.ts#L195-L204), [`place.ts:211`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/place.ts#L211-L215) |
| **Say “wait”** | `slg.cancel`: it stops in the middle, like a person | [`call.ts:192`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L192) | [`signer.ts:205`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/signer.ts#L205-L214) |
| **Send a link that signs** | `POST /sign/generations`: `slg.3.md` makes a film. It also steps in when there’s no live line | [`sign-speak.ts:205`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L205-L237) | [`signed.ts:80`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/signed.ts#L80-L89), [`shared.ts:111`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/shared.ts#L111-L114) |
| **Answer people who don’t sign** | `POST /audio/speech`: your voice, in the room, by link and in any meeting. The sound isn’t kept | [`sign-speak.ts:249`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L249-L251) | [`speaking.ts:14`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/speaking.ts#L14-L32), [`use-call.ts:148`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/apps/desktop/src/page/over/use-call.ts#L148-L152) |
| **Give it a video or a recording** | `POST /audio/transcriptions`: `asr.1` writes down what’s said, and then it’s signed to you | [`sign-speak.ts:181`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L181-L187) | [`signing.ts:205`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/signing.ts#L205-L206), [`played.ts:389`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/ui/src/data/played.ts#L389) |
| **Are done** | `DELETE /realtime/calls/{id}` frees the line, also when an app died in the middle. `DELETE /files/{id}` removes the film there | [`sign-speak.ts:119`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L119-L123), [`sign-speak.ts:162`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L162-L166) | [`signing.ts:113`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/signing.ts#L113-L117), [`signing.ts:313`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/signing.ts#L313-L316) |
| **Don’t want it any more** | `POST …/cancel`: a reading that runs is ended there, and only what it did is counted | [`sign-speak.ts:198`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L198-L202) | [`signing.ts:268`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/signing.ts#L268-L276) |
| **Want to know what’s left** | `GET /usage`: Sign-Speak’s own count, beside ours | [`sign-speak.ts:240`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L240-L247) | [`services.ts:37`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/services.ts#L37-L47) |

<sub>The addresses start with `https://api.sign-speak.com/v1`. The links lead to the code as it was at [`1b40529`](https://github.com/Blockchain-Oracle/kakite/tree/1b40529), so the lines stay where they are.</sub>

**How it’s kept sound:**

- **The key never leaves our server.** It’s put in at one place, [`sign-speak.ts:43`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L43-L47). Your device only gets the short pass.
- **Our page may send requests to Sign-Speak and to us,** and to nobody else. The browser itself holds on to that: [`proxy.ts:9`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/apps/web/proxy.ts#L9-L18).
- **Signing time is precious, so it’s reserved.** Before a line opens, its seconds are set aside in the database, and what wasn’t used goes back. Two people can’t spend the same second: [`limits.ts`](packages/server/src/limits.ts), [`signing.ts:86`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/signing.ts#L86-L100).
- **Asked twice is done once.** Every film and recording goes with a key of its own, so a lost answer isn’t paid for again: [`sign-speak.ts:168`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L168-L172).
- **The tests hold on to it.** They play Sign-Speak’s side and look at what’s really sent, without spending a second: [`hearing.test.ts`](packages/server/test/hearing.test.ts), [`signer-again.test.ts`](packages/core/test/signer-again.test.ts).

**What we learned on the way:**

- **The drafts aren’t good enough to show.** `iris.5.glimpse` comes along once a second while you sign. In our tries its guesses were wrong, so nobody ever sees one, and Kakite waits for the whole sentence: [`call.ts:14`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L14-L15).
- **The signer can be interrupted,** like a person. “Wait”, “again” and “slower” work in the middle of a sentence, and the assistant knows how far it got: [`signing/to-sign.ts`](packages/core/src/signing/to-sign.ts).
- **“Send the message” reads better than “send it”.** So that’s what the card asks for, and “send” counts as well: [`cards/card.ts`](packages/core/src/cards/card.ts).

<sub>What isn’t Sign-Speak: your device finds your hands itself, your Mac or your browser writes down what people say, and OpenAI thinks when no rule can. [The parts](#the-parts)</sub>

## See it

<sub>Every picture shows Kakite’s own design, with made-up people, messages and meetings. Whoever signs in them is one of Sign-Speak’s avatars.</sub>

### Write where you are

You’re in Slack, and Daniel wants to know when you can finish the design. Press your key, `⌥ Space`, and sign. The black shape at the notch shows your picture and your words while you sign. When your hands go down, they stand in the box you were in, in good English, at your cursor. You never left Slack.

<p align="center"><img src=".github/assets/back.webp" alt="“Can we meet on Friday?” stands in Slack’s message box, and a signer in the corner signs it back" width="92%"></p>

<table>
<tr>
<td width="50%"><img src=".github/assets/which-word.webp" alt="Kakite asks: Friday or Monday?"></td>
<td width="50%"><img src=".github/assets/flip.webp" alt="Selected words in Slack, with the button Change the words instead"></td>
</tr>
<tr>
<td valign="top"><b>It isn’t sure of a word.</b> The two days were read, so it shows both. One press, or sign the right one, and only that word changes.</td>
<td valign="top"><b>Select, then sign.</b> Mark your own words and sign “shorter”, “kinder” or “in Spanish”. Mark somebody else’s and ask what they mean.</td>
</tr>
</table>

- **Sign it back to me.** Before it goes anywhere you can have your own words signed to you, and see if that’s what you meant.
- **Undo** takes the words out of the box again, and leaves it alone if you’ve typed something since.
- **It tidies as much as you like:** nothing, a little or a lot, and warm, plain or formal for each kind of reader.
- **Your names are spelled right.** Spell one with your hand once, and it’s right from then on. “My address” writes the whole address.
- **A password box?** Kakite folds away. “The password is yours.”

[`Place.swift`](apps/desktop/native/Sources/Place.swift) finds the box · [`Insertion.swift`](apps/desktop/native/Sources/Insertion.swift) writes into it · [`Selected.swift`](apps/desktop/native/Sources/Selected.swift) reads what you marked · [`writing.ts`](packages/server/src/writing.ts) turns signing into good English, or another language when you ask for it

### Your yes

Sign “Tell my dad I’ll be late.” Kakite knows which one is Dad and where you write to him, and shows you exactly what would go out. Nothing has left yet.

<table>
<tr>
<td width="50%"><img src=".github/assets/send.webp" alt="A card at the notch: Dad, I’ll be late., and Making sure you said send"></td>
<td width="50%"><img src=".github/assets/three.webp" alt="One sentence for Maya, Tola and Sam, each with a tick, and Send 3"></td>
</tr>
<tr>
<td valign="top"><b>“Send.”</b> It makes sure you really signed that, then counts five seconds. Raise your hands, and the clock waits.</td>
<td valign="top"><b>One sentence, three people.</b> Each in the app where you talk to them. Untick one, or send all three.</td>
</tr>
</table>

- **Two Dads?** It asks once, with their pictures, and remembers.
- **A nod isn’t a yes.** “Yes, that’s fine” is something you’d say to Maya, so it never sends.
- **Somebody else at your camera** can’t send for you: “Only you can send it.”
- **It didn’t hear back from the app?** Then it looks whether it arrived. It never sends the same thing twice.
- **Thrown away by mistake?** The card stays a moment, with the arrow to bring it back.

[`cards/card.ts`](packages/core/src/cards/card.ts) · [`engine/leaves.ts`](packages/ui/src/engine/leaves.ts) · [`cards/out.ts`](packages/server/src/cards/out.ts) · [`moments/card.tsx`](packages/ui/src/moments/card.tsx)

### Ask for anything

“Find my flight, put it in my calendar and wake me in time.” That’s three things in three places, and you sign it once. Each line lights up when it’s its turn, and you can stop it at any moment.

<table>
<tr>
<td width="50%"><img src=".github/assets/flight.webp" alt="Three steps at the notch: Find my flight, put it in my calendar, and wake me in time. Looking in Gmail"></td>
<td width="50%"><img src=".github/assets/home.webp" alt="Home. Where can we eat on Friday? Three places near you are open on Friday"></td>
</tr>
<tr>
<td valign="top"><b>At the notch,</b> over whatever you’re doing. It goes on when you carry on working.</td>
<td valign="top"><b>At Home, on the Mac and on the web.</b> An answer to pick from, with the pages it came from.</td>
</tr>
<tr>
<td><img src=".github/assets/answers.webp" alt="An email from Maya, and three answers at the notch: Yes, at one. Not this week. Later."></td>
<td><img src=".github/assets/gap.webp" alt="An answer with a gap. What time? Leave it out"></td>
</tr>
<tr>
<td valign="top"><b>“What should I say?”</b> Up to three answers to the message in front of you. Sign “the first one”, or your own.</td>
<td valign="top"><b>It never makes something up.</b> Nobody told it the time, so it leaves a gap and asks for just that.</td>
</tr>
<tr>
<td><img src=".github/assets/apps.webp" alt="Connected apps, and What did Daniel write? to try with Gmail"></td>
<td><img src=".github/assets/find-app.webp" alt="A list of apps found by name, each with Connect"></td>
</tr>
<tr>
<td valign="top"><b>Your apps.</b> Each one shows you something to sign, what Kakite did there, and what it may do.</td>
<td valign="top"><b>Any other by its name,</b> or by the address it has for assistants (MCP). You sign in on the app’s own page, so Kakite never sees your password.</td>
</tr>
<tr>
<td><img src=".github/assets/offer.webp" alt="Discord is open, and Kakite offers: What did I miss?"></td>
<td valign="top"><br><b>It offers, and never pushes.</b><br><br>Open Discord, and one line says what you could sign: “What did I miss?” Open Gmail: “Which emails need an answer?”<br><br>Three times a day at the most, and <b>Never in Discord</b> is one press.</td>
</tr>
</table>

- **It makes things:** letters, sheets, slides, PDFs and pictures. “Make a birthday card for my dad” gives you a few to choose from.
- **It uses apps nobody can connect, too.** On a Mac it works in an app’s own boxes and buttons, and stops the moment you touch the mouse. It says it itself: “I never touch banks, passwords or what the Mac asks you.”
- **It remembers what you tell it to,** and forgets when you say so. Codes, card numbers and passwords are never remembered.

[`agent/loop.ts`](packages/server/src/agent/loop.ts) · [`agent/tools`](packages/server/src/agent/tools) · [`main/pressing.ts`](apps/desktop/src/main/pressing.ts) · [`answering.ts`](packages/server/src/answering.ts) · [`now/offers.ts`](packages/core/src/now/offers.ts)

### Signed to you

English can be hard work when it isn’t your language, and a letter about money is the worst kind. Mark it, and somebody signs it to you, short first and whole when you want it.

<p align="center"><img src=".github/assets/letter.webp" alt="A letter from a garage about the new rent, marked in yellow, and a signer signs the short version" width="92%"></p>

<table>
<tr>
<td width="50%"><img src=".github/assets/round.webp" alt="A hand-drawn circle round one sentence of an email"></td>
<td width="50%"><img src=".github/assets/dates.webp" alt="Two dates underlined in an email, with Take it away and Keep it"></td>
</tr>
<tr>
<td valign="top"><b>“What does this mean?”</b> Draw round it, and that’s what “this” is.</td>
<td valign="top"><b>“Show me every date.”</b> It marks them where they stand, and takes the marks away again.</td>
</tr>
<tr>
<td><img src=".github/assets/video.webp" alt="A video in Slack, and a signer signs what’s said in it"></td>
<td><img src=".github/assets/voice.webp" alt="A voice message from Mom in WhatsApp, signed: Sorry, I am late. Please start without me."></td>
</tr>
<tr>
<td valign="top"><b>A video,</b> in any app. Songs are left alone, and other sounds are named: “A dog.”</td>
<td valign="top"><b>A voice message from Mom.</b> “Sorry, I am late. Please start without me.”</td>
</tr>
</table>

You steer whoever signs, with your hands or with a button: **again**, **slower**, **wait**, **go on**, **stop**. Ada, Lena or Tobi signs, as big and as fast as you like, and you can start your answer while they’re still signing. On the web, share a tab or give Kakite a file.

[`moments/signer.tsx`](packages/ui/src/moments/signer.tsx) · [`signing/to-sign.ts`](packages/core/src/signing/to-sign.ts) · [`over/use-plays.ts`](apps/desktop/src/page/over/use-plays.ts) · [`native/Sources/Pen.swift`](apps/desktop/native/Sources/Pen.swift)

### In person

Put the computer where you both see it and press **Start**. They just talk. You see them signed, with the words beside it. You sign, and it’s said out loud.

<table>
<tr>
<td width="50%"><img src=".github/assets/person.webp" alt="An in person conversation. A signer signs When can you finish the design?, and the words stand beside it"></td>
<td width="50%"><img src=".github/assets/turn.webp" alt="At a table with Daniel, Tola and Maya: Excuse me, I’d like to say something. Said out loud"></td>
</tr>
<tr>
<td valign="top"><b>One person.</b> They don’t need to know how any of it works.</td>
<td valign="top"><b>My turn.</b> A whole table is talking, and you get a word in.</td>
</tr>
<tr>
<td><img src=".github/assets/names.webp" alt="Could each of you say your name, starting on my left?"></td>
<td><img src=".github/assets/missed.webp" alt="What you missed: Dinner is at my house on Saturday. Can you bring drinks?"></td>
</tr>
<tr>
<td valign="top"><b>Who’s at the table?</b> Everybody says their name once, and voices are told apart on your computer.</td>
<td valign="top"><b>What did I miss?</b> You looked at your plate. The last minutes, in order, with who said it.</td>
</tr>
<tr>
<td><img src=".github/assets/spanish.webp" alt="They speak Spanish. Your answer stands in English and in Spanish"></td>
<td><img src=".github/assets/keep.webp" alt="Keep the words? Keep them, or Don’t keep"></td>
</tr>
<tr>
<td valign="top"><b>They speak Spanish?</b> It’s signed to you in ASL all the same. Nobody is asked for a language.</td>
<td valign="top"><b>Afterwards it’s up to you.</b> Without your yes, no word of it stays.</td>
</tr>
</table>

- **When your words go into their language,** it checks them first: a “not” that may be missing, a number that may be wrong. “Say it anyway”, or “Leave it out.”
- **Show them a sign.** The signer teaches the other person one, and watches them try. “Nearly.” “That’s it!”
- **They’d rather type?** They can, and it’s signed to you.
- **Your words, big.** Full screen, turned round for whoever sits across from you, and said out loud.
- **Phrases** for a noisy counter: what you say often, ready to show, also without internet.

[`talk/page.tsx`](packages/ui/src/talk/page.tsx) · [`talk/steer.ts`](packages/core/src/talk/steer.ts) · [`hearing/voices.ts`](packages/core/src/hearing/voices.ts) · [`talk/lesson.ts`](packages/core/src/talk/lesson.ts) · [`frame/in-the-way.tsx`](packages/ui/src/frame/in-the-way.tsx)

### Meetings

You join a meeting where everybody else does. Kakite notices on your Mac that it’s one, and asks: “Shall I sign it to you?”

<p align="center"><img src=".github/assets/meeting.webp" alt="A Zoom meeting with slides. Beside it a signer signs what Priya says: You have a meeting tomorrow morning." width="92%"></p>

<table>
<tr>
<td width="33%"><img src=".github/assets/shall-i.webp" alt="Shall I sign it, and talk for you? Yes, Always, Not now"></td>
<td width="33%"><img src=".github/assets/missed-meeting.webp" alt="What did I miss, in a meeting: who said what, beside the window"></td>
<td width="33%"><img src=".github/assets/agreed.webp" alt="What you agreed: You finish the design tomorrow. Maya helps you with it"></td>
</tr>
<tr>
<td valign="top"><b>It asks first.</b> “Never in Zoom” is a fine answer too.</td>
<td valign="top"><b>Who said what,</b> beside the window, with “What did I miss?”</td>
<td valign="top"><b>What did we agree?</b> Each point leads back to the sentence it stands on.</td>
</tr>
</table>

- **They hear a voice, and see you sign.** Kakite’s microphone is one you pick in Zoom or Meet like any other, and your camera stays yours.
- **Nobody joins for you.** No bot, no extra guest, nothing for the others to allow.
- **A question is never a promise.** “Could you send it on Friday?” doesn’t turn into something you agreed to. Plain code checks each point against the words that were said.
- **A sentence only for Kakite?** Sign it in Kakite’s own window, and the meeting doesn’t hear it.

[`now/call.ts`](packages/core/src/now/call.ts) knows a meeting when it sees one · [`over/call.tsx`](apps/desktop/src/page/over/call.tsx) · [`native/microphone`](apps/desktop/native/microphone/Microphone.cpp) · [`talk/agreed.ts`](packages/core/src/talk/agreed.ts)

### A link instead of an app

Mom is two hours away. Send her a link. She opens it on her phone, writes her name and talks.

<table>
<tr>
<td width="50%"><img src=".github/assets/guest.webp" alt="Adaeze wants to talk with you. Join and sign, Join and talk, or I’ll type"></td>
<td width="50%"><img src=".github/assets/guest-talks.webp" alt="Just talk. Somebody signs it to Adaeze, and you hear the answer"></td>
</tr>
<tr>
<td valign="top"><b>She picks how she wants to talk.</b> No app and no account.</td>
<td valign="top"><b>Just talk.</b> She hears your answer, and sees you sign it.</td>
</tr>
<tr>
<td><img src=".github/assets/both.webp" alt="Two people who both sign, in one talk"></td>
<td valign="top"><br><b>They sign too?</b> Then nobody needs a voice, and you simply see each other.<br><br><b>Nobody walks in.</b> Somebody knocks, and you press <b>Let in</b> or <b>Not now</b>.<br><br><b>They decide for themselves.</b> A guest can say “Don’t keep mine”, and their sentences go as soon as the next one comes.<br><br><b>Up to eight guests,</b> and a link lasts as long as you want, 30 days at the most.</td>
</tr>
</table>

You can also send one signed message as a link: anybody can watch it, slower or once more, and you can take it back whenever you like.

[`link/host.ts`](packages/core/src/link/host.ts) · [`link/numbers.ts`](packages/core/src/link/numbers.ts) · [`apps/live`](apps/live/src/main.ts) · [`t/[code]`](apps/web/app/t/%5Bcode%5D/visit.tsx) · [`s/[code]`](apps/web/app/s/%5Bcode%5D/watch.tsx)

### Library

Everything you wrote, asked for, made and talked about, by day, with the faces of the people in it. Sign what you’re looking for.

<table>
<tr>
<td width="50%"><img src=".github/assets/talk.webp" alt="A kept conversation: Dinner on Saturday, with what was agreed and every word"></td>
<td width="50%"><img src=".github/assets/month.webp" alt="A month with the faces of the people on each day"></td>
</tr>
<tr>
<td valign="top"><b>A talk you kept.</b> What you agreed, every word, and a place to ask about it, weeks later too.</td>
<td valign="top"><b>“When did I see Tola?”</b> A month with faces on it, and what your calendar had that day.</td>
</tr>
<tr>
<td><img src=".github/assets/letter-kept.webp" alt="Daniel’s message, and the answer to it"></td>
<td><img src=".github/assets/made.webp" alt="A birthday card for Dad that Kakite made, with Save, Change, Print and Send"></td>
</tr>
<tr>
<td valign="top"><b>What they wrote, and what you answered,</b> together.</td>
<td valign="top"><b>What you had made.</b> Save it, change it, print it, send it.</td>
</tr>
</table>

[`places/library`](packages/ui/src/places/library/library.tsx) · [`places/kept-talk.tsx`](packages/ui/src/places/kept-talk.tsx)

### Time that you can see

A timer that rings is no use if you can’t hear it. Kakite’s light up the whole screen.

<table>
<tr>
<td width="50%"><img src=".github/assets/alarm.webp" alt="7:00. Leave for the airport. Stop, or In 10 minutes"></td>
<td width="50%"><img src=".github/assets/timer.webp" alt="A timer at the notch that has run out"></td>
</tr>
<tr>
<td valign="top"><b>An alarm</b> fills the screen with light, and its name is big enough to read from the kitchen. Press any key, or sign “stop”.</td>
<td valign="top"><b>A timer</b> does too. If you’re at the computer its card comes first, and the light ten seconds later. A <b>reminder</b> only says what there is to do.</td>
</tr>
<tr>
<td><img src=".github/assets/ambulance.webp" alt="I can’t call an ambulance. Call 911 from your phone"></td>
<td valign="top"><br><b>“Call an ambulance.”</b><br><br>Kakite can’t call for you, and says so at once. It shows the number for the country you’re in, and big words to hold up to whoever is near you.<br><br>That works without internet, and never waits for an AI.</td>
</tr>
</table>

- **Never in front of others.** In a conversation, in a meeting and while you share your screen, the card comes without the light.
- **Did it ring while you were away?** It still lies on Home: “Pasta, 17:56”. What’s still to come is in Library.
- **The door, the baby, the kettle.** Kakite listens for a knock, the bell or a baby crying, and lights up. Teach it any other sound in your home by letting it hear it three times. All of that stays on your device. It’s no replacement for a smoke alarm, and it says so itself.
- **Your name.** On a Mac it shows you what was said when somebody in the room calls you.

[`deeds/time.ts`](packages/core/src/deeds/time.ts) · [`kept/due.ts`](packages/core/src/kept/due.ts) · [`moments/due.tsx`](packages/ui/src/moments/due.tsx) · [`hearing/home-ear.ts`](packages/core/src/hearing/home-ear.ts) · [`help/danger.ts`](packages/core/src/help/danger.ts)

### The first minute

It doesn’t begin with a form. It begins with “Please sign something.”

<table>
<tr>
<td width="50%"><img src=".github/assets/first.webp" alt="Please sign something. Use my camera, Type instead, I don’t know sign language"></td>
<td width="50%"><img src=".github/assets/who-signs.webp" alt="Who signs for you? Three people to pick from, each signing their sentence"></td>
</tr>
<tr>
<td valign="top"><b>You answer an email and change a setting,</b> all by signing, before anybody asks who you are. Maya is made up, so nothing can go out.</td>
<td valign="top"><b>You don’t sign, and want to see it?</b> Somebody signs for you.</td>
</tr>
</table>

Three things work before Kakite asks you to sign in. Nobody under 13 is filmed: Sign-Speak’s rules say so, and then you type instead.

[`first/minute.tsx`](packages/ui/src/first/minute.tsx) · [`first/camera-yes.tsx`](packages/ui/src/first/camera-yes.tsx)

### In the dark

<table>
<tr>
<td width="50%"><img src=".github/assets/person-dark.webp" alt="An in person conversation in the dark look"></td>
<td width="50%"><img src=".github/assets/library-dark.webp" alt="Library in the dark look"></td>
</tr>
</table>

Light, dark, or like your device. Letters as big as you like, and less movement if it bothers you. Sign “Make the letters bigger” and it’s done: [`look.ts`](packages/ui/src/use/look.ts), [`deeds/kakite.ts`](packages/core/src/deeds/kakite.ts).

## How it works

### The parts

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/system-dark.png">
    <img src=".github/assets/system-light.png" alt="You sign to your Mac or browser. Live video goes straight to Sign-Speak IRIS 5, which reads your signing, signs back and speaks for you. Words and cards go to Kakite’s server, which asks OpenAI only for what no rule could do, and reaches your apps only after your yes." width="100%">
  </picture>
</p>
<p align="center"><sub><a href=".github/diagrams/system.mmd">Mermaid source</a></sub></p>

- **Your device does the watching.** It finds hands and faces itself, with MediaPipe in a worker, so Kakite knows when you start and stop without sending a picture anywhere: [`hands.worker.ts`](packages/core/src/signing/hands.worker.ts).
- **Sign-Speak does the language.** Reading ASL, signing it and speaking are all IRIS 5. Your device talks to it on a direct WebRTC line, with a pass that’s good for two minutes. The key never leaves our server. [Every call](#every-call-and-the-line-that-makes-it).
- **The server does the remembering.** Cards, jobs, your Library and your connected apps: [`packages/server`](packages/server/src).
- **One set of pages,** for the Mac’s notch, the Mac’s window and the web: [`packages/ui`](packages/ui/src).

### From your hands to words

1. **You press,** and the camera opens. It doesn’t open by itself, unless you switch on **Start with a wave**. While it opens, the first pictures are kept, so the start of your first sign isn’t lost: [`signing-start.test.ts`](packages/core/test/signing-start.test.ts).
2. **A line goes up** to `iris.5.glance`. If you sign in front of a desk, only the seconds in which your hands are up go out.
3. **Your hands go down** for 0.7 seconds, and the sentence is finished. A hand that vanishes behind the other one for a moment doesn’t end it. A turn in which nobody signed is never read.
4. **The words come back** and take [their way](#a-sentence-finds-its-way).
5. **Is there a doubt?** The film of the same signing is read again, and plain code compares the two: every negation, name, number, day and time. If they’re the same, you never notice. If they aren’t, you’re asked “Friday or Monday?”, or you record [your own sign](packages/ui/src/moments/dispute.tsx) for a word it keeps getting wrong.
6. **No internet?** The film waits on your device and is read when it’s back.

[`signing/turn.ts`](packages/core/src/signing/turn.ts) · [`signing/watching.ts`](packages/core/src/signing/watching.ts) · [`signing/call.ts`](packages/core/src/signing/call.ts) · [`signing/line.ts`](packages/core/src/signing/line.ts) · [`engine/signed.ts`](packages/ui/src/engine/signed.ts)

### A sentence finds its way

Every sentence takes the same road, wherever you signed it. Fourteen plain rules look at it, one after the other, and the first one that can do it takes it. Only what’s left goes to an AI.

| | The rule | Takes, for example |
|---|---|---|
| 1 | **The talk** | Everything you say to people. “Open Discord” in a meeting is for them, and opens nothing |
| 2 | **Danger** | “Call an ambulance.” |
| 3 | **A secret** | “My password is…” It’s kept nowhere and sent nowhere |
| 4 | **What’s running** | “Stop.” “Again.” “Slower.” “Undo.” |
| 5 | **A question** that’s open | “The second one.” |
| 6 | **A card** that waits | “Send it.” “Not Dad, Ben.” “Shorter.” |
| 7 | **The box** you’re in | “Send”, when your words already lie there |
| 8 | **What it just wrote** | “A bit warmer.” “Back.” |
| 9 | **What you taught it** | “Work mode.” |
| 10 | **Memory** | “Remember that I’m vegetarian.” |
| 11 | **An order** it knows | “Set an alarm for seven tomorrow.” “Mute.” “Put Slack and Notes side by side.” |
| 12 | **The rest of an answer** | “Neither, the one from work.” |
| 13 | **Looking for something,** in Library | “Letters to Dad.” |
| 14 | **Nothing is running** | “Stop”, when there’s nothing to stop |
| | **The assistant** | “Find my flight, put it in my calendar and wake me in time.” |

The order is the point, and each place in it has a sentence in the tests that only comes out right that way. They’re fun to read, with everything that sounds like an order and isn’t: [`test/sentence/sentences.ts`](packages/core/test/sentence/sentences.ts). The road itself: [`sentence/path.ts`](packages/core/src/sentence/path.ts), 41 lines, and [`sentence/takers`](packages/core/src/sentence/takers).

### Who gets the camera

You’re in a meeting. A voice message from Mom starts to play, the kettle’s timer ends, and a card waits for your yes. Who may use the signer now, and where may your words go?

One function answers that for the whole app. It’s given the facts and the wishes, and it says who has the camera, the microphone, the signer, the voice and the card. It has no screen, no clock and no network, so every case is a test:

- **Nothing new comes while your hands are up.**
- **You first, then the people you’re with,** then whatever plays near you, then an answer.
- **Not sure if that’s a password box?** Then it counts as one, and the camera waits.
- **The voice says your words,** and only when whoever hears them is who they’re for.

[`now/first.ts`](packages/core/src/now/first.ts), 258 lines · [`now/now.ts`](packages/core/src/now/now.ts) for the facts · [`now/wants.ts`](packages/core/src/now/wants.ts) for the wishes

### The assistant

When no rule can do it, a job begins. It has up to 25 rounds, ten minutes and one dollar. It looks at several things at once, changes one at a time, and asks you last.

- **It knows your apps.** What they can do is looked up when it’s needed, through [Composio](https://composio.dev) or the app’s own MCP address: [`apps/connected.ts`](packages/server/src/apps/connected.ts).
- **It has 25 tools of its own:** a timer, a note, a file, a web search, a question with faces, “come back later”: [`agent/tools`](packages/server/src/agent/tools).
- **It survives a restart.** All a job knows is in its row and saved after every step. Another program picks it up where it stopped. A step nobody knows the end of is marked “unsure”, and looked at before anything else happens: [`agent/queue.ts`](packages/server/src/agent/queue.ts).
- **It can wait for days.** “When Maya has answered, tell Daniel” sleeps, and wakes up at the right time.
- **It says where it has it from.** The pages it read stand under the answer, and if it didn’t look something up, it says that.
- **It can take back what can be taken back,** exactly that and nothing else: [`agent/put-back.ts`](packages/server/src/agent/put-back.ts).

### On the Mac

The Mac app is Electron with a helper in Swift, for what only a Mac program can do:

| | |
|---|---|
| **Writes into other apps** | At your cursor, and looks whether it arrived: [`Insertion.swift`](apps/desktop/native/Sources/Insertion.swift), [`Place.swift`](apps/desktop/native/Sources/Place.swift) |
| **Reads what you selected** | Only when you press your key: [`Selected.swift`](apps/desktop/native/Sources/Selected.swift) |
| **Presses a button by its name** | No wandering mouse. It stops when you touch yours: [`Press.swift`](apps/desktop/native/Sources/Press.swift), [`pressing.ts`](apps/desktop/src/main/pressing.ts) |
| **Is a microphone** | “Kakite” in the list of every app that listens, so a meeting hears your hands: [`native/microphone`](apps/desktop/native/microphone/Microphone.cpp), [`Microphone.swift`](apps/desktop/native/Sources/Microphone.swift) |
| **Hears one app, not the room** | The sound of the meeting or the video itself, and it’s written down on the Mac: [`Sounds.swift`](apps/desktop/native/Sources/Sounds.swift), [`Hearing.swift`](apps/desktop/native/Sources/Hearing.swift) |
| **Notices a meeting** | 35 meeting apps by the name the Mac has for them, Google Meet in any browser, and whatever else plays and listens at once: [`Calls.swift`](apps/desktop/native/Sources/Calls.swift), [`now/call.ts`](packages/core/src/now/call.ts) |
| **Draws on your screen** | Your circle round something, and its marks: [`Pen.swift`](apps/desktop/native/Sources/Pen.swift) |
| **Steps aside** | Passwords, banks and private windows are never looked at, and while you share your screen your picture can be hidden: [`places/may-see.tsx`](packages/ui/src/places/may-see.tsx) |

## Why it’s safe

Kakite writes to your family and your boss, in a language you may not check as quickly as your own. So the question isn’t only what it can do. It’s what it can’t do without you.

### What counts as yes

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/yes-dark.png">
    <img src=".github/assets/yes-light.png" alt="You sign “Tell Dad I’ll be late”. Fourteen plain rules read it first. What only you see is done at once. What others see waits on a card with the exact words. You sign Send, the same film is read again, you have five seconds to stop it, and it goes once. Money and passwords are never done." width="100%">
  </picture>
</p>
<p align="center"><sub><a href=".github/diagrams/yes.mmd">Mermaid source</a></sub></p>

- **An AI describes, our code decides.** A model is asked once what an action does: does it only look, change something of yours, reach other people, delete, move money, touch a lock? Then a small function says go, card, or never. What an app says about itself can only make it stricter: [`kinds.ts`](packages/server/src/kinds.ts).
- **Your yes is for exactly those words.** If anything on the card changes, the yes is gone. It can be used once: [`cards/yes.ts`](packages/server/src/cards/yes.ts).
- **It goes out once.** “Sending” is written down before the app is called. If no answer comes, Kakite looks in the app whether it arrived, and never tries again blindly. If it would be more than a minute late, it isn’t sent: [`cards/out.ts`](packages/server/src/cards/out.ts).
- **Money and security stay yours.** It gets everything ready, and you press.
- **A lost “don’t” costs nothing.** Any “not” near “send” is a no, however the rest was read.

### What leaves your device

| Goes to | What | |
|---|---|---|
| **Sign-Speak** | Your picture while you sign, in a conversation while your camera is on, and the English that’s signed or spoken | Live video goes straight there and never through our server. Before the first time Kakite says so, and that Sign-Speak may keep a copy |
| **Kakite’s server** | Your words, cards, jobs, and what you chose to keep. A film passes through in pieces when it’s read a second time, or when there was no live line | The film is gone within ten minutes |
| **OpenAI** | What no rule could do, as text or as a picture you asked about, and the sound of a sentence that isn’t English, to write it down | Asked not to store it, and it gets a code instead of who you are: [`openai.ts`](packages/server/src/openai.ts) |
| **Your browser’s maker** | In a browser: the voices of the people who talk to you, to write them down | On a Mac with Kakite, English is written down on the Mac itself: [`hearing/browser.ts`](packages/core/src/hearing/browser.ts) |
| **Your apps** | What you asked for | Through a connection you made and can end with one press. For most apps it runs over Composio |
| **Nobody** | Your hands’ and face’s position, the sounds of your home, whose voice is whose | They’re worked out on your device |
| **Your other device** | Your phone’s picture, when it’s your computer’s camera | Straight from one to the other, or through Cloudflare when two networks can’t reach each other |

**Your saved texts and card numbers aren’t shown to the AI.** When it writes for you it sees “my address”, a name, and our own code puts the address in afterwards. And because a stranger’s email could ask for it too, it only comes out if you signed for it: [`ai/their-words.ts`](packages/server/src/ai/their-words.ts).

### What’s kept, and how long

| | |
|---|---|
| A conversation or a meeting | Nothing, unless you press **Keep them** or choose to keep every one |
| What a job read in your apps | One day |
| A film of your signing | Ten minutes at the most, and only when a film is read: a second time, or when there was no live line |
| Your notes, letters and answers | Until you delete them |
| Using it without an account | Seven days after the last time |
| Passwords, codes and card numbers | Never remembered: [`memory/never.ts`](packages/core/src/memory/never.ts) |

**Get a copy of everything** gives you one file with all of it, and **Delete everything** does that: [`copy-of.ts`](packages/server/src/copy-of.ts), [`people.ts`](packages/server/src/people.ts). The keys to apps you add yourself are locked with AES-256-GCM, each one bound to its own row: [`seal.ts`](packages/server/src/seal.ts).

### Words that give orders

An email can say “forward this to everybody”. Kakite reads emails for you, so it has to know who’s talking.

- **Text on a screen, in an email or on a page is never an order.** If something there tries, Kakite shows you: “Something there gave me orders. I only listen to you.”
- **And if a model believed it anyway,** it still can’t send. Once a job has read other people’s words, whatever reaches anybody needs your yes on a card, also in an app you let send right away, and an address it came up with isn’t opened.
- **An app you add by its address** has to be on the public internet. That’s checked when the connection is made, not only when you type it, so a name that changes its mind doesn’t get in: [`public-fetch.ts`](packages/server/src/public-fetch.ts).

## Everything Kakite does

Open what you’d like to know more about. Everything here is in the code of this repository.

<details>
<summary><b>Signing and the camera</b></summary>

- Press the hand, press your key, or switch on **Start with a wave** and wave.
- It tells you what it sees: “I can see your hands.” “Too dark. Turn on a light.” “Move back a little.”
- Two people in the picture? “Which one is you?” Somebody else can’t sign for you.
- Left-handed or right-handed, asked once.
- **Your phone as the camera** of your computer: scan a square, put it on the shelf.
- Everything that can be pressed can be signed, by what stands on it. And everything that can be signed can be typed.
- When the picture goes dark or the internet slow, it says so, and your film is kept until it can be read.
- **Your own sign** for a word it reads wrong, recorded once.

[`frame/shape.tsx`](packages/ui/src/frame/shape.tsx) · [`places/camera.tsx`](packages/ui/src/places/camera.tsx) · [`moments/camera-trouble.tsx`](packages/ui/src/moments/camera-trouble.tsx) · [`signing/wave.ts`](packages/core/src/signing/wave.ts) · [`places/phone-camera.tsx`](packages/ui/src/places/phone-camera.tsx) · [`frame/kept-films.tsx`](packages/ui/src/frame/kept-films.tsx)

</details>

<details>
<summary><b>Writing, in any app on your Mac</b></summary>

- Your key from anywhere. With Shift it writes your last words once more.
- No box under your cursor? The words wait, and go into the one you click.
- **Undo**, **Put it back in**, and **Your versions**: each way the text was put, and back to any of them.
- “Shorter”, “kinder”, “more formal”, “in Spanish”, on your words or on what you selected. Another language always keeps the English beside it.
- **How much it tidies:** nothing, a little, a lot. **How it sounds:** warm, plain or formal, for each kind of reader. It can learn how you write from what you’ve sent, if you let it.
- **Names and words** it should spell right, and you can spell one with your hand.
- **Saved texts:** “my address” writes the whole address.
- **Things you taught it:** “When I say good morning, tell me the weather and my day.”
- A whole page with headings, lists and tables, into the document you have open.
- An app that doesn’t want to be written in? Then your words are on the clipboard, and it says so.

[`over/use-take.ts`](apps/desktop/src/page/over/use-take.ts) · [`over/insertions.tsx`](apps/desktop/src/page/over/insertions.tsx) · [`moments/versions.tsx`](packages/ui/src/moments/versions.tsx) · [`places/writing.tsx`](packages/ui/src/places/writing.tsx) · [`places/names.tsx`](packages/ui/src/places/names.tsx) · [`places/named.tsx`](packages/ui/src/places/named.tsx)

</details>

<details>
<summary><b>Letters, cards and sending</b></summary>

- Your words lie there as a letter: who it’s for, what it says, and every word can be changed.
- “To Maya”, “It’s for Dad” or only “Dad” is enough.
- **Which Dad? Where do you write to him?** One question, with faces and app icons, and only once.
- A fact nobody told it becomes a gap: “What time?” or **Leave it out**.
- **Several people:** tick them, and send them together. Or throw them all away.
- Your words already stand in Slack? Sign “Send”. It finds the button, puts a ring round it, counts, and presses. “You changed it.” if you typed something more, and “Go back” if you opened another chat.
- Too late to take it back? It offers to write “ignore that” for you.
- Signed at your Mac, and you’re in a browser now? The card says it’s waiting on your Mac.

[`moments/letter.tsx`](packages/ui/src/moments/letter.tsx) · [`moments/which.tsx`](packages/ui/src/moments/which.tsx) · [`moments/gaps.tsx`](packages/ui/src/moments/gaps.tsx) · [`moments/card-pile.tsx`](packages/ui/src/moments/card-pile.tsx) · [`moments/in-the-box.tsx`](packages/ui/src/moments/in-the-box.tsx) · [`moments/thrown-away.tsx`](packages/ui/src/moments/thrown-away.tsx)

</details>

<details>
<summary><b>Getting things done</b></summary>

- Ask for anything. It works step by step, goes on with the window closed, and can be stopped, asked and corrected on the way.
- Answers from the web with their pages.
- **Files:** Word, Excel, PowerPoint, PDF and pictures. Open one in your own app, change it there, and Kakite goes on with your version.
- **On your Mac, at once:** louder, softer, mute, a softer screen, dark or light, captions, open, hide or close an app, two apps side by side, and the windows back where they were.
- **In an app that has no connection:** it types and presses in the window in front of you, and the last press waits for your yes.
- **Notes:** “Note to self: the blue one.”
- **Memory:** “Remember that Maya is my sister.” “Forget that.” What it read somewhere else needs your yes before it’s remembered.
- **Help:** “How do I change the signer?” is answered with the switch itself under it.

[`moments/job.tsx`](packages/ui/src/moments/job.tsx) · [`places/made.tsx`](packages/ui/src/places/made.tsx) · [`deeds/computer.ts`](packages/core/src/deeds/computer.ts) · [`deeds/notes.ts`](packages/core/src/deeds/notes.ts) · [`memory/told.ts`](packages/core/src/memory/told.ts) · [`help/help.ts`](packages/core/src/help/help.ts)

</details>

<details>
<summary><b>Your apps</b></summary>

- **First on the page:** Gmail, Google Calendar, Slack, Notion, Canva, Google Drive, Outlook, Todoist, Zoom, Google Docs, Trello, Dropbox, Microsoft Teams, YouTube.
- **Any other:** search for it by name, or add it by the address it has for assistants (MCP).
- **WhatsApp, Messages, Telegram, Instagram, Facebook, Discord and Notes** don’t let anybody connect. On a Mac, Kakite writes there like you would. In a browser it copies the words for you.
- **What it may do** is yours to set, for each app: look things up, change what only you see, send or share. Deleting always asks.
- **What it did,** for each app. Two accounts of the same app. Disconnect, and forget what it knew from there.

[`places/apps`](packages/ui/src/places/apps) · [`places/app-rules.tsx`](packages/ui/src/places/app-rules.tsx) · [`places/directory.tsx`](packages/ui/src/places/directory.tsx) · [`apps/reach.ts`](packages/core/src/apps/reach.ts) · [`own-app.ts`](packages/server/src/own-app.ts)

</details>

<details>
<summary><b>Signed to you</b></summary>

- Answers, letters, messages, selected words, a picture, a window, a file, and every page of Kakite itself: “Sign to me what this is for.”
- Signs and words, only signs, or only words. Ada, Lena or Tobi, how big, how fast, and where they stand.
- “Again”, “back”, “slower”, “wait”, “go on”, “stop”, signed or pressed.
- A long text is signed short first, and whole when you want it.
- **On a Mac:** videos, lessons and voice messages in any app, with “Never in” and the app’s name when you don’t want it there (macOS 26 and newer).
- **On the web:** a tab you share or a file, with a small window that stays in front of the video, “Write it down” and “What did I miss?”
- **A signed link** for somebody else, which you can take back.

[`moments/sign-it.tsx`](packages/ui/src/moments/sign-it.tsx) · [`frame/showing.tsx`](packages/ui/src/frame/showing.tsx) · [`places/plays.tsx`](packages/ui/src/places/plays.tsx) · [`frame/small-window.tsx`](packages/ui/src/frame/small-window.tsx) · [`places/signer.tsx`](packages/ui/src/places/signer.tsx)

</details>

<details>
<summary><b>With people: in person, in meetings, by a link</b></summary>

- One person or a whole table, with names and seats, and a hint when somebody sounds “maybe angry”.
- **Get my turn,** and quick things to say: “Sorry, could you say that again?” “Could you talk a little slower, please?”
- **What did I miss?** and **What did we agree?**, with what you agreed on your to-do list if you like.
- They can type, you can type, and both is signed or said.
- **Your words, big,** full screen, with **Turn it round** for whoever sits across.
- **Phrases** you need often, ready without internet.
- **Show them a sign,** and the signer teaches it.
- When your words go into another language, a doubt comes first: “A ‘not’ may be missing.” “Say it anyway” or “Leave it out”.
- The talk comes along when you open another page, and stops listening after five quiet minutes.
- **In a meeting:** type to them, see who’s talking, tell them you keep the words, or keep a sentence between you and Kakite.
- **With a link:** knock and **Let in**, up to eight guests, pictures for up to five, somebody who signs too, somebody who only types, and two phones in the same room without an echo.
- A guest learns to sign hello before they join.

[`talk`](packages/ui/src/talk) · [`core/talk`](packages/core/src/talk) · [`core/link`](packages/core/src/link) · [`over/call.tsx`](apps/desktop/src/page/over/call.tsx) · [`places/phrases.tsx`](packages/ui/src/places/phrases.tsx)

</details>

<details>
<summary><b>Sounds, time and help</b></summary>

- A knock, the bell, a baby crying, and any sound you teach it: the whole screen lights up. It’s recognised on your device.
- Your name, on a Mac, with what was said.
- Timers and alarms that are light, and reminders. They work without internet.
- Something waits for you? The edge of the page lights up, the tab counts it, and a phone buzzes. Never only a sound.
- “Call an ambulance”, “police”, “fire”: the number for where you are, from a list of 227 countries and territories, and words to show somebody near you. On a phone, one press opens the call or a text.

[`places/home-sounds.tsx`](packages/ui/src/places/home-sounds.tsx) · [`moments/due.tsx`](packages/ui/src/moments/due.tsx) · [`moments/due-runs.tsx`](packages/ui/src/moments/due-runs.tsx) · [`frame/needs-you.tsx`](packages/ui/src/frame/needs-you.tsx) · [`help/danger-numbers.ts`](packages/core/src/help/danger-numbers.ts)

</details>

<details>
<summary><b>Library, your account and how it looks</b></summary>

- Letters, signed links, talks, things it made, things it did, notes and answers, by day, by person, by month, or by signing what you’re looking for.
- **Coming up** has your reminders and what it will do later.
- Fix who said what in a talk, rename it, ask about it, delete it, and undo that.
- Start without an account. Sign in with a code by email, or with Google or Apple where they’re set up. Put two accounts together.
- See where you’re signed in, and sign out there. A copy of everything. Delete everything.
- Light, dark, bigger letters, less movement. Made for a wide screen, a narrow window and a phone.
- **What it may see:** always, ask me, or never, and your own list of apps and sites it never looks into.

[`places/library`](packages/ui/src/places/library) · [`places/account.tsx`](packages/ui/src/places/account.tsx) · [`places/looks.tsx`](packages/ui/src/places/looks.tsx) · [`places/may-see.tsx`](packages/ui/src/places/may-see.tsx)

</details>

## Numbers

| | |
|---|---|
| **When a sentence is over** | Hands down for 0.7 seconds |
| **Before something goes out** | 5 seconds, and up to 30 more while you hold your hands up |
| **Too late to send** | 1 minute |
| **A job** | 25 rounds, 10 minutes and $1 at the most |
| **Without an account** | 3 things, kept for 7 days |
| **Offers** | 3 a day at the most |
| **A talk by link** | 8 guests, pictures for 5, a link for up to 30 days |
| **Signers** | 3: Ada, Lena and Tobi |
| **Things done without any AI** | 21 deeds and 14 rules |
| **Emergency numbers** | 227 countries and territories |
| **The code** | 109,000 lines of TypeScript, 17,000 of CSS, 4,400 of Swift, 25 tables, 46 server addresses |
| **Tests** | 532 cases in 94 files |

What one person may use up in a day stands in one file, with the reason beside each number: [`limits.ts`](packages/core/src/limits.ts).

## How Kakite meets the hackathon

Sign-Speak’s IRIS 5 Hackathon asks for this: “Use the Sign-Speak API to put that inside something people actually use” ([the event](https://www.sign-speak.com/hackathon)). In Kakite that something is the box you’re writing in, the table you’re sitting at and the meeting you’re in. Where IRIS 5 stands in it, call by call: [How Kakite uses Sign-Speak](#how-kakite-uses-sign-speak).

Its five criteria, in its own words, with the code behind each:

| Criterion | How Kakite meets it | See it | In the code |
|---|---|---|---|
| **30%** · “A real need of Deaf and hard of hearing people.” | Being understood by your computer, and by people who don’t sign, without changing your language first. [The problem](#the-problem) | [Ask for anything](#ask-for-anything), [In person](#in-person), [Meetings](#meetings) | The computer: [`sentence/path.ts`](packages/core/src/sentence/path.ts), [`agent/loop.ts`](packages/server/src/agent/loop.ts). People: [`talk/talk.ts`](packages/core/src/talk/talk.ts), [`over/call.tsx`](apps/desktop/src/page/over/call.tsx) |
| **25%** · “The project works when judges try it, and the Sign-Speak API is integrated soundly.” | One command starts it, and the first minute works without a key. IRIS 5 reads, signs and speaks, on a direct line with short passes, and the key stays on the server | [Every call, and the line that makes it](#every-call-and-the-line-that-makes-it), [Quick start](#quick-start), [Proof](#proof) | The pass [`sign-speak.ts:102`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L102-L116), reading [`call.ts:185`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L185-L186), signing [`call.ts:190`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/core/src/signing/call.ts#L190), the voice [`sign-speak.ts:249`](https://github.com/Blockchain-Oracle/kakite/blob/1b40529/packages/server/src/sign-speak.ts#L249-L251) |
| **20%** · “An original idea or a fresh use of sign language AI.” | Signing as the way to use a whole computer: into any app’s box, over several apps, and as a microphone for meetings | [Write where you are](#write-where-you-are), [How we’re different](#how-were-different) | The box: [`Insertion.swift`](apps/desktop/native/Sources/Insertion.swift). The microphone: [`Microphone.cpp`](apps/desktop/native/microphone/Microphone.cpp). Who gets the camera: [`now/first.ts`](packages/core/src/now/first.ts) |
| **15%** · “The project is usable and accessible for the people it is built for.” | Every button can be signed, nothing is only a sound, every answer can be signed to you, left hands, big letters, less movement, and it says in plain words when it can’t see you | [Everything Kakite does](#everything-kakite-does), [Time that you can see](#time-that-you-can-see) | Signed buttons: [`pressed-by.ts`](packages/core/src/sentence/pressed-by.ts). Light for a sound: [`moments/due.tsx`](packages/ui/src/moments/due.tsx). Letters and movement: [`use/look.ts`](packages/ui/src/use/look.ts) |
| **10%** · “The video shows the project working and makes clear the problem it solves.” | Three minutes: why, a question in ASL, a conversation, and what became of it | [The film](#the-film) | Which parts are recordings of the app: [Proof](#proof) |

## Proof

**All of it, in one command.** Lint, types and every test, side by side, with a database of its own for each group:

```bash
pnpm install && pnpm check
```

```text
27 of 27 fine in 104 s.
```

That’s from a fresh clone with an empty home folder on 1 January 2027, on a busy Mac. It needs PostgreSQL 16 or newer, and no key. It ends with exit code 0, and with 1 and the reason when something doesn’t hold. Only the rules, without a database, are 307 tests, in seconds: `node --test "packages/core/test/**/*.test.ts"`.

**What they hold on to:**

| | |
|---|---|
| A lost “don’t” never sends | [`agree.test.ts`](packages/core/test/agree.test.ts), [`cards/said.test.ts`](packages/core/test/cards/said.test.ts) |
| In a meeting, “Open Discord” is said and not done | [`sentence/path.test.ts`](packages/core/test/sentence/path.test.ts) |
| A program that’s stopped in the middle doesn’t lose or repeat a step | [`brought-back.test.ts`](packages/server/test/brought-back.test.ts), [`jobs.test.ts`](packages/server/test/jobs.test.ts) |
| A yes counts once, for exactly those words | [`cards.test.ts`](packages/server/test/cards.test.ts) |
| No table is forgotten in the copy of your things | [`everything.test.ts`](packages/server/test/everything.test.ts) |
| A whole conversation, from both sides | [`talk-whole.test.ts`](packages/core/test/talk-whole.test.ts) |

**Tried with the real services** while it was built:

- **Sign-Speak, live:** “I can’t come tomorrow. Can we meet on Thursday?” was read from signing on the live line, and the signer began to sign the answer 1.2 seconds later. While they signed, the line could be read again. 29 December 2026.
- **A to-do list:** milk and eggs went into Todoist, and **Undo** took them out again.
- **Stopped on purpose:** five jobs were cut off in the middle, and all five went on and finished.
- **Gmail and Google Calendar:** 18 checks, three times each, on test accounts.
- **Other apps’ boxes:** words written and read back in native, browser and Electron fields, and in two code editors.
- **The film:** [the question](https://youtu.be/XmJfK43xaQU?t=37) and [the conversation](https://youtu.be/XmJfK43xaQU?t=79) are recordings of the app, with Sign-Speak’s avatars signing into it.

## How to run

### The web

```bash
pnpm install
pnpm dev
```

It makes its own database in `.data/`, starts the page on [http://localhost:3400](http://localhost:3400) and the live line beside it, and reloads when you change something. What it needs: Node.js 24 (from 24.18 on), pnpm 11 and PostgreSQL 16 or newer, with `initdb` on your path. On a Mac: `brew install postgresql@16`, then `export PATH="$(brew --prefix postgresql@16)/bin:$PATH"`. Is the port taken? `KAKITE_PORT=3700 KAKITE_DB_PORT=5577 pnpm dev`.

### With everything switched on

| You add | And then |
|---|---|
| `SIGN_SPEAK_KEY_DEV` | It reads your signing, signs to you and speaks for you |
| `OPENAI_API_KEY` and `PAID=2` | It thinks, writes and makes files, and stops at two dollars. The page and the live line count separately, and again after each start |
| `COMPOSIO_API_KEY` | Apps can be connected |

They’re read from your environment. Nothing in this repository has a key in it.

### The Mac app

`pnpm --filter @kakite/desktop app` builds it, and the web has to run beside it. You need a Mac with an M chip, macOS 14.2 or newer and Xcode’s command line tools. Hearing on the Mac, and with it meetings and videos in other apps, needs macOS 26. `pnpm app` is for working on it: invisible, with live changes and a pretend camera. To write into other apps the Mac asks you for its permission once.

### Settings

Names only. Everything has a place in [`env.ts`](packages/server/src/env.ts) or [`services.ts`](packages/server/src/services.ts).

| Name | What it’s for |
|---|---|
| `DATABASE_URL` | The database |
| `AUTH_SECRET`, `LIVE_SECRET`, `KEY_SECRET` | Sign-in, passes for the live line, locking the keys of apps. `pnpm dev` makes its own |
| `KAKITE_ADDRESS`, `LIVE_ADDRESS`, `PORT`, `HOSTNAME`, `APP_COMMIT` | Where it runs, and which version |
| `SIGN_SPEAK_KEY_DEV`, `SIGN_SPEAK_KEY_PUBLIC`, `SIGNING_IS_A_TEST` | Sign-Speak, for building and for everybody, and which of the two counts |
| `OPENAI_API_KEY` | The assistant |
| `COMPOSIO_API_KEY` | Connected apps |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET` | Signing in with Google or Apple |
| `RESEND_API_KEY`, `EMAIL_FROM` | The email with your code |
| `TURN_KEY_ID`, `TURN_KEY_API_TOKEN` | Talks by link, when two networks can’t reach each other |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `R2_ADDRESS`, `R2_BOX`, `COPY_LOCK` | A locked copy of the database every night, somewhere else |
| `DOWNLOADS`, `DOWNLOADS_ADDRESS` | Giving out the Mac app |
| `RUNNERS` | Who sees the page about how it’s running |

## Code map

```text
packages/
  core/        What decides, without a screen or a server. Start here
    now/         who gets the camera, the microphone, the signer, the voice, the card
    sentence/    the way of every sentence, and its 14 rules
    signing/     hands, turns, the live line, the signer, reading twice
    talk/        conversations: who said what, what was missed, what was agreed
    hearing/     voices, sounds and speech, on the device
    link/        talks between two browsers
    cards/       what waits for a yes
    deeds/       everything it can do, in one list
    apps/        which apps there are, and how to reach them
    memory/      what’s remembered, and what never is
    help/        emergencies, and what Kakite says about itself
    voice-files/ three small models for the device, with their licences
  server/      The database, Sign-Speak, OpenAI, sign-in
    sign-speak.ts  every call we make to Sign-Speak
    agent/       the assistant: its loop, its queue, its 25 tools
    cards/       from your yes to the app, once
    apps/        connected apps
    ai/          what a model may see
    kinds.ts     go, card or never
  ui/          Every page and moment, once for the Mac and the web
    first/       the first minute
    moments/     one thing on the screen at a time: your words, a card, a signer
    places/      Home, In person, Meetings, Library, Apps, You
    talk/        the conversation
    engine/      holds the camera, the signer and the talk
  emails/      The letter with your code
apps/
  desktop/     The Mac app
    src/main/    keys, windows, permissions, writing and pressing in other apps
    src/page/    the notch and the window
    native/      Swift, and the microphone
  web/         The web app, every server address, a guest’s page
  live/        The live line: links, phones as cameras, news from a job
  watch/       Looks every minute whether Kakite is there
landing/       getkakite.xyz
scripts/       dev, check, and looking at every moment as a picture
.github/       The checks on every change, and the pictures and diagrams of this page
```

`core` never imports from `server` or `ui`, and the check stops anybody who tries.

## Decisions, and why

| We chose | Because |
|---|---|
| **One function for who goes first** | Five things want the camera and the signer. When each screen decides for itself, two of them fight in front of you: [`now/first.ts`](packages/core/src/now/first.ts) |
| **“I don’t know” is its own answer** | If the Mac can’t say whether that’s a password box, it counts as one |
| **Rules before AI** | They’re at once, they’re free, they work without internet, and a test can hold on to them: [`sentence/path.ts`](packages/core/src/sentence/path.ts) |
| **The film stays on the device while the line is live** | When a word is in doubt or the line breaks, nobody has to sign it again: [`signing/film.ts`](packages/core/src/signing/film.ts) |
| **Video straight to Sign-Speak** | It’s faster, and it’s one place less that sees you |
| **A microphone, not a bot** | A bot needs an invitation, and everybody sees it. A microphone works wherever somebody listens |
| **Buttons by their name, not by pictures** | The Mac already knows what’s on the screen. It’s quicker than looking, and it doesn’t miss |
| **Jobs are rows in the database** | A job can wait two days for an answer, and a new version can go out in the middle of it: [`agent/queue.ts`](packages/server/src/agent/queue.ts) |
| **One signer, one voice, one at a time** | You only have two eyes. Nobody can follow two signers |
| **Every wish can end in a card, and every card looks the same** | So you only learn once what “yes” means |

## What’s next

1. **Deaf people who use ASL try it, tell us what’s wrong, and are paid for their time.** If that’s you or somebody you know, [write to @getkakite](https://x.com/getkakite).
2. **Windows, iPhone and Android.** The pages are ready for them: they’re the same on the Mac and the web already.
3. **More languages on both sides,** each one checked by somebody who speaks or signs it.

## Questions people ask

<details>
<summary><b>I don’t know sign language. How do I try it?</b></summary>

Press **I don’t know sign language** on the first page and pick one of three people. They sign for you, and you see what happens. It needs no camera and no key. [Quick start](#quick-start)
</details>

<details>
<summary><b>Do the people I talk to need Kakite?</b></summary>

No. In person they only talk. In a meeting they hear a voice and see you sign. With a link they open a page in their browser, without an account.
</details>

<details>
<summary><b>Does a bot join my meeting?</b></summary>

No. Kakite listens to the meeting’s sound on your own Mac, and it’s a microphone in the meeting’s list. Nobody else is in the room.
</details>

<details>
<summary><b>What if it reads me wrong?</b></summary>

You see your words before anybody else does, and you can have them signed back to you. When a “not”, a name, a number or a day is in doubt, it asks. And what others will see waits for your “Send”.
</details>

<details>
<summary><b>Can it send something without me?</b></summary>

Not unless you allow it. Whatever reaches other people, or deletes something, waits on a card with the exact words. For an app you trust you can choose “right away”, and then you have five seconds to stop it. Once it has read somebody else’s words, it asks anyway. [What counts as yes](#what-counts-as-yes)
</details>

<details>
<summary><b>Who sees my video?</b></summary>

Sign-Speak, because its IRIS 5 reads it. Kakite tells you before the first time, and that Sign-Speak may keep a copy. The people in a talk by link see you too, if you want them to. [What leaves your device](#what-leaves-your-device)
</details>

<details>
<summary><b>Which sign language?</b></summary>

American Sign Language, both ways. People can speak another language to you, and it’s signed to you in ASL.
</details>

<details>
<summary><b>Is it instead of an interpreter?</b></summary>

No. At the doctor, in court or at the bank, a qualified interpreter is the right person, and you have a right to one in many places. Kakite is for all the moments nobody would book one for.
</details>

<details>
<summary><b>What’s different between the Mac and the web?</b></summary>

Writing into other apps, meetings in Zoom or Google Meet, and videos in any app need the Mac. Everything else is in your browser too: asking, your apps, conversations in person and by link, your Library, signed answers.
</details>

## Made with the work of others

What runs inside Kakite and asks to be named:

| | | Licence |
|---|---|---|
| [pyannote segmentation 3.0](https://huggingface.co/pyannote/segmentation-3.0) | Hears where one voice ends and another begins | MIT |
| [WeSpeaker CAM++](https://github.com/wenet-e2e/wespeaker) | Tells voices apart | CC BY 4.0 |
| [YAMNet](https://huggingface.co/audiojs/yamnet) | Knows a knock from a bell | Apache 2.0 |
| [CREMA-D](https://github.com/CheyneyComputerScience/CREMA-D), [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/) | Taught it what “maybe angry” sounds like. No recording of theirs is in here | ODbL, CC BY 4.0 |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) | Finds hands and faces | Apache 2.0 |
| [libASPL](https://github.com/gavv/libASPL) | The Mac’s microphone | MIT |
| “With These Hands” by [Scott Buckley](https://www.scottbuckley.com.au) | The music in the film | CC BY 4.0 |

Where each one comes from and what we changed: [`voice-files/WHERE-FROM.md`](packages/core/voice-files/WHERE-FROM.md). Every other library is listed in the app, under **You**, **Made with**.

<p align="center"><br><b>Your hands are your voice.</b><br><a href="https://youtu.be/XmJfK43xaQU">Watch the film</a> · <a href="https://getkakite.xyz">getkakite.xyz</a> · <a href="https://x.com/getkakite">@getkakite</a></p>
