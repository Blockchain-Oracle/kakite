// Writes down what's worth knowing later, in a few short lines, for the memory on the person's own device. Nothing is logged or kept here.
import 'server-only'
import { zodTextFormat } from 'openai/helpers/zod'
import * as z from 'zod'
import { NOTES_TIMEOUT_MS } from '@app/core/constants/calls'
import { KEEP_MAX_TOKENS, KEEP_TIMEOUT_MS, LONGEST_LINE, MOST_FROM_CALL, MOST_NEW_LINES } from '@app/core/constants/memory'
import { MIND_EFFORT, MOST_THINGS } from '@app/core/constants/mind'
import { WRITING_MODEL } from '@app/core/constants/writing'
import { type KeepRequest, type NewLine, type ToKeep, toKeep } from '@app/core/memory/contract'
import { checkWritten } from '@app/core/mind/facts'
import { SigningError } from '@app/core/signing/contract'
import { asText, OUTSIDE, plain } from './front'
import { asOurs, openai } from './openai'
import { clockAndDays } from './planner'
import { numbered } from './remembered'

const RULES = `You keep the notebook of a Deaf person. Something just happened on their computer: they answered somebody, had something done, or read something. Write down what will be worth knowing days or weeks from now. Usually that's one line.

${OUTSIDE}

In every line "you" is this person, and everyone else goes by name. Write plain, short, complete sentences, at most twenty words. Always in English.
Never write "today", "tomorrow", "yesterday" or "tonight": the line is read on another day. Write "Friday, January 1", from the list of days you're given.

"moment": what happened and how it ended: "Sam asked to move Thursday's meeting to Friday, January 1 at 3. You said 4 is better." If it was only read: "Your landlord wrote that the water goes off on Tuesday, December 29." Null if nothing happened that anyone would ask about later, such as a greeting or a thank you.

"lines": what lasts longer than that moment. Often none, at most ${MOST_NEW_LINES}. Only what is said there, never what you suppose.
"person": who somebody is to them, or another name they go by: "Sam is your manager."
"promise": something somebody said they will do. It starts with what is to be done: "Send Ada the file." "by" is "you" if this person will do it, "them" if somebody else will: "Send you the notes." A question, a wish or an offer nobody took isn't a promise.
"date": something that is now settled for a day: "Meet Sam about the plan." Not something that was only suggested.
"fact": something lasting about them or somebody they know: an address, what somebody can't eat, the name of a doctor. Not news, not an opinion.
"manner": only if they changed the words that were proposed before sending them, and the change shows how they like to write to this person: "Short, no greeting." Never what the message was about.

For each line:
"said": "you" if it's in what they sent or had done, "them" if it's only in somebody else's words.
"who": the people it's about, by the names you see. Never the person themselves.
"by": only for a promise, otherwise null.
"day" and "time": only if the line is for a day. A date from the list you're given, and a 24-hour time. Otherwise null.
"replaces": the number of a line you were given that this one brings up to date, such as a meeting that moved. Otherwise null. Never write a line that's there already.

"finished": the numbers of promises you were given that are kept now, because it says so.

Never write down a password, a code, a PIN, a card or bank number, or anything that was asked to be kept secret.`

const CALL_RULES = `This time it was a whole call or conversation they followed in captions, and it's over now. THEM is everybody else, who the captions can't tell apart. YOU is this person, who signed or typed their answers. A machine wrote the captions, so a word may be wrong: leave out what only makes sense if you guess.
Who said something: if exactly one name is given for who was in it, THEM is that person, so use the name. Otherwise write "they", or a name only where somebody in the call says it themselves or is spoken to by it.
"moment": what it was about and what came of it, in one or two sentences: "You talked with Sam about the trip to Berlin. You both go from Monday, January 4 to Wednesday, January 6."
"promise": also what THEM asked YOU to do and YOU did not refuse, with "by" as "you" and "said" as "them", and what YOU agreed to do, with "said" as "you". And what THEM said they would do, with "by" as "them". This is what matters most later: miss none.
At most ${MOST_FROM_CALL} lines. Leave out small talk, and anything that was settled and over within the call.`

const line = z.object({
  kind: z.enum(['person', 'promise', 'date', 'fact', 'manner']),
  text: z.string(),
  who: z.array(z.string()),
  said: z.enum(['you', 'them']),
  by: z.enum(['you', 'them']).nullable(),
  day: z.string().nullable(),
  time: z.string().nullable(),
  replaces: z.number().nullable(),
})
const answer = z.object({
  moment: z.object({ text: z.string(), who: z.array(z.string()) }).nullable(),
  lines: z.array(line),
  finished: z.array(z.number()),
})
const format = zodTextFormat(answer, 'notebook')

/** Read on another day, these would be wrong. */
const RELATIVE = /\b(?:today|tomorrow|yesterday|tonight)\b/i
const SECRET = /\b(?:pass(?:word|code|phrase)|pin(?: (?:code|number))?|cvv|cvc|(?:security|verification|login|one-time|access) code)\b/i
/** The shortest card number in use has fifteen digits. Phone numbers stop before that. */
const MOST_DIGITS = 14
const isSecret = (text: string) => SECRET.test(text) || (text.match(/\d(?:[ -]?\d)+/g) ?? []).some((run) => run.replaceAll(/\D/g, '').length > MOST_DIGITS)

