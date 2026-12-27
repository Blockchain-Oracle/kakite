// Did the interpreter keep to what was signed, and is its answer one our apps can take? Worked out here, never asked.
import * as z from 'zod'
import type { PlanOf } from '@app/core/doing/contract'
import { type MindRequest, type Thought, thought as thoughtShape } from '@app/core/mind/contract'
import { asLines } from '@app/core/mind/earlier'
import { type Checked, checkWritten } from '@app/core/mind/facts'
import { checkForm } from '@app/core/mind/form'
import type { thingShape } from './things'
import { numbered } from './remembered'

/** What it may answer without looking anything up or doing anything. */
export const answers = [
  z.object({
    kind: z.literal('write'),
    text: z.string(),
    changed: z.array(z.object({ was: z.string(), now: z.string() })),
    check: z.array(z.string()),
    saidAnotherWay: z.array(z.object({ signed: z.string(), written: z.string() })),
  }),
  z.object({ kind: z.literal('tell'), question: z.string(), text: z.string(), from: z.array(z.number()) }),
  z.object({ kind: z.literal('unknown'), question: z.string() }),
  z.object({ kind: z.literal('find'), question: z.string() }),
  z.object({ kind: z.literal('ask'), question: z.string(), choices: z.array(z.string()) }),
  z.object({ kind: z.literal('cannot') }),
] as const
export const filled = z.object({ kind: z.literal('fill'), boxes: z.array(z.object({ number: z.number(), text: z.string() })) })
export type Answer = z.infer<(typeof answers)[number]> | z.infer<typeof filled>

/** Something else it was shown that a day, a number or a name may come from. */
export type Besides = { id: string; text: string }
/** Everything of theirs and everything in front of them that a day, a number or a name may come from. */
export const sourcesOf = ({ signed, told, front, names, remembered, earlier, now }: MindRequest, besides: readonly Besides[] = []) => ({
  signed: told ? `${signed} ${told.answer}` : signed,
  front: front && [front.title, front.text, front.selected, front.draft].filter(Boolean).join('\n'),
  names: names?.map(({ name }) => name),
  remembered: [...(remembered ? numbered(remembered.lines, now).sources : []), ...asLines(earlier), ...besides],
})

/** "You're free on Friday at three" says the question's own day and time back, and "Two people wrote" is counted. */
function saidOfApps({ signed, remembered }: MindRequest) {
  if (!remembered?.calendar && !remembered?.mail) return []
  const many = remembered.lines.filter((line) => line.in === 'mail').length
  return [{ id: 'asked', text: signed }, { id: 'counted', text: Array.from({ length: many }, (_, i) => i + 1).join(' ') }]
}

const list = (facts: string[]) => facts.map((fact) => `"${fact}"`).join(', ')
export const again = ({ lost, added }: Pick<Checked, 'lost' | 'added'>) =>
  `Your last answer was checked against what they signed.${lost.length > 0 ? ` It leaves out ${list(lost)}. Keep it. If a "not" is there in other words, name both pieces under "saidAnotherWay".` : ''}${added.length > 0 ? ` It says ${list(added)}, which they didn't sign and which isn't on the screen. Leave it out.` : ''} Answer again.`

export type Wrong = Pick<Checked, 'lost' | 'added'>
export const isWrong = ({ lost, added }: Wrong) => lost.length + added.length > 0
export const onlyNot = (facts: string[]) => facts.filter((fact) => fact === 'not')

export const saysOf = (thing: z.infer<typeof thingShape>) => (thing.kind === 'message' || thing.kind === 'remember' ? thing.text : thing.kind === 'open' ? '' : thing.kind === 'run' ? (thing.input ?? '') : thing.what)

/** The boxes it named that are really there, once each. */
const boxesOf = ({ boxes }: z.infer<typeof filled>, { front }: MindRequest) =>
  [...new Map(boxes.map(({ number, text }) => [number, text.trim()])).entries()].flatMap(([number, text]) => {
    const box = front?.boxes?.[number - 1]
    return box && text ? [{ box, text }] : []
  })
