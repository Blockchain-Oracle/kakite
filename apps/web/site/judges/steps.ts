import { pathTo } from '@app/core/constants/jobs'
import { MAC_RELEASE } from '@app/core/constants/mac-release'
import { CODE, sitePath } from '@app/core/constants/site'
import { tryPath } from '@app/core/i18n'

type Photo = { src: string; alt: string; width: number; height: number }
export type DemoStep = { id: string; name: string; body: string; press: string; href: string; photo: Photo; /** The same place with something of their own. */ other?: { press: string; href: string } }

const card = (name: string, height: number, alt: string): Photo => ({ src: `/docs/${name}-card.webp`, alt, width: 1248, height })
const phone = (name: string, alt: string): Photo => ({ src: `/docs/phone-${name}.webp`, alt, width: 640, height: 1280 })
const sign = tryPath('en')

/** Each one opens the real product, in the state it talks about. The first three still work when the writing model is down. */
export const DEMO_STEPS: readonly DemoStep[] = [
  {
    id: 'sentence',
    name: 'Sign a sentence, get good English',
    body: 'Sign-Speak’s avatar signs for you. It’s read live, then once more from the recording. The words a misread would hurt most stay marked.',
    press: 'Watch her sign it',
    href: `${sign}#example=thursday`,
    photo: phone('once', 'Someone signs. Under them: I can’t come tomorrow. Can we meet on Thursday? Read twice, same answer.'),
  },
  {
    id: 'letter',
    name: 'Have a letter signed to you',
    body: 'A letter about the water, one sentence at a time, with the English lit beside it. Pause her, or make her slower.',
    press: 'Read it to me',
    href: `${pathTo('en', 'read')}#example`,
    photo: phone('letter', 'Someone signs a letter. Under her, the sentence she’s on is lit, and days, times and don’t are bold.'),
  },
  {
    id: 'call',
    name: 'Follow a call and answer it',
    body: 'Someone is planning a trip with you. Their words appear as they speak. Sign your answer, and it’s written for the chat or said aloud. If you hear, turn your sound on.',
    press: 'Join the call',
    href: `${pathTo('en', 'calls')}#example`,
    photo: card('yes', 1512, 'A call with captions, and the signed answer: Yes, I will be there.'),
  },
  {
    id: 'task',
    name: 'Sign a task, get it done',
    body: 'A signed reminder becomes a card that says exactly what will happen, and when. No time was signed, so it asks. Nothing is added until you press.',
    press: 'Ask for it',
    href: `${sign}#example=doctor`,
    photo: card('doctor', 1192, 'Remind you to call the doctor on Monday, December 28, at what time? Three times to pick from, and a button: Save a calendar file.'),
  },
  {
    id: 'message',
    name: 'Answer a message',
    body: 'Sam wants to meet. Pick “Remind me about this” and see it take the day and the time from Sam’s message, because you never signed them.',
    press: 'Open Sam’s message',
    href: `${sign}#message`,
    photo: card('about', 1092, 'What Sam wrote, and under it: Remind you about meeting Sam on Monday, December 28 at 3:00 PM.'),
  },
  {
    id: 'video',
    name: 'Put English under a video',
    body: 'A short signed story. It’s cut where the hands rest, read, checked by a second reader, and yours to correct and save.',
    press: 'Open the video',
    href: `${pathTo('en', 'videos')}#example`,
    photo: card('doubt', 1516, 'The lines of a video, each with its time. One may be wrong, and under it is what the second reader saw.'),
  },
  {
    id: 'mac',
    name: 'Use it over your Mac apps',
    body: `It hangs from the camera, one key away. Sign, and the words land where your cursor was.${MAC_RELEASE ? '' : ' The Mac app is on its way: here’s how it looks.'}`,
    press: MAC_RELEASE ? 'Get it for your Mac' : 'See the Mac app',
    href: sitePath('en', 'download'),
    photo: { src: '/docs/mac-borrowed.webp', alt: 'Kakite hanging from the top of a Mac, with a button: Put it in Mail.', width: 1400, height: 943 },
  },
  {
    id: 'you',
    name: 'Now sign something yourself',
    body: 'If you know some ASL, sign to your own camera. If you don’t, any video of someone signing works too.',
    press: 'Sign it yourself',
    href: sign,
    photo: phone('sign', 'The same page on a phone, while it’s reading someone sign.'),
    other: { press: 'Choose a video', href: `${sign}#file` },
  },
]

type Use = { part: string; does: string; /** The steps that show it. */ seen: readonly string[]; at: string }
/** Where Sign-Speak's API is in the product. The docs have all of it. */
export const SIGN_SPEAK_USES: readonly Use[] = [
  { part: 'IRIS 5 Glance, live', does: 'Reads every sentence as it’s signed', seen: ['sentence'], at: 'packages/core/src/signing/live-call.ts' },
  { part: 'IRIS 5 Gaze, recordings', does: 'Reads each one again, and videos', seen: ['sentence', 'video'], at: 'apps/web/server/sign-speak.ts' },
  { part: 'Signing, as films and live', does: 'Signs letters and calls to you', seen: ['letter', 'call'], at: 'apps/web/server/films.ts' },
  { part: 'Speech to text and back', does: 'Captions a call and says your answer aloud', seen: ['call'], at: 'packages/core/src/calls/line.ts' },
  { part: 'Translation', does: 'Your sentence in another written language', seen: ['sentence'], at: 'apps/web/server/sign-speak.ts' },
  { part: 'Hint and feedback', does: 'Helps with your names, and “This was read wrong”', seen: ['you'], at: 'packages/core/src/signing/api.ts' },
]
export const codeAt = (path: string) => `${CODE}/blob/main/${path}`
