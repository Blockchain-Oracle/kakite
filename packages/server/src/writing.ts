// From what was signed to the English that was meant. The rules were tried on sentences with traps: context/tools/brain/write.mjs. Change them only with that.
import { Fault } from '@kakite/core/faults'
import { factsChanged, namesChanged } from '@kakite/core/signing/compare'
import type { Tidy } from '@kakite/core/ways'
import { WRITTEN_WITHIN_MS, type ToWrite, type Written } from '@kakite/core/writing'
import { z } from 'zod'
import { giveBack, take, type Asker } from './limits.ts'
import { ask, atMost } from './openai.ts'
import { known } from './people.ts'

const WRITER = 'gpt-6.2-sol'
/** For its thinking, and for a greeting and an ending. The letter itself comes on top, and is never more than one token for each letter signed. */
const ROOM_TO_THINK = 2_000
/** When it changed a fact, it's told which, and asked once more. */
const TRIES = 2

const RULES = `You write English for a Deaf person who signs to Kakite instead of typing. A computer read their signing, and hands you rough English. Sign language has its own grammar, so this is translating, not correcting. A good interpreter keeps the meaning, the mood and the names, and drops the false starts.

First decide what it is:
"words": the words themselves, to be kept or read by somebody else. A message, a question to somebody, a note, a list, a thought. This is the usual case. "Call me tonight" and "Can you send me the photos?" are words for somebody else.
"write": they tell you to write something for them. "Tell my boss formally I can't come." "Write my landlord about the tap." "Reply that I'm late."
"last": they want the last thing they signed or wrote typed once more, here. "The same thing here too." "Type my last one again." "Put that here as well." Only when nothing new is said: "Tell Sam the same thing" and "Same time tomorrow?" are words.
"more": they want something else of you: an answer, a reminder, something looked up, opened, played, booked, bought or sent. "Remind me tomorrow to call the bank." "What does itinerary mean?"

Then write "text".
For "words", say what they meant in clear, natural English, in their own voice.
For "write", write the whole thing, finished and ready to send, as if they had written it: from them, to the person it's for, with the greeting and the ending such a text has. With no name for them, it ends on its last sentence, because "Best," and then nothing looks unfinished. Use only what they gave you. If something is missing, write around it: no gaps to fill in, no brackets, no made-up reason, date, name or promise.
For "last" and "more", tidy their words the same way. Don't answer and don't do it.

Always:
- Keep every fact: who did what to whom, names and their spelling, numbers, amounts, dates, times, places. Every "not", "no" and "never" that says how things are has to survive.
- Never add a fact, a reason, a feeling, thanks, an apology or a promise they didn't sign.
- When they change their mind ("Tuesday, no, Friday", "at two, sorry, three", "the big one, wait, the small one"), keep only what they ended on. Put what they took back under "took_back", word for word. "It's not Monday, it's Tuesday" is not a change of mind: it tells somebody two things.
- A question stays a question. Anger stays anger, and joy stays joy.
- If a part is odd or cut off, keep what's there and copy that part from your text to "look". Don't guess the right word.
- The shape follows what it is. Three or more things in a row, such as things to buy or do, go on lines of their own, each starting with "- ", with a line above them if they said what the list is. Steps or points they number go on lines starting with "1. ", "2. ". Two things stay in the sentence. One sentence stays one sentence.
- Plain, everyday words. No dashes between parts of a sentence.
HOW_MUCH`

const HOW_MUCH: Record<Exclude<Tidy, 'nothing'>, string> = {
  little: '- For "words": change as little as you can. What is already good English stays exactly as it is.',
  lot: '- For "words": make it smooth. Join and split sentences so that one leads to the next, and pick better words. About as long as it was, and never warmer, surer or more formal than they were.',
}

const Answer = z.strictObject({
  is: z.enum(['words', 'write', 'last', 'more']),
  took_back: z.array(z.string()),
  text: z.string(),
  look: z.array(z.string()),
})

type Answer = z.infer<typeof Answer>

/** It was told to leave the facts alone. Whether it did isn't taken on trust. */
function checked(signed: string, { is, text, took_back: back }: Answer) {
  const given = back.join(' '), taken = given.toLowerCase(), takenFacts = factsChanged(given, '').lost
  const isKept = (fact: string) => !back.length || !(fact === 'not' || taken.includes(fact.toLowerCase()) || takenFacts.includes(fact))
  const facts = factsChanged(signed, text), names = namesChanged(signed, text)
  const lost = facts.lost.filter(isKept)
  // "Reply to Monday's email that I can't come": the day was for us. It's said, and doesn't stop the letter.
  const left = is === 'write' ? lost.filter((fact) => fact !== 'not') : []
  return { wrong: [...facts.added, ...lost.filter((fact) => !left.includes(fact)), ...(is === 'write' ? [] : names.lost.filter(isKept))], left, newNames: names.added }
}

const again = (wrong: string[]) => `\nYour last try changed this, which they didn't: ${wrong.join(', ')}. Keep to what was signed.`

export async function write(who: Asker & { name?: string }, { words, tidy }: ToWrite): Promise<Written> {
  const much = tidy ?? (await known(who.id)).ways.tidy
  const rules = RULES.replace('HOW_MUCH', HOW_MUCH[much === 'nothing' ? 'little' : much])
  const asked = `${who.name ? `Their name, for the end of a letter: ${who.name}\n` : ''}They signed: ${words}`
  const most = ROOM_TO_THINK + words.length
  const signal = AbortSignal.timeout(WRITTEN_WITHIN_MS)
  // Counted under a name of its own each time, because each time is paid for.
  const id = await take(who, 'thinking', TRIES * atMost(WRITER, rules.length + asked.length, most), { least: 1 })
  let micros = 0

  const attempt = async (triesLeft: number, hint = ''): Promise<Written> => {
    const got = await ask({ model: WRITER, rules, asked: asked + hint, answer: Answer, name: 'written', person: who.id, most, signal, cost: (cost) => { micros += cost } })
    const { is, text, look } = got
    // With "nothing", only what they asked to have written is written.
    if (is !== 'write' && much === 'nothing') return { is, words, look: [], left: [] }
    const { wrong, left, newNames } = checked(words, got)
    if (text.trim() && !wrong.length) return { is, words: text.trim(), look: [...look.filter((part) => text.includes(part)), ...newNames], left }
    if (triesLeft > 1) return attempt(triesLeft - 1, again(wrong))
    throw new Fault('not-written')
  }
  try {
    return await attempt(TRIES)
  } finally {
    await giveBack(id, who.id, micros, micros)
  }
}
