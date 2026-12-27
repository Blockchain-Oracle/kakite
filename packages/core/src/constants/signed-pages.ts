import { AGREEMENTS } from './agreements.ts'

const [reads, , keeps] = AGREEMENTS.camera
const checks = ['This can make mistakes.', 'Look at the words before you send them.'] as const

/**
 * The short version of each page about us, the way she signs it: one list of sentences for each line on screen, saying the same.
 * Every sentence was read back by both readers before it was picked ("we have no ads" came back as "we have no coronavirus").
 * No names, days or numbers in here: the avatar gets those wrong.
 * Change a sentence and its film has to be made again: `node scripts/make-films.mjs`.
 */
export const SIGNED_PAGES = {
  privacy: [reads, keeps, ['You can delete all your videos and words here.', 'The company that reads your videos can keep a copy.', 'If you want that company to delete its copy, ask them.'], ['We do not sell anything here.', 'We do not watch what you do on the internet.']],
  terms: [
    checks,
    ['Do not use it for an emergency.', 'Do not use it for health, the police, the court or money.'],
    ['It never sends anything by itself.', 'Nothing is sent until you press send.'],
    ['This website is free for everyone.', 'Every person can use it for some time each day.'],
  ],
  accessibility: [
    ['You can use everything with only your keyboard.'],
    ['You never need to hear anything.'],
    ['You can make all the text on the page bigger.'],
    ['If something does not work for you, please tell us.'],
  ],
  far: [['Sit back, so I can see your face and both hands.']],
  light: [['Put the light in front of you, not behind you.']],
  height: [['Put the camera as high as your eyes.']],
  done: [['When you are finished, put your hands down.']],
  check: [checks],
  lost: [['This page is not here.']],
  broken: [['Something is not working.', 'Please try again.']],
} as const satisfies Record<string, readonly (readonly string[])[]>
export type SignedPage = keyof typeof SIGNED_PAGES

const theirs = new Set<string>([...reads, ...keeps])
const every = (Object.keys(SIGNED_PAGES) as SignedPage[]).flatMap((page) =>
  SIGNED_PAGES[page].flatMap((line, i) => line.map((text, j) => ({ text, film: `/samples/pages/${page}-${i}-${j}.mp4` }))),
)
/** The sentences the camera's agreement doesn't already have, each once. */
export const pageFilms = every.filter(({ text }, i) => !theirs.has(text) && every.findIndex((one) => one.text === text) === i)
