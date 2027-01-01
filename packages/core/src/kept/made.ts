// Something Kakite made, right after it's there: there are a few to pick from, something is missing in it, or it's only to look at and to change. Read from the file itself, so nobody has to think about it.
import { choicesOf, type MadeFile } from './file.ts'
import { makingIn } from './how-far.ts'
import { didOf, failedIn, newestOf, type Job } from './job.ts'
import { wentWrong } from './job-line.ts'
import { cutOf } from './parts.ts'
import { shortly } from './thing.ts'

export type MadeNow = {
  /** `pick`: they haven't said which one yet. `missing`: something stands open in it. */ is:
    | 'pick'
    | 'missing'
    | 'there'
  of: MadeFile[]
}

type Its = Pick<Job, 'stands' | 'steps' | 'since' | 'file'>
/** Nothing, when it did more than that: then each thing has its own line, and this is one of them. */
export function madeNow(job: Its, all: MadeFile[]): MadeNow | undefined {
  const steps = newestOf(job),
    [step, ...more] = didOf({ steps })
  if (!step?.files?.length || more.length || failedIn({ steps }).length) return undefined
  // Taken back, so the one it was changed from is there again.
  const before = step.stands === 'undone' && all.find(({ id, gone }) => !gone && id === job.file)
  if (before) return { is: 'there', of: [before] }
  // It's there already, and only the last sentence about it is still being written.
  const isReady = job.stands === 'going' && !steps.some(({ stands }) => stands === 'doing')
  if (step.stands !== 'done' || (job.stands !== 'done' && !isReady)) return undefined
  const its = all.filter(({ id, gone }) => !gone && step.files!.includes(id)),
    picked = its.find((one) => one.picked),
    one = picked ?? (its.length === 1 ? its[0] : undefined)
  if (one) return one.open.length && isReady ? undefined : { is: one.open.length ? 'missing' : 'there', of: [one] }
  // One for each aunt isn't a choice: they're all meant.
  return its.length > 1 && choicesOf(its[0]!, its).length === its.length
    ? { is: 'pick', of: its.toSorted((a, b) => a.number! - b.number!) }
    : undefined
}

/** The one they want to be different, for as long as the new one isn't there. Nothing, once it does something else with it. */
export const changingNow = (job: Its, all: MadeFile[]) =>
  job.stands === 'going' && job.file && !didOf({ steps: newestOf(job) }).length
    ? all.find(({ id, gone }) => !gone && id === job.file)
    : undefined

/** In a list, or beside the notch: the thing itself has a name, once it's there or being made. Until then it's the first thing they asked for. */
export const nameOfJob = (job: Job, all: MadeFile[]) =>
  makingIn(job)?.name ?? madeNow(job, all)?.of[0]?.name ?? shortly(cutOf(job.asked)[0]!.replace(/,$/, ''))

/** It lies there and is ready: what it's called, and what they'd do with it. */
export function readyAs(job: Job, all: MadeFile[]) {
  const name = nameOfJob(job, all),
    made = madeNow(job, all)?.is
  if (made === 'pick') return `${name}: pick one`
  if (made === 'missing') return `${name}: something is missing`
  return `${name}: ${job.stands === 'stuck' ? 'it didn’t work' : wentWrong(job) ? 'it didn’t all work' : 'done'}`
}

/* ---------- what's missing in it ---------- */

/** By what it's called in there: "the time", "where it is". What's asked beside it, and how they could say it. */
const MISSING: [called: RegExp, asks: string, like?: string][] = [
  [/\b(?:time|hour|when it (?:starts|begins|ends)|o.clock)\b/i, 'When?', 'At ten.'],
  [/\b(?:day|date|when)\b/i, 'Which day?', 'On Saturday.'],
  [/\b(?:price|cost|amount|how much|fee|budget)\b/i, 'How much?', 'Ten dollars.'],
  [/\b(?:number of|how many)\b/i, 'How many?', 'Twenty.'],
  [/\b(?:phone|number|email)\b/i, 'Which one?'],
  [/\b(?:place|address|street|city|where|location|room)\b/i, 'Where?', 'At my place.'],
  [/\b(?:who|person|sender|signature)\b/i, 'Who?'],
  [/\bname\b/i, 'Which name?'],
]
const missing = (called: string) => MISSING.find(([is]) => is.test(called))
export const asksFor = (called: string) => missing(called)?.[1] ?? 'Type it'
export const likeThat = (called: string) => missing(called)?.[2]

const listed = (all: string[]) => [all.slice(0, -1).join(', '), all.at(-1)].filter(Boolean).join(' and '),
  /** Its own sentence about it says it best, when there is one: "I don't know when it starts." */
  OWN = /(?:^|[.!?]\s+)(I don[’']t know [^.!?]{3,60}\.)/
export const saysMissing = (open: string[], says = '') =>
  OWN.exec(says)?.[1]?.replace("'", '’') ?? `I don’t know ${listed(open)}.`

/** What they typed beside it. With several open it says which is which. */
export const fillsIn = (open: string[], typed: string[]) => {
  const all = open.flatMap((called, i) => (typed[i]?.trim() ? [{ called, is: typed[i].trim() }] : []))
  return open.length === 1
    ? (all[0]?.is ?? '')
    : all.map(({ called, is }) => `${called.charAt(0).toUpperCase()}${called.slice(1)}: ${is}.`).join(' ')
}

/* ---------- what they could change ---------- */

const TO_READ = new Set(['docx', 'doc', 'odt', 'rtf', 'txt', 'md']),
  TO_COUNT = new Set(['xlsx', 'xls', 'csv', 'ods'])
/** One thing to say about it, and another one after they've changed it. */
export const changeLike = ({ kind, before }: Pick<MadeFile, 'kind' | 'before'>) =>
  TO_READ.has(kind)
    ? before
      ? 'Make the letters bigger.'
      : 'Make it shorter.'
    : TO_COUNT.has(kind)
      ? before
        ? 'Put the newest first.'
        : 'Add a total.'
      : before
        ? 'Add a bird.'
        : 'Make it blue.'