const callAsText = ({ lines, title, who }: NonNullable<KeepRequest['talk']>) =>
  [
    'The call:',
    ...(title ? [`In their calendar it is called: ${plain(title)}`] : []),
    `Who was in it: ${who.length > 0 ? plain(who.join(', ')) : 'nobody said'}`,
    `<<<\n${lines.map(({ by, text }) => `${by === 'you' ? 'YOU' : 'THEM'}: ${plain(text)}`).join('\n')}\n>>>`,
  ].join('\n')

export async function whatToKeep({ said = '', proposed, did = '', front, talk, known, now }: KeepRequest): Promise<ToKeep> {
  const spoken = (by: 'you' | 'them') => talk?.lines.filter((one) => one.by === by).map(({ text }) => text) ?? []
  const theirs = [said, did, ...spoken('you')].filter((text) => text.trim()).join('\n')
  const around = [front?.title, front?.text, front?.selected, talk?.title, ...(talk?.who ?? []), ...spoken('them')].filter(Boolean).join('\n')
  if (!theirs && !around) return { lines: [], finished: [] }
  const before = numbered(known, now)
  const days = clockAndDays(now)
  const response = await openai()
    .responses.parse(
      {
        model: WRITING_MODEL,
        store: false,
        max_output_tokens: KEEP_MAX_TOKENS,
        reasoning: { effort: MIND_EFFORT },
        input: [
          { role: 'developer', content: RULES },
          ...(talk ? [{ role: 'developer' as const, content: CALL_RULES }] : []),
          { role: 'developer', content: days },
          { role: 'user', content: `In the notebook already:\n${before.text}` },
          ...(front ? [{ role: 'user' as const, content: asText(front) }] : []),
          ...(talk ? [{ role: 'user' as const, content: callAsText(talk) }] : []),
          ...(said ? [{ role: 'user' as const, content: `They sent: ${said}` }] : []),
          ...(proposed ? [{ role: 'user' as const, content: `Before they changed it, it said: ${proposed}` }] : []),
          ...(did ? [{ role: 'user' as const, content: `They had this done: ${did}` }] : []),
        ],
        text: { format },
      },
      { timeout: talk ? NOTES_TIMEOUT_MS : KEEP_TIMEOUT_MS },
    )
    .catch((cause: unknown) => {
      throw asOurs('keeping')(cause)
    })
  const kept = response.output_parsed
  if (response.status !== 'completed' || !kept) throw new SigningError('unknown')

  /** Nothing gets into the notebook that nobody said. A name, a day or a number from nowhere loses the line. */
  const isTrue = (text: string) => {
    if (!text.trim() || text.length > LONGEST_LINE || RELATIVE.test(text) || isSecret(text)) return false
    const { added, check } = checkWritten(withoutDates(text, days), { signed: theirs, front: around, remembered: before.sources })
    return added.length === 0 && check.length === 0
  }
  /** Something in it stands only in somebody else's words. */
  const isBorrowed = (text: string) => checkWritten(text, { signed: theirs, front: around }).borrowed.length > 0
  const lines = kept.lines.flatMap((one): NewLine[] => {
    if (one.kind !== 'manner' && !isTrue(one.text)) return []
    if (one.kind === 'manner' && (!proposed || isSecret(one.text))) return []
    const isTheirs = one.kind !== 'manner' && isBorrowed(one.text)
    return [{ kind: one.kind, text: one.text.trim(), who: one.who, said: isTheirs || !theirs ? 'them' : one.said, by: one.kind === 'promise' ? (one.by ?? undefined) : undefined, day: one.day ?? undefined, time: one.day ? (one.time ?? undefined) : undefined, replaces: one.replaces === null ? undefined : before.idOf(one.replaces) }]
  })
  const { moment } = kept
  const first: NewLine[] = moment && isTrue(moment.text) ? [{ kind: 'moment', text: moment.text.trim(), who: moment.who, said: theirs && !(talk && isBorrowed(moment.text)) ? 'you' : 'them' }] : []
  const checked = toKeep.safeParse({ lines: [...first, ...lines.slice(0, talk ? MOST_FROM_CALL : MOST_NEW_LINES)], finished: kept.finished.flatMap((number) => before.idOf(number) ?? []).slice(0, MOST_THINGS) })
  if (!checked.success) throw new SigningError('unknown')
  return checked.data
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DATE = new RegExp(String.raw`(?:(\w+day),? )?(${MONTHS.join('|')}) (\d{1,2})(?:,? (\d{4}))?`, 'g')
/** A date that's on the list we wrote out, with its own weekday, is right by itself. Any other has to have been said. */
const withoutDates = (text: string, days: string) =>
  text.replaceAll(DATE, (all: string, weekday: string | undefined, month: string, day: string, year: string | undefined) => {
    const ending = `-${String(MONTHS.indexOf(month) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`
    const listed = days.split('\n').find((one) => new RegExp(String.raw`${year ?? String.raw`\d{4}`}${ending}`).test(one))
    return listed && (!weekday || listed.startsWith(weekday)) ? '' : all
  })
