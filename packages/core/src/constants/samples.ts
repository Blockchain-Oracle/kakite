// Sentences for people who don't sign. Sign-Speak's avatar signs each one, and both readers read each one right before it went in.
export const SAMPLES = [
  { id: 'thursday', asked: 'I can’t come tomorrow. Can we meet on Thursday?' },
  { id: 'doctor', asked: 'Remind me to call the doctor tomorrow.' },
  { id: 'mom', asked: 'Tell my mom I’ll be home for dinner.' },
  { id: 'recipe', asked: 'What can I make for dinner?' },
  { id: 'lunch', asked: 'Add lunch with my friend on Thursday to my calendar.' },
  { id: 'work', asked: 'Tell my boss I’m working from home tomorrow.' },
  { id: 'answer', asked: 'No, I can’t see your screen.' },
  { id: 'late', asked: 'I’m running late. Please start without me.' },
] as const
/** Answers to the example letter, for someone who has just had it read to them. */
export const LETTER_SAMPLES = [
  { id: 'water', asked: 'What time does the water come back on?' },
  { id: 'there', asked: 'Yes, I will be there.' },
] as const
/** Someone wants something, for anyone with nothing of their own to answer. */
export const MESSAGE = 'Sam: Hi! Can we meet tomorrow at 3? Dana is coming too.'
/** The first one only makes sense beside the message: the day, the time and who's coming are all in there. */
export const MESSAGE_SAMPLES = [{ id: 'about', asked: 'Remind me about this.' }, SAMPLES[0], LETTER_SAMPLES[1]] as const
const ALL = [...SAMPLES, ...LETTER_SAMPLES, MESSAGE_SAMPLES[0]]
export type Sample = (typeof ALL)[number]

/** On the page at first: something to write, to remember, to send and to find out. "Another example" goes on to the rest. */
export const FIRST_SAMPLES = SAMPLES.slice(0, 4)

export type SampleId = (typeof ALL)[number]['id']

export const isSample = (id: string): id is SampleId => ALL.some((sample) => sample.id === id)
export const askedOf = (id: string) => ALL.find((sample) => sample.id === id)?.asked
/** Beside a letter or a message, an answer to it is followed by another answer to it. */
export const sampleAfter = (id: string, list: readonly Sample[] = SAMPLES): SampleId => list[(list.findIndex((sample) => sample.id === id) + 1) % list.length]?.id ?? 'thursday'

/** The film the reader gets: a whole picture, as a camera gives. */
export const sampleClip = (id: string) => `/samples/${id}.mp4`
/** The same film with a see-through background, to stand in the page. */
export const SIGNER = { still: '/signers/you.webp', rest: '/signers/you-rest.mp4', film: (id: string) => `/signers/${id}.mp4` } as const
