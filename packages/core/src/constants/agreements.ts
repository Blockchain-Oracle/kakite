const HEARD = ['The computer listens to people and writes what they say.', 'They can save the sound, and use it to teach their computer.'] as const
const OURS = ['We don’t save the sound.', 'The words stay on this device.'] as const
const FOR_A_MONTH = 'They can keep them for 30 days.'

/**
 * What someone agrees to before the camera or the sound goes on, the way she signs it: one list of short sentences for each
 * paragraph on screen, saying the same. Every sentence was read back by both readers before it was picked, because "their AI"
 * and "it is the law" came back as something else. Signed ahead of time, so watching it sends nothing to anyone.
 * Change a sentence and its film has to be made again: `node scripts/make-films.mjs`.
 */
export const AGREEMENTS = {
  camera: [
    ['A computer reads your video.', 'The company can save your video, and use it to teach their computer.'],
    ['Then another company fixes the English sentences.', 'Sometimes they also see old sentences that you saved.', 'They can save the English for 30 days.'],
    ['We keep your video for five minutes, then we delete it.', 'Your own copy stays on this device.'],
  ],
  sound: [
    HEARD,
    ['When the call is finished, another company writes notes for you.', FOR_A_MONTH],
    OURS,
    ['Please tell the other people first.', 'In some places, you have to.'],
  ],
  /** Captions for a video. Nobody in it has to be told. */
  video: [HEARD, ['If you ask for notes, another company writes them for you.', FOR_A_MONTH], OURS],
} as const
export type Agreement = keyof typeof AGREEMENTS

const sentences = (which: Agreement) => AGREEMENTS[which].flat()

type Lines = readonly (readonly string[])[]
/** Each sentence is on a line of its own, so none is ever cut in two. */
export const signedText = (lines: Lines) => lines.flat().join('\n')
/** The line on screen that a sentence says. */
export const lineAt = (lines: Lines, sentence: number) => lines.findIndex((_, i, all) => sentence < all.slice(0, i + 1).flat().length)

/** These come with the app itself, so they play with no internet too. */
const every = (['camera', 'sound', 'video'] as const).flatMap((which) => sentences(which).map((text, i) => ({ text, film: `/samples/agreements/${which}-${i}.mp4` })))
/** A sentence that's in two of them has one film. */
export const agreementFilms = every.filter(({ text }, i) => every.findIndex((one) => one.text === text) === i)
