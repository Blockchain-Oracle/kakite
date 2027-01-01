// What Kakite knows about itself. One place, for the answer to "How do I change the signer?" and for the pages with help. Only what's really built stands in here.
import { SIGN_TO_SEND } from '../cards/card.ts'

/** Parts of "You" that can lie right under an answer, with their switches. */
export const HELP_PARTS = [
  'signer',
  'camera',
  'key',
  'writing',
  'sounds',
  'languages',
  'look',
  'sees',
  'words',
  'texts',
  'tricks',
  'account',
] as const
export type HelpId = (typeof HELP_PARTS)[number]
type Help = { name: string; says: string }

export const HELP: Record<HelpId, Help> = {
  signer: {
    name: 'The signer',
    says: 'Who signs to you: Ada, Lena or Tobi. A computer makes them, from Sign-Speak, in American Sign Language. Here you also change how fast they sign, how big they are, and where they stand. You can have answers in signs and words, only signs, or only words. While they sign you can say "again", "slower" or "stop", or just lift your hands.',
  },
  camera: {
    name: 'Your camera',
    says: 'Which camera sees you, and whether you sign with your right or left hand. You can start with a wave, and then the camera stays on for that. Your phone can be the camera of your computer: open "Use this phone as my computer’s camera", and point it at the square.',
  },
  key: {
    name: 'Your key',
    says: 'Only on a computer with the Kakite app. The keys that start me over any app. With Shift, they type your last words again. Here you pick other keys, or let me find free ones, and say if I may put my words into the box you are in.',
  },
  writing: {
    name: 'How I write',
    says: 'How much I tidy what you sign: nothing, a little, or a lot. Ways of writing you gave a name. Whether I may learn from messages you sent, so an answer sounds like you. Which voice says your voice messages. It is never your own voice.',
  },
  sounds: {
    name: 'Sounds and calls',
    says: 'Which sounds at home I tell you about: a knock, the bell, a baby, your name on a Mac, and any sound you teach me. Never count on me for a smoke alarm. On a Mac also: whether I sign calls and what plays by myself, and the apps I stay out of.',
  },
  languages: {
    name: 'Languages',
    says: 'The languages I write in. You sign in American Sign Language, which is the only one I can read so far. You can type in any language. When I write in another language, the English stays under it, so you know what it says.',
  },
  look: { name: 'How it looks', says: 'Light, dark, or like your device. Bigger letters. Less movement.' },
  sees: {
    name: 'What I may see',
    says: 'What I may look at: what is in front of you, and what is in the apps you connected. The apps and websites I never look into. You can add your own. Whether I offer answers by myself when you press your key.',
  },
  words: {
    name: 'Names and words',
    says: 'Names and words I should spell right, like the names of your family. You can spell one with your hand.',
  },
  texts: {
    name: 'Saved texts',
    says: 'Texts you use often, like your address, each under a name. Sign the name, and I put the text in.',
  },
  tricks: {
    name: 'Things you taught me',
    says: 'Things you taught me under a name. You sign: when I say good morning, tell me the weather and my day. From then on, good morning does that.',
  },
  account: {
    name: 'Account',
    says: 'Signing in with your email. Where you are signed in. A copy of everything I keep, and deleting everything. What Sign-Speak keeps of your video stays with them.',
  },
}

/** What doesn't have a page with switches of its own. */
export const HELP_BESIDES: Help[] = [
  {
    name: 'Signing',
    says: 'Press the hand, or your key on a computer, and sign. When your hands go down I know you are done. You can always type instead. I read American Sign Language, for people of 13 and up. Sign-Speak reads your video, and may keep a copy to learn from.',
  },
  {
    name: 'Writing for you',
    says: `Sign what you mean, and I write it. "Shorter", "more polite" or "in Spanish" changes it. What is for somebody else waits, and nothing leaves before you say so. ${SIGN_TO_SEND}, or press Send.`,
  },
  {
    name: 'Select, then sign',
    says: 'Select words in any app and sign what should happen with them, or ask what they mean. In a browser you can give me a picture, and I can draw on it.',
  },
  {
    name: 'Doing things',
    says: 'Ask for anything: a timer, a letter, slides, something in an app of yours. In "Apps" you connect them. What only you see I do at once, and you can take it back. What others will see waits for your yes.',
  },
  {
    name: 'Having things signed to you',
    says: 'Any words can be signed to you: what you selected, a message, a page, my answers. Say "sign this to me". Long ones are made short first. You can give somebody a link to it, and take it back in Library.',
  },
  {
    name: 'Talking with somebody',
    says: 'In "Talk". Somebody in front of you just talks: it is signed to you, and what you sign is said out loud. It works with several people too, each with a name and a colour. "With a link" lets somebody far away talk with you in any browser, with no app and no account: up to five people see each other, and nobody comes in without your yes.',
  },
  {
    name: 'Calls',
    says: 'With the app on a Mac: when you are in a call, in any app, I sign what they say beside it, and I speak for you when you sign. On the web you can send a link to talk instead.',
  },
  {
    name: 'After a talk',
    says: 'When a talk or a call is over, I ask if you want to keep the words. Without your yes nothing stays. What you keep lies in Library.',
  },
  {
    name: 'Out with your phone',
    says: 'In "Talk", "Phrases": what you often need, ready to show big and to be said out loud. In a talk you can also show somebody how to sign something.',
  },
  {
    name: 'Videos and voice messages',
    says: 'With the app on a Mac, a video or a voice message is signed by itself when somebody talks in it. On the web, open "Talk", "Videos", and pick a tab or a file. Songs are left alone.',
  },
  {
    name: 'Library',
    says: 'Everything you signed, asked for and had made lies there, and every answer. Open a talk and go on in it, also weeks later. You can delete each one.',
  },
  {
    name: 'An emergency',
    says: 'Sign or type "call an ambulance", "the police" or "fire". The number and what to show them come at once, also with no internet. I can’t call for you, and I can’t say what an illness is.',
  },
  {
    name: 'What I can’t do yet',
    says: 'Call somebody on the phone for you, sign what other apps on a phone play, and remember things about you by myself. That is being built.',
  },
]
export const helpFor = (about: string) =>
  about in HELP ? [HELP[about as HelpId]] : [...HELP_BESIDES, ...Object.values(HELP)]
