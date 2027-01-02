// "Sunday. All three can.": what the answers to one question say together. Only what a rule is sure of is said, and otherwise only that they've answered. Their own words stand under it, so nobody has to believe it.
import type { Asked } from '../day/asked.ts'
import { thingWith } from '../day/into-calendar.ts'
import { timeIn } from '../day/in-letter.ts'
import { answersInvite } from '../day/invite-answers.ts'
import { dayAs } from '../day/says.ts'
import { asksWhichDay, daysIn, isAboutDays, partAsked, sentencesIn, type Days } from '../day/which-day.ts'
import type { At } from '../deeds/deed.ts'
import { capital } from '../memory/until.ts'
import { wordsFor } from '../number-words.ts'
import type { Message } from './thread.ts'

/** One of those who were asked. Without `said` nobody knows yet what they say. */
export type Theirs = { name: string; hasAnswered: boolean; said?: readonly Message[] | undefined }
export type Together = {
  says: string
  /** When it is, and what it's called in a calendar. Only when that's certain. */ put?: { title: string; asked: Asked }
  /** Another day goes as well. */ instead?: string
}
type Question = { words: string; about?: string | undefined; at: string }

const many = (n: number) => wordsFor(n),
  /** "All three", "Both" */
  allOf = (n: number) => (n === 2 ? 'Both' : `All ${many(n)}`),
  /** "Two of three" */
  someOf = (n: number, of: number) => capital(`${many(n)} of ${many(of)}`)

/** `day`: they'd rather have that one of those that go. */
export function togetherIn(question: Question, all: readonly Theirs[], here: At, day?: string): Together {
  const n = all.length,
    have = all.filter(({ hasAnswered }) => hasAnswered).length
  if (!have) return { says: 'Nobody has answered yet.' }
  if (have < n) return { says: `${someOf(have, n)} answered.` }
  const plain = { says: `${allOf(n)} answered.` },
    // Somebody's words can't be read right now.
    said = all.flatMap(({ name, said: its }) => (its?.length ? [{ name, said: its }] : []))
  if (said.length < n) return plain
  return (asksWhichDay(question.words) ? whichDay : yesOrNo)(question, said, here, day) ?? plain
}
type Said = { name: string; said: readonly Message[] }

function whichDay(question: Question, all: readonly Said[], here: At, wants?: string): Together | undefined {
  const n = all.length,
    each = all.flatMap(({ name, said }) => {
      const days = daysIn(said, question, here)
      return days?.can ? [{ name, days }] : []
    })
  // Somebody only said when they can't, or it isn't certain. Then nobody else's answer is enough.
  if (each.length < n) return undefined
  const could = [...new Set(each.flatMap(({ days }) => (Array.isArray(days.can) ? days.can : [])))].toSorted(),
    who = (day: string) => each.filter(({ days }) => canOn(days, day)),
    part = partAsked(question.words)
  if (!could.length && each.every(({ days }) => days.can === 'any'))
    // "Any day but Saturday", twice: there's no day in that to name.
    return each.some(({ days }) => days.not.length)
      ? undefined
      : { says: `Any ${part ?? 'day'} is good for ${n === 2 ? 'both' : `all ${many(n)}`}.` }
  const most = Math.max(0, ...could.map((day) => who(day).length)),
    best = could.filter((day) => who(day).length === most)
  if (most < 2) return { says: `No ${part ?? 'day'} works for everybody.` }
  const day = wants && best.includes(wants) ? wants : best[0]!,
    other = best[(best.indexOf(day) + 1) % best.length]!,
    asked: Asked = { day, ...(part && { part }) }
  return {
    says: `${dayAs(day, here)}. ${most === n ? allOf(n) : someOf(most, n)} can.`,
    put: {
      title: thingWith(
        question.words,
        who(day).map(({ name }) => name),
      ),
      asked,
    },
    ...(other !== day && { instead: other }),
  }
}
const canOn = ({ can, not }: Days, day: string) => (can === 'any' ? !not.includes(day) : Boolean(can?.includes(day)))

/** "Can you come on Sunday at seven?" */
function yesOrNo(question: Question, all: readonly Said[], here: At): Together | undefined {
  // "Pizza or pasta?" isn't answered by a yes.
  if (/\bor\b/i.test(question.words)) return undefined
  const each = all.map(({ name, said }) => ({ name, says: saysIn(said) }))
  if (!each.every(({ says }) => says)) return undefined
  const [yes, no] = (['yes', 'no'] as const).map((it) => each.filter(({ says }) => says === it)),
    n = all.length,
    asked = timeIn(question, here)
  return {
    says:
      yes!.length && no!.length
        ? `${capital(many(yes!.length))} said yes, ${many(no!.length)} said no.`
        : `${allOf(n)} said ${yes!.length ? 'yes' : 'no'}.`,
    ...(yes!.length &&
      asked && {
        put: {
          title: thingWith(
            question.words,
            yes!.map(({ name }) => name),
          ),
          asked,
        },
      }),
  }
}
/** "Yes! I'll bring wine." is a yes. "Yes, if I'm back by then." isn't one anybody may count on. */
function saysIn(said: readonly Message[]): 'yes' | 'no' | undefined {
  const all = said.flatMap(({ words }) => sentencesIn(words)).map((one) => ({ one, is: answersInvite(one) })),
    found = new Set(all.flatMap(({ is }) => (is ? [is] : []))),
    [its] = found
  if (found.size !== 1 || (its !== 'yes' && its !== 'no')) return undefined
  return all.every(({ one, is }) => is || (!isAboutDays(one) && !/\b(?:but|though)\b/i.test(one))) ? its : undefined
}
