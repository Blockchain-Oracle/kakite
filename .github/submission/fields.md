# The entry form, field by field

Text to paste, in the form's own order. Counts are checked with `node .github/submission/count.mjs`.

## Project name (100)

Kakite

## Short description (300)

Sign it once, roughly, and your computer writes it in good English, or does it. For Deaf people who would rather sign than write English. It knows what you’re answering, works in every app on a Mac, on the web and on a phone, and reads every sentence twice with IRIS 5.

## What problem does it solve, and who is it for? (1000)

Every email, form and chat asks for written English. For many Deaf people whose first language is ASL, English is a second language, learned from paper and never heard.

So some borrow someone else’s. A daughter who has spelled for her parent since she was ten. A paid proofreader, who can take two days. Or a chatbot, which wants written English too: in a study with 80 Deaf and hard of hearing people, 44% of those who used AI found prompts hard to write.

Hearing people got a way round the keyboard: they talk. Kakite gives signers one. Press a key, sign, press again, and the sentence is where you were typing. It sees the message you’re answering, so “yes, I can come” becomes “Yes, I can come tomorrow at 3.” Ask for a reminder and it’s ready to add. It also signs letters to you, puts English under your signed videos, and captions a call you can answer in ASL. Nothing is sent and no task is done until you press.

## Which parts are new? (1000)

All of it. The first commit is from December 24, 2026, and there was no earlier project. We built the web app, the phone version, the Mac app with its Swift part, the server and the docs during the Submission Period. The open-source libraries and models we use are listed with their licenses on the site’s Credits page and in the README.

## Working prototype (500)

Live, free, no account: https://kakite.84.46.247.92.sslip.io/demo

Eight steps, each opening the real product. You don’t need to know how to sign and you don’t need a camera: press “I don’t sign, show me”. To sign yourself: https://kakite.84.46.247.92.sslip.io/try

Your own link with a bigger daily share, so other visitors can’t use it up: [the judges’ link goes here on the day]

## Demo video (500)

[YouTube link, once it is filmed]

## How is Sign-Speak's technology integrated? (1000)

IRIS 5 reads every sentence twice, and our code compares the two.

- Real time (WebRTC, client secrets): iris.5.glance, with iris.5.glimpse drafts, reads live. The same line gives asr.1 captions on calls and the live avatar.
- POST /v1/sign/translations: iris.5.gaze reads the recording of each sentence again. iris.5.glance takes over if the live line is slow or full. Both read videos too, cut where the hands rest.
- POST /v1/sign/generations: slg.3.md signs letters and answers to the user.
- POST /v1/audio/speech says a signed answer aloud on a call.
- POST /v1/text/translations puts a sentence into another language.
- hint carries the user’s own names. POST /v1/feedback sends a misread, only when they press. GET /v1/usage protects the judges’ share.

If “not”, a number, a day or a name differs between the two readings, the user sees both and picks. OpenAI tidies the English and plans tasks; our code checks that it changed no fact.

## Technical verification (1000)

Public repository and hosted demo.

- Code: https://github.com/Blockchain-Oracle/kakite. The README links each claim to the file that does it.
- Demo: https://kakite.84.46.247.92.sslip.io/demo. Each step names the file behind it.
- Docs, with measured speeds and what it can’t do yet: https://kakite.84.46.247.92.sslip.io/docs. As one text file for an AI reviewer: https://kakite.84.46.247.92.sslip.io/llms-full.txt

To check without keys: clone it, then “pnpm install” and “pnpm check” run lint, types and 138 tests. Start with packages/core/src/signing/compare.ts (the two readings), packages/core/src/signing/turn.ts (live line and fallback) and apps/web/server/sign-speak.ts (every call to your API).

## Code repository link (500)

https://github.com/Blockchain-Oracle/kakite

## What worked well? (500)

One API for reading, signing, speech and translation, over one connection: a call can hear, sign and read an answer at once. iris.5.glance answered 1.7 seconds after we stopped, the middle of 41 turns. Client secrets kept our key off the page. Idempotency keys made retries safe.

## What should we improve? (500)

Confidence doesn’t warn you: a wrong name came back 99% sure, so we read everything twice. Names stay the weak spot, and hint didn’t fix one in our test. Early drafts were often about something else, so we don’t show them. The avatar kept every fact in one of five sentences when read back. Two live places for an account is tight for a public demo.
