/** What a call's sound can come from: another tab or window, the microphone, this Mac, or our own example. */
export const SOUNDS = ['share', 'mic', 'mac', 'example'] as const
export type SoundFrom = (typeof SOUNDS)[number]
/** What they choose from. A video is heard the same way as a call, but nobody in it is waiting for an answer. */
export type Way = SoundFrom | 'watch'

/** It asks them a question and waits. What comes after is played once they've answered. */
export const EXAMPLE_CALL = { asks: '/samples/call.mp3', thanks: '/samples/call-end.mp3' } as const
/** Our own example that fits as an answer to it. */
export const EXAMPLE_ANSWER = 'there'

/** How long nobody talks before we say so. */
export const QUIET_AFTER_MS = 8_000
/** Forgotten, most likely. It holds a line that somebody else could use. */
export const QUIET_ENDS_IT_MS = 10 * 60_000
/** A video that was paused or is over. */
export const WATCHING_ENDS_AFTER_MS = 3 * 60_000
/** No sound of any kind since the start: something is set up wrong. */
export const NO_SOUND_AFTER_MS = 12_000
/** Quieter than this is a room, not a voice. */
export const A_VOICE = 0.18

/** A line that drops comes back by itself, a little later each time. */
export const COME_BACK_AFTER_MS = [0, 1_000, 3_000, 6_000, 12_000] as const
/** Two sentences further apart than this start a new paragraph. */
export const NEW_PARAGRAPH_MS = 2_500
export const SHARE_COUNTED_EVERY_MS = 20_000
export const CALL_SAVED_AFTER_MS = 1_500

/** Who speaks for them. Only how it sounds, never who they are. */
export const VOICES = ['higher', 'lower'] as const
export type Voice = (typeof VOICES)[number]

/** Our voice waits this long for them to finish a sentence before it talks. */
export const LET_THEM_FINISH_MS = 2_500
/** One answer, said aloud. */
export const MOST_TO_SAY = 1_000
/** About an hour and a half of talk. */
export const MOST_FOR_NOTES = 100_000
/** Less than this can't be summed up without making things up. */
export const LEAST_FOR_NOTES_WORDS = 25
export const NOTES_TIMEOUT_MS = 45_000

/** "Sign this part" goes back over the last sentences until there's this much of it. */
export const PART_BACK_WORDS = 25
/** From a sentence they pressed it goes on until there's this much, because "Yes, exactly." by itself says nothing. */
export const PART_ON_WORDS = 10
/** Somebody stopped for this long, so what came before is another part. */
export const PART_ENDS_MS = 10_000

/** What an answer in a call is read with: about the last minute and a half. */
export const TALK_IN_FRONT_LETTERS = 1_600
/** What a day or a promise is looked up for: what they're saying now. */
export const TALK_NOW_LETTERS = 420
/** How long the calendar may take to say what the call is about. Nobody waits longer for their captions. */
export const ABOUT_CALL_MS = 500
/** Calls that couldn't be remembered when they ended are tried again for this long. */
export const CALL_TOLD_FOR_DAYS = 14
export const MOST_CALLS_AT_ONCE = 3
