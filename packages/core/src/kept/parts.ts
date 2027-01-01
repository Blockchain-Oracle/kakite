// "Tell him I’ll come, and put dinner in my calendar." Which parts a sentence has, and what became of each. Plain rules: whoever does it never says which part a step is for, and where it isn't sure the sentence stays whole.
import { askedNow, didOf, failedIn, isOpen, newestOf, type Job, type Step } from './job.ts'

/** `left`: it never came to that one. `said`: nothing was done for it, so the answer is what came of it. */
export type PartIs = 'waits' | 'now' | 'did' | 'left' | 'said'
export type Part = {
  /** As they said it, with its "and". */ words: string
  is: PartIs
  steps: Step[]
}

/* ---------- where one order ends and the next begins ---------- */

/** These are orders wherever they stand. */
const ORDERS =
    'put|tell|send|find|write|open|make|add|remind|ask|move|cancel|look|search|buy|turn|draw|create|delete|remove|take|save|share|reply|invite|schedule|let|get|give|read|close|pause|start|stop|pick|choose|rename|copy|translate|sort|clean|wake|pay|bring|keep|forget|remember|help|do|say|see|sign',
  /** These are things too: "a book", "the order". So they only count with something after them that an order has. */
  THINGS_TOO =
    'set|book|call|text|email|mail|message|note|order|plan|print|show|answer|check|change|play|post|mark|watch|file|list|track|name|pin',
  AFTER_IT =
    'a|an|the|my|me|him|her|them|it|this|that|these|us|our|your|his|their|all|every|everyone|everybody|up|for|to|if|when|what|where|who|how'
/** An order begins here. A name has a capital: "call Mum". */
const BEGINS = new RegExp(
  String.raw`^(?:(?:please|also|then|just) )*(?:(?:${ORDERS})\b|(?:${THINGS_TOO}) (?:(?:${AFTER_IT})\b|\p{Lu}))`,
  'u',
)
/** Between two orders. What's in the group goes with the next one. */
const BETWEEN = /([,;.!?]?)\s+((?:and then|and also|and|then|also)\s+)?/g
/** What they want somebody to know can have an "and" of its own: "Tell Maya to buy bread and call me." */
const TELLS = /^(?:(?:and|then|also|please) )*(?:tell|ask|write|say|text|message|email|mail|remind|let|answer|reply)\b/i
/** More of them than this is a list, and no sentence to follow line by line. */
const MOST_PARTS = 5

export function cutOf(asked: string): string[] {
  const whole = asked.trim().replaceAll(/\s+/g, ' '),
    parts: string[] = []
  let from = 0
  for (const { index, 0: gap, 1: mark = '', 2: and = '' } of whole.matchAll(BETWEEN)) {
    if (!mark && !and) continue
    const rest = whole.slice(index + gap.length),
      order = mark === '.' || mark === '!' || mark === '?' ? rest.charAt(0).toLowerCase() + rest.slice(1) : rest
    if (!BEGINS.test(order) || (!mark && TELLS.test(whole.slice(from, index)))) continue
    parts.push(whole.slice(from, index + mark.length))
    from = index + gap.length - and.length
  }
  parts.push(whole.slice(from))
  return parts.length > MOST_PARTS ? [whole] : parts
}

/* ---------- which step is for which part ---------- */

const LOOKS =
    /^(?:(?:and|then|also|please) )*(?:find|look|search|check|show|see|read|get|what|where|when|who|how|is|are|tell me)\b/i,
  EMPTY = new Set(
    'a an and also at for from i in into is it its me my of on our please so that the their them then this to up us we with you your him her his ill im'.split(
      ' ',
    ),
  ),
  /** What one thing is called, by them and by whoever does it. */ SAME = [
    ['wake', 'alarm'],
    ['remind', 'reminder'],
    ['minutes', 'timer'],
    ['write', 'message', 'text', 'tell'],
    ['mail', 'email', 'gmail', 'outlook'],
    ['meeting', 'event', 'calendar'],
    ['list', 'todo', 'task'],
  ]