const checkedForm = (thought: z.infer<typeof filled>, request: MindRequest) => {
  const { front, remembered, ...sources } = sourcesOf(request)
  const boxes = request.front?.boxes?.flatMap(({ label, text }) => [label, text]) ?? []
  // What a line says besides, such as the day it was kept, isn't an answer to anything.
  const lines = request.remembered?.lines.filter(({ said }) => said === 'you') ?? []
  return checkForm(boxesOf(thought, request).map(({ box: { label }, text }) => ({ label, text })), { ...sources, front: [front, ...boxes].join('\n'), remembered: [...lines, ...remembered.filter(({ id }) => !request.remembered?.lines.some((line) => line.id === id))], now: request.now })
}

/** Every box stands alone, so one that says something from nowhere is left empty and the others go on. */
function formOf(thought: z.infer<typeof filled>, request: MindRequest): Thought | undefined {
  const { lost, boxes: checked } = checkedForm(thought, request)
  const boxes = boxesOf(thought, request).flatMap(({ box, text }, i): PlanOf<'fill'>['boxes'] => {
    const { added = [], recalled } = checked[i] ?? {}
    return added.length > 0 ? [] : [{ id: box.id, label: box.label, text, old: box.text, isPick: box.kind === 'pick', recalled }]
  })
  if (boxes.length === 0) return undefined
  const empty = request.front?.boxes?.filter(({ id, text }) => !text.trim() && !boxes.some((box) => box.id === id)).map(({ label }) => label) ?? []
  return { kind: 'do', things: [{ kind: 'fill', boxes, empty, unplaced: lost }] }
}

/** What in one thing to do is from nowhere. Days and times on a card are checked by the person, field by field, so only what's said in words is checked here. */
export const addedIn = (thing: z.infer<typeof thingShape>, request: MindRequest, besides: readonly Besides[]) =>
  ['message', 'remember', 'run'].includes(thing.kind) ? checkWritten(saysOf(thing), sourcesOf(request, besides)).added : []

/** What it got wrong. */
export function wrongIn(thought: Answer, request: MindRequest, besides: readonly Besides[] = []): Wrong {
  const sources = sourcesOf(request, besides)
  const nothing = { lost: [], added: [] }
  if (thought.kind === 'write') return checkWritten(thought.text, { ...sources, saidAnotherWay: thought.saidAnotherWay })
  if (thought.kind === 'tell') return { lost: [], added: checkWritten(thought.text, { ...sources, signed: '', remembered: [...sources.remembered, ...saidOfApps(request)] }).added.filter((fact) => fact !== 'not') }
  if (thought.kind === 'fill') {
    const { lost, boxes } = checkedForm(thought, request)
    return { lost, added: boxes.flatMap(({ added }) => added) }
  }
  if (thought.kind === 'find') return { lost: onlyNot(checkWritten(thought.question, sources).lost), added: [] }
  return nothing
}

/** The answer the way our apps take it, or nothing if it isn't one. */
export function finished(answered: Answer, request: MindRequest, besides: readonly Besides[] = []): Thought | undefined {
  if (answered.kind === 'write') {
    const { saidAnotherWay, ...words } = answered
    const { borrowed, recalled, check } = checkWritten(words.text, { ...sourcesOf(request, besides), saidAnotherWay })
    const toLookAt = [...words.check.filter((piece) => piece && words.text.includes(piece)), ...check]
    return words.text.trim() ? { ...words, borrowed, recalled, check: [...new Set(toLookAt)] } : undefined
  }
  const { remembered, now } = request
  if (answered.kind === 'fill') return formOf(answered, request)
  if (answered.kind === 'tell') {
    const { idOf } = numbered(remembered?.lines ?? [], now)
    return answered.text.trim() ? { ...answered, from: answered.from.flatMap((number) => idOf(number) ?? []) } : undefined
  }
  if (answered.kind === 'ask') {
    const choices = answered.choices.filter((choice) => choice.trim()).slice(0, 3)
    return choices.length > 1 ? { ...answered, choices } : undefined
  }
  const checked = thoughtShape.safeParse(answered)
  return checked.success ? checked.data : undefined
}