/** Long enough that "invite" and "invitation" are the same word, and "call" and "calendar" aren't. */
const STEM = 5
const wordsIn = (said: string) => {
  const its = said
    .toLowerCase()
    .replaceAll(/[’']/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((one) => one && !EMPTY.has(one))
  return new Set([...its, ...SAME.flatMap((all) => (all.some((one) => its.includes(one)) ? all : []))].map(stem))
}
const stem = (word: string) => word.slice(0, STEM)
const inCommon = (step: Step, words: Set<string>) =>
  [...wordsIn([step.says, step.source, step.app].filter(Boolean).join(' '))].filter((one) => words.has(one)).length

/** What stands there for it, beside what it only looked at: also what didn't work, and a card they threw away. */
const changesIn = (steps: Step[]) => {
  const all = new Set([...didOf({ steps }), ...failedIn({ steps }), ...steps.filter(({ dropped }) => dropped)])
  return steps.filter((step) => all.has(step))
}

/** So many sentences of it, each with what was done for it. Always at least one. */
export function partsOf(job: Pick<Job, 'asked' | 'talked' | 'steps' | 'since' | 'stands' | 'isBig'>): Part[] {
  const said = cutOf(askedNow(job)),
    words = said.map(wordsIn),
    its: Step[][] = said.map(() => []),
    steps = newestOf(job),
    changes = changesIn(steps)
  let last = -1
  for (const step of changes) {
    const all = words.map((one) => inCommon(step, one)),
      most = Math.max(...all),
      isSure = most > 0 && all.filter((one) => one === most).length === 1,
      next = its.findIndex((one, i) => i > last && !one.length && !LOOKS.test(said[i]!)),
      at = isSure ? all.indexOf(most) : next >= 0 ? next : Math.max(last, 0)
    its[at]!.push(step)
    last = at
  }
  // Something it only had to find: it's found once it goes on with the next one.
  if (said.length > 1)
    for (const [i, one] of said.entries()) {
      if (its[i]!.length || !LOOKS.test(one)) continue
      const after = its.slice(i + 1).find(([first]) => first)?.[0],
        reads = (after ? steps.slice(0, steps.indexOf(after)) : isOpen(job) ? [] : steps).filter(
          ({ looks, source, stands }) => looks && source && stands === 'done',
        ),
        found = reads.toSorted((a, b) => inCommon(b, words[i]!) - inCommon(a, words[i]!))[0]
      if (found) its[i] = [found]
    }
  const isNow = job.stands === 'going' || job.stands === 'asking' || job.isBig,
    busy = its.findIndex((all) => all.some(({ stands }) => stands === 'doing')),
    now = isNow ? (busy >= 0 ? busy : its.findIndex((all) => !all.length)) : -1
  return said.map((one, i) => ({
    words: one,
    steps: its[i]!,
    is:
      i === now
        ? 'now'
        : its[i]!.length
          ? 'did'
          : isOpen(job) || job.isBig
            ? 'waits'
            : job.stands === 'done'
              ? ('said' as const)
              : 'left',
  }))
}

/* ---------- is there anything left to say ---------- */

const SAYS_NOTHING = new Set(
  'all both done everything got has have ive put set sent added made now there theres ready wrote written told booked saved created okay ok great was been will be'
    .split(' ')
    .map(stem),
)
/** The things stand there already. "Dinner is in your calendar" says it once more, and "Priya is there at 10 too" doesn't. */
export function saysMore(job: Pick<Job, 'says' | 'asked' | 'talked' | 'steps' | 'since'>): boolean {
  if (!job.says) return false
  const known = wordsIn([askedNow(job), ...newestOf(job).flatMap(({ says, app }) => [says, app ?? ''])].join(' '))
  return [...wordsIn(job.says)].some((one) => !known.has(one) && !SAYS_NOTHING.has(one))
}
