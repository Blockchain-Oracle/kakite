// Works on people's jobs. The brain thinks and asks for steps, and our own code decides which of them may just be done, does them, and tells it what came of it.
// All a job knows is in its row, and it's saved after every step. So it goes on after a wait of two days or a program that was stopped, and nothing is ever done twice.
import { ABILITIES, abilityOf, type Ability } from '@kakite/core/abilities'
import { asFault, whoseIs, type Fault } from '@kakite/core/faults'
import { DEVICE_ANSWERS_WITHIN_MS, type Step, type Wanted } from '@kakite/core/jobs'
import { MICROS_IN_A_DOLLAR } from '@kakite/core/limits'
import { bareName, MOST_NAME, newNote, newThing, nextOf, type Body, type Change as OneChange, type Kind } from '@kakite/core/things'
import { MOST_HOW } from '@kakite/core/ways'
import { leftOf, LONGEST_TIMER_MS, newTimer } from '@kakite/core/timers'
import { and, asc, desc, eq, ilike, inArray, isNull, lt, or, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { actionOf, appOf, appsFor, connectedOf, find, run, type Action, type Connected } from './apps.ts'
import { itBroke, kindOf } from './broke.ts'
import { cardsOf } from './cards.ts'
import { db } from './db/index.ts'
import { cards, jobs, people, things } from './db/schema.ts'
import { answerIn, detailsOf, forBrain, HOW, linkIn, plainName, readersOf } from './job-words.ts'
import { FREE, inTurn, jobsOf, UNDO_CALL, type Change, type Row } from './jobs.ts'
import { may, sorted } from './kinds.ts'
import { giveBack, take, type Asker } from './limits.ts'
import { think, type Item, type Tool } from './openai.ts'
import { thingsOf } from './things.ts'
import { textsOf } from './writing.ts'

const BRAIN = 'gpt-6.2-sol'
/** For one request. Then it says how far it got, and offers to go on. */
const MOST_ROUNDS = 25, MOST_MS = 600_000, MOST_MICROS = MICROS_IN_A_DOLLAR
const MOST_WRITTEN = 8_000, THINKS_WITHIN_MS = 90_000
/** Held for one round while it goes on. What it didn't cost goes back. */
const A_ROUND_MICROS = 300_000
/** Longer than any single step. After it, whoever had the job is gone. */
const HOLDS_MS = 150_000
const MOST_AT_ONCE = 20
/** Actions that worked for them before come along from the start, so nobody looks for the same one every day. */
const MOST_KNOWN = 10, KNOWN_FOR_DAYS = 60

/* ---------- what the brain can always do ---------- */

const strings = { type: 'array', items: { type: 'string' } }, text = { type: 'string' }
const own = (name: string, description: string, properties: Record<string, unknown>): Tool => ({ type: 'function', name, description, strict: true, parameters: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false } })
const OWN = [
  own('ask_the_person', 'Ask one short question, and wait for the answer. Two to four answers they can press, or none if it has to be their own words.', { question: text, answers: strings }),
  own('carry_on_after_yes', 'Only when something they asked for has to come after a card really went. You are told what became of each card.', { what: text }),
  own('find_an_app', "Look for apps they haven't connected that could do this.", { goals: strings }),
  own('connect_app', "Offer to connect one app, by the name find_an_app gave it. They sign in on that app's own page, and then you can go on.", { app: text }),
  own('timer', 'Start a timer, or change one. "id" is empty for a new one. "seconds" is from now. "stop": take it away.', { id: text, seconds: { type: 'integer' }, name: text, stop: { type: 'boolean' } }),
  own('their_notes', "Look through what they've kept in Kakite. Empty for the newest ones.", { looking_for: text }),
  own('keep_note', 'Keep a text for them in Kakite, such as a list or a plan they asked for. Not for your answer.', { words: text }),
  own('remember_how', 'They teach you something under a name: "When I say good morning, tell me the weather and my day." From then on they sign the name, and you do it. Say everything it should do, as they would ask for it.', { name: text, does: text }),
]
const OTHER_ONE = own('for_the_other_one', 'What they said is about what you did before. It goes there, and you stop here.', {})
const isOwn = (name: string) => [...OWN, OTHER_ONE].some((one) => one.name === name)
const SAYS = { kakite_says: { type: 'string', description: 'What this does, for them to read, in two to six plain words, without the app’s name.' } }
/** Our own abilities keep to their shape. Other people's actions are described by others, and OpenAI is strict only with some shapes. */
const asTool = ({ name, description, takes }: Action): Tool => {
  const { properties = {}, required = [], ...rest } = takes as { properties?: object; required?: string[] }
  return { type: 'function', name, description: description.slice(0, 1_000), strict: false, parameters: { ...rest, type: 'object', properties: { ...SAYS, ...properties }, required: ['kakite_says', ...required] } }
}
const HERE = 'here_'
function ofDevice(name: Ability): Tool {
  const { $schema: _, ...takes } = z.toJSONSchema(abilityOf(name).with) as { $schema?: string; properties?: object; required?: string[] }
  return { type: 'function', name: `${HERE}${name}`, description: abilityOf(name).says, strict: false, parameters: { ...takes, properties: { ...SAYS, ...takes.properties }, required: ['kakite_says', ...(takes.required ?? [])] } }
}

/* ---------- one job ---------- */

type Call = Item & { type: 'function_call' | 'tool_search_call'; call_id: string; name: string; arguments: unknown }
const isCall = (item: Item): item is Call => item.type === 'function_call' || (item.type === 'tool_search_call' && item.execution !== 'server')
const answered = (heard: Item[]) => new Set(heard.filter(({ type }) => type === 'function_call_output' || type === 'tool_search_output').map(({ call_id: id }) => id))
const open = (heard: Item[]) => { const done = answered(heard); return heard.filter(isCall).filter(({ call_id: id }) => !done.has(id)) }
const argsOf = ({ arguments: said }: Call): Record<string, unknown> => { try { return (typeof said === 'string' ? JSON.parse(said) : said) ?? {} } catch { return {} } }
const answer = (call: Call, output: unknown): Item => ({ type: 'function_call_output', call_id: call.call_id, output: typeof output === 'string' ? output : JSON.stringify(output) })
/** What came back from their apps in this job, as data again. */
const readIn = (heard: Item[]) => heard.flatMap(({ type, output }) => { if (type !== 'function_call_output' || typeof output !== 'string') return []; try { return [JSON.parse(output) as unknown] } catch { return [] } })
/** The words of something that was said. A picture beside them has none. */
const wordsOf = ({ content }: Item) => (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part: { text?: string }) => part.text ?? '').join('\n') : '')
const saidIn = (heard: Item[]) => heard.filter(({ role }) => role === 'user').map(wordsOf).join('\n')

/** Somebody else has it now, or it was stopped. Then nothing more is done. */
class NotOurs extends Error {}

class Working {
  row: Row
  private readonly holder: string
  private readonly asker: Asker & { name: string }
  private readonly texts: Awaited<ReturnType<typeof textsOf>>
  private readonly apps: Connected[]
  constructor(row: Row, holder: string, asker: Asker & { name: string }, texts: Awaited<ReturnType<typeof textsOf>>, apps: Connected[]) { this.row = row; this.holder = holder; this.asker = asker; this.texts = texts; this.apps = apps }

  get heard() { return this.row.heard as Item[] }

  /** Whoever pressed Stop meanwhile wins. `anyway`: something was really done by then, and that's told all the same. */
  async save(change: (now: Row) => Change, anyway = false) {
    const saved = await inTurn(this.row.owner, async ({ of, write }) => {
      const now = await of(this.row.id), ours = now.heldBy === this.holder && now.stands === 'going'
      if (!ours && !anyway) return undefined
      const row = await write(now.id, { ...change(now), ...(ours && { heldUntil: new Date(Date.now() + HOLDS_MS) }) })
      return { row, ours }
    })
    if (!saved?.ours) throw new NotOurs()
    this.row = saved.row
  }
  /** What became of its cards since it last looked: they may have said yes, or thrown one away. */
  async cardsNow() {
    const its = this.row.steps.filter(({ card, stands }) => card && stands === 'waits')
    if (!its.length) return
    const all = await db().select().from(cards).where(eq(cards.group, this.row.id)), over = its.flatMap((step) => { const card = all.find(({ id }) => id === step.card); return card && card.stands in STEP_OF ? [{ step, card }] : [] })
    if (over.length) await this.save((now) => ({
      steps: now.steps.map((step) => { const card = over.find((one) => one.step.id === step.id)?.card; return card ? { ...step, stands: STEP_OF[card.stands]!, ...(card.link && { link: card.link }) } : step }),
      ...this.hear({ role: 'developer', content: `Meanwhile: ${over.map(({ step, card }) => `"${step.says}" ${BECAME[card.stands]}${card.link ? ` (${card.link})` : ''}`).join('; ')}.` })(now),
    }))
  }
  /** Shown while it goes on. The same step again is the same line. */
  step(id: string, to: Partial<Step> & Pick<Step, 'says' | 'stands'>, more: (now: Row) => Change = () => ({}), anyway = false) {
    return this.save((now) => ({ steps: now.steps.some((one) => one.id === id) ? now.steps.map((one) => (one.id === id ? { ...one, ...to } : one)) : [...now.steps, { id, ...to }], ...more(now) }), anyway)
  }
  hear = (...items: Item[]) => (now: Row): Change => ({ heard: [...now.heard, ...items] })
  private hidden(content: unknown) { return Array.isArray(content) ? content.map((part: { text?: string }) => (part.text ? { ...part, text: this.texts.hide(part.text) } : part)) : this.texts.hide(String(content)) }
  private readonly cost = (micros: number) => { this.spent += micros }
  private spent = 0

  /** Everything it has to know that isn't said in the job itself. It stays the same for as long as it can, so it's only paid for once. */
  private async rules(): Promise<string> {
    const { from, madeAt } = this.row, day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: from.zone }).format(madeAt)
    const kept = await db().select().from(things).where(and(eq(things.owner, this.row.owner), inArray(things.kind, ['timer', 'trick']), eq(things.gone, false)))
    const taught = kept.filter(({ kind }) => kind === 'trick').map(({ words, body }) => `- "${(body as Body<'trick'>).name}": ${words}`), timers = kept.filter(({ kind }) => kind === 'timer').map(({ id, words, body }) => `- ${words || 'a timer'} (id ${id}): ${Math.round(leftOf(body as Body<'timer'>) / 1_000)} seconds left`)
    return [
      HOW, `\nAsked on ${day}, in the time zone ${from.zone}. That's also roughly where they are.`,
      this.asker.name ? `Their name: ${this.asker.name}.` : '',
      this.apps.length ? `Their connected apps: ${this.apps.map(({ name, works }) => `${name}${works ? '' : ' (signed out there, so connect_app first)'}`).join(', ')}. Searching finds actions in these and no others.` : "They haven't connected any app yet, so searching for actions finds nothing.",
      from.can.length ? 'The actions that start with "here_" are done on the computer in front of them. Each one that changes something there can be put back.' : "You can't change anything on the computer or phone they're using, so say that when it's what they want, and how they can do it themselves in one line.",
      this.texts.names.length ? `Texts they saved, by name: ${this.texts.names.map((name) => `[[${name}]]`).join(', ')}.` : '',
      this.texts.words.length ? `Names and words they use, spelled right: ${this.texts.words.slice(0, 100).map(({ word }) => word).join(', ')}.` : '',
      taught.length ? `What they taught you. When they sign the name, do all of it:\n${taught.join('\n')}` : '',
      timers.length ? `Their timers right now:\n${timers.join('\n')}` : '',
    ].filter(Boolean).join('\n')
  }

  private async tools(): Promise<Tool[]> {
    const { from } = this.row, known = (await Promise.all(from.known.map((name) => actionOf(name).catch(() => undefined)))).filter((one) => one !== undefined && this.apps.some(({ app, works }) => works && app === one.app)) as Action[]
    return [
      ...known.map(asTool), ...OWN, ...(from.about ? [OTHER_ONE] : []), ...from.can.filter((name): name is Ability => name in ABILITIES).map(ofDevice),
      ...(this.apps.length ? [{ type: 'tool_search', execution: 'client', description: `Find actions in their connected apps: ${this.apps.map(({ name }) => name).join(', ')}.`, parameters: { type: 'object', properties: { goals: { ...strings, description: 'Each thing you want to do, in plain words, with the name of the app. Nothing private.' } }, required: ['goals'], additionalProperties: false } }] : []),
      { type: 'web_search', search_context_size: 'low', user_location: { type: 'approximate', timezone: from.zone } },
    ]
  }

  /** One thought, or everything it asked for with the last one. Says if there's more to do. */
  async next(): Promise<boolean> {
    if (this.row.undoing.length && !(await this.putBack())) return false
    const calls = open(this.heard)
    if (calls.length) return this.act(calls)
    const { rounds, tookMs, micros } = this.row
    if (rounds >= MOST_ROUNDS || tookMs >= MOST_MS || micros >= MOST_MICROS) { await this.save(() => ({ stands: 'stuck', shows: { says: 'That took longer than I should go on by myself. This much is done.', again: true }, ...FREE })); return false }
    const began = Date.now()
    if (this.row.saidSince.length) await this.save((now) => ({ heard: [...now.heard, ...now.saidSince.map((words) => ({ role: 'user', content: this.texts.hide(words) }))], saidSince: [] }))
    const held = await take(this.asker, 'thinking', A_ROUND_MICROS, { least: 1 })
    this.spent = 0
    try {
      const [rules, tools] = await Promise.all([this.rules(), this.tools()])
      const output = await think({ model: BRAIN, input: [{ role: 'developer', content: rules }, ...this.heard.map((item) => (item.role === 'user' ? { ...item, content: this.hidden(item.content) } : item))], tools, person: this.row.owner, most: MOST_WRITTEN, signal: AbortSignal.timeout(THINKS_WITHIN_MS), cost: this.cost })
      const isEnd = !output.some(isCall), { says, links } = answerIn(output)
      await this.save((now) => ({
        heard: [...now.heard, ...output], rounds: now.rounds + 1, micros: now.micros + this.spent, tookMs: now.tookMs + Date.now() - began,
        // They said something while it was thinking. So this isn't the end.
        ...(isEnd && !now.saidSince.length && !now.undoing.length && { stands: 'done' as const, shows: { says: this.texts.fill(says), ...(links.length && { links }) }, ...FREE }),
      }))
      return this.row.stands === 'going'
    } finally { await giveBack(held, this.row.owner, this.spent, this.spent) }
  }

  /** Looking is done all at once. What changes something goes one after the other, in its order, and a question comes last. */
  private async act(calls: Call[]): Promise<boolean> {
    const looks = await Promise.all(calls.map(async (call) => ({ call, only: call.type === 'tool_search_call' || ['their_notes', 'find_an_app'].includes(call.name) || (!isOwn(call.name) && !call.name.startsWith(HERE) && (await sorted(call.name, this.row.owner, this.cost).catch(() => undefined))?.is === 'reads') })))
    const heard = await Promise.all(looks.filter(({ only }) => only).map(async ({ call }) => this.look(call)))
    if (heard.length) await this.save((now) => ({ ...this.hear(...heard.map(({ item }) => item))(now), ...(heard.some(({ fromApp }) => fromApp) && { readOthers: true }) }))
    const rest = looks.filter(({ only }) => !only).map(({ call }) => call).toSorted((a, b) => Number(waitsForThem(a)) - Number(waitsForThem(b)))
    for (const call of rest) if (!(await this.change(call))) return false
    return true
  }

  private async look(call: Call): Promise<{ item: Item; fromApp?: boolean }> {
    const { kakite_says: says, ...args } = argsOf(call), goals = z.array(z.string()).catch([]).parse(args.goals)
    if (call.type === 'tool_search_call') {
      const { actions } = await find(this.row.owner, goals)
      return { item: { type: 'tool_search_output', execution: 'client', call_id: call.call_id, status: 'completed', tools: actions.map((action) => ({ ...asTool(action), defer_loading: true })) } }
    }
    if (call.name === 'find_an_app') return { item: answer(call, { apps: (await appsFor(this.row.owner, goals)).map(({ app, name, does }: { app: string; name: string; does?: string }) => ({ app, name, does })), note: 'The search always answers with something. Only offer one that really does this.' }) }
    if (call.name === 'their_notes') return { item: answer(call, { notes: await this.notes(String(args.looking_for ?? '')) }) }
    const app = this.apps.find((one) => call.name.toLowerCase().startsWith(`${one.app}_`))
    await this.step(call.call_id, { says: String(says || plainName(call.name, app?.app ?? '')), stands: 'doing', looks: true, ...shownApp(app) })
    const kind = await sorted(call.name, this.row.owner, this.cost)
    // Even looking can carry something out, in an address that was made up.
    if (may(kind, args, this.around()) !== 'go') return { item: answer(call, { not_done: "It would open an address that nobody gave you. Use one that they or their apps gave you, or do without." }) }
    const ran = await run(this.row.owner, call.name, args)
    await this.step(call.call_id, { says: String(says || plainName(call.name, app?.app ?? '')), stands: ran.worked ? 'done' : 'no' })
    return { item: answer(call, ran.worked ? forBrain(ran.data) : { did_not_work: ran.why }), fromApp: true }
  }
  private around() { return { read: readIn(this.heard), known: `${this.heard.map(({ output, content }) => `${typeof output === 'string' ? output : ''} ${wordsOf({ content })}`).join('\n')}` } }

  /** Says if it can go on. It can't while somebody has to answer first. */
  private async change(call: Call): Promise<boolean> {
    const { kakite_says: said, ...args } = argsOf(call)
    if (isOwn(call.name)) return this.ownStep(call, args)
    if (call.name.startsWith(HERE)) return this.onDevice(call, call.name.slice(HERE.length) as Ability, args, String(said || ''))
    const app = this.apps.find((one) => call.name.toLowerCase().startsWith(`${one.app}_`)), says = String(said || plainName(call.name, app?.app ?? '')), shown = { says, ...shownApp(app) }
    const [had] = this.row.steps.filter(({ id }) => id === call.call_id)
    // It was being done when somebody stopped. Nobody knows if it happened, so it's never done again without looking.
    if (had?.stands === 'doing') { await this.step(call.call_id, { ...shown, stands: 'unsure' }, this.hear(answer(call, { unknown: "The connection broke while this was being done. Look if it happened before you do anything else about it, and don't just do it again." }))); return true }
    const kind = await sorted(call.name, this.row.owner, this.cost).catch(() => undefined)
    if (!kind || !app) { await this.save(this.hear(answer(call, { did_not_work: 'There is no such action, or that app isn’t connected.' }))); return true }
    const around = this.around(), isTakingBack = this.isTakingBack(kind.is, args), way = isTakingBack && !kind.inputs.people.some((one) => args[one]) ? 'go' : may(kind, args, around)
    if (way === 'theirs') { await this.save(this.hear(answer(call, { only_they_may: 'It has NOT happened. Get everything ready for them, and say what to do and where.' }))); return true }
    if (way === 'card') { await this.card(call, args, kind, app, shown); return true }
    await this.step(call.call_id, { ...shown, stands: 'doing' })
    const ran = await run(this.row.owner, call.name, this.filled(args)).catch((error) => ({ worked: false as const, why: asFault(error).says, certain: false }))
    const link = ran.worked ? linkIn(ran.data) : undefined
    const taken = isTakingBack && ran.worked ? this.takenBack(args) : []
    await this.step(call.call_id, { ...shown, stands: ran.worked ? 'done' : ran.certain ? 'no' : 'unsure', ...(link && { link }), ...(ran.worked && !isTakingBack && { canUndo: true }) }, (now) => ({
      ...this.hear(answer(call, ran.worked ? forBrain(ran.data) : ran.certain ? { did_not_work: ran.why } : { unknown: `${ran.why} Look if it happened. Don't just do it again.` }))(now),
      ...(taken.length && { steps: now.steps.filter(({ id }) => id !== call.call_id).map((one) => (taken.includes(one.id) ? { ...one, stands: 'undone' as const, canUndo: false } : one)), undoing: now.undoing.filter((id) => !taken.includes(id)) }),
      ...(ran.worked && !isTakingBack && { from: { ...now.from, known: [...new Set([call.name, ...now.from.known])].slice(0, MOST_KNOWN) } }),
    }), true)
    return true
  }
  private filled = <T>(value: T): T => (typeof value === 'string' ? this.texts.fill(value) : Array.isArray(value) ? value.map(this.filled) : typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value).map(([name, is]) => [name, this.filled(is)])) : value) as T

  /** What others will see. The card shows what really goes to the app, and not what the brain says about it. */
  private async card(call: Call, raw: Record<string, unknown>, { is, inputs }: Awaited<ReturnType<typeof sorted>>, app: Connected, shown: Pick<Step, 'says'>) {
    const args = this.filled(raw), { read } = this.around(), said = saidIn(this.heard)
    const [wordsIn] = inputs.words.filter((name) => typeof args[name] === 'string' && String(args[name]).trim()), [aboutIn] = inputs.about.filter((name) => typeof args[name] === 'string' && args[name]), isSending = is === 'others' && wordsIn !== undefined
    const more = detailsOf(args, inputs, this.row.from.zone, read), id = newId()
    // The same call can come round again when the program stopped just after this. Then its card is there already.
    if (!this.row.steps.some((step) => step.id === call.call_id && step.card)) {
      await this.step(call.call_id, { ...shown, stands: 'waits', card: id })
      await cardsOf(this.row.owner).make([{
        id, group: this.row.id, way: 'app', does: isSending ? 'Send' : 'Do it', app: app.name, to: readersOf(args, inputs.to.length ? inputs.to : inputs.people, said, read), ...(aboutIn && { about: String(args[aboutIn]) }), more,
        words: wordsIn ? String(args[wordsIn]) : shown.says, place: { action: call.name, args, ...(wordsIn ? { words: wordsIn } : { fixed: true }) },
      }])
    }
    await this.save(this.hear(answer(call, { waiting_for_their_yes: true, note: 'It has NOT happened. They see it on a card.' })))
  }

  private async onDevice(call: Call, name: Ability, args: Record<string, unknown>, said: string): Promise<boolean> {
    const its = this.row.from.can.includes(name) ? abilityOf(name) : undefined, given = its?.with.safeParse(args)
    const says = said || (its ? plainName(name, '') : name)
    const [had] = this.row.steps.filter(({ id }) => id === call.call_id)
    // It had its time. Nobody answered.
    if (had) { await this.save((now) => ({ steps: now.steps.map((one) => (one.id === call.call_id ? { ...one, stands: one.stands === 'doing' ? 'unsure' : 'no' } : one)), shows: {}, ...this.hear(answer(call, had.stands === 'doing' ? { unknown: 'Their computer began this and never said how it went.' } : { did_not_work: 'Their computer didn’t answer. It may be asleep, or Kakite is closed there.' }))(now) })); return true }
    if (!given?.success) { await this.save(this.hear(answer(call, { did_not_work: its ? `That isn't what it takes: ${z.prettifyError(given!.error)}` : 'This computer can’t do that.' }))); return true }
    await this.want({ call: call.call_id, does: name, with: given.data as Record<string, unknown> }, { says, looks: its?.looks ?? false })
    return false
  }
  private want(wants: Omit<Wanted, 'device'>, { says, looks }: { says: string; looks: boolean }) {
    return this.step(wants.call, { says, stands: 'waits', ...(looks && { looks }) }, (now) => ({ shows: { ...now.shows, wants: { device: now.from.device, ...wants } } })).then(() =>
      // Nobody works on it meanwhile. When the device says nothing, somebody looks again.
      inTurn(this.row.owner, async ({ write }) => { await write(this.row.id, { heldBy: null, heldUntil: new Date(Date.now() + DEVICE_ANSWERS_WITHIN_MS) }) }))
  }

  private async ownStep(call: Call, args: Record<string, unknown>): Promise<boolean> {
    const { owner, id } = this.row, back = async (output: unknown) => { await this.save(this.hear(answer(call, output))); return true }
    if (call.name === 'ask_the_person' || call.name === 'connect_app') {
      const [said] = this.row.saidSince
      if (said !== undefined) { await this.save((now) => ({ ...this.hear(answer(call, { they_said: this.texts.hide(now.saidSince.join('\n')) }))(now), saidSince: [], shows: {} })); return true }
      if (call.name === 'ask_the_person') { await this.save(() => ({ stands: 'asking', shows: { question: { says: String(args.question), choices: z.array(z.string()).catch([]).parse(args.answers).slice(0, 4) } }, ...FREE })); return false }
      const app = await appOf(String(args.app)).catch(() => undefined)
      if (!app) return back({ did_not_work: 'There is no app with that name.' })
      if ((await connectedOf(owner)).some((one) => one.app === app.app && one.works)) return back({ connected: true, note: 'Search for its actions now.' })
      await this.save(() => ({ stands: 'asking', shows: { needs: { app: app.app, name: app.name, ...(app.logo && { logo: app.logo }) } }, ...FREE }))
      return false
    }
    if (call.name === 'carry_on_after_yes') {
      const group = await db().select().from(cards).where(eq(cards.group, id)), waits = group.filter(({ stands }) => ['waiting', 'counting', 'sending', 'not-sent'].includes(stands))
      if (waits.length && !this.row.saidSince.length) { await this.save(() => ({ stands: 'waits', shows: { says: String(args.what) }, ...FREE })); return false }
      return back({ cards: group.map(({ about, to, stands, link, why }) => ({ about, to: to.map(({ name }) => name), became: BECAME[stands], link, why })) })
    }
    if (call.name === 'timer') {
      const { seconds, name, stop } = z.object({ seconds: z.number().catch(0), name: z.string().catch(''), stop: z.boolean().catch(false) }).parse(args), ms = Math.round(seconds * 1_000)
      const [had] = args.id ? await db().select().from(things).where(and(eq(things.owner, owner), eq(things.kind, 'timer'), eq(things.id, String(args.id)))) .catch(() => []) : []
      if (stop && !had) return back({ did_not_work: 'There is no such timer.' })
      if (!stop && (ms <= 0 || ms > LONGEST_TIMER_MS)) return back({ did_not_work: 'A timer is between a second and a day.' })
      const fresh = newTimer(Math.max(ms, 1), name.trim().slice(0, MOST_NAME))
      const change = had ? nextOf(asChange(had), stop ? { gone: true, words: '' } : { words: fresh.words || had.words, body: fresh.body }) : fresh
      await thingsOf(owner).save([change])
      return back({ done: true, id: change.id })
    }
    if (call.name === 'for_the_other_one') {
      const { about } = this.row.from
      if (!about) return back({ did_not_work: 'There is no other one.' })
      await jobsOf(owner).do({ do: 'say', id: about, words: [this.row.asked, ...this.row.saidSince].join('\n') })
      await this.save(() => ({ gone: true, stands: 'done', asked: '', steps: [], heard: [], saidSince: [], shows: { movedTo: about }, ...FREE }))
      return false
    }
    if (call.name === 'remember_how') {
      const name = String(args.name ?? '').trim().slice(0, MOST_NAME), does = String(args.does ?? '').trim().slice(0, MOST_HOW)
      if (!name || !does) return back({ did_not_work: 'It needs a name, and what it does.' })
      const all = await db().select().from(things).where(and(eq(things.owner, owner), eq(things.kind, 'trick'), eq(things.gone, false))), had = all.find(({ body }) => bareName((body as Body<'trick'>).name) === bareName(name))
      await thingsOf(owner).save([had ? nextOf(asChange(had), { words: does, body: { name } }) : newThing('trick', does, { name })])
      return back({ done: had ? 'changed' : 'kept', they_sign: name })
    }
    if (call.name === 'keep_note') { const words = String(args.words ?? '').trim(); if (!words) return back({ did_not_work: 'It was empty.' }); const note = newNote(this.texts.fill(words)); await thingsOf(owner).save([note]); return back({ kept: true }) }
    return back({ did_not_work: 'I don’t know that one.' })
  }
  private async notes(looking: string) {
    const words = bareName(looking).split(' ').filter((one) => one.length > 2)
    const all = await db().select({ words: things.words, at: things.madeAt }).from(things).where(and(eq(things.owner, this.row.owner), eq(things.kind, 'note'), eq(things.gone, false), ...(words.length ? [or(...words.map((one) => ilike(things.words, `%${one}%`)))] : []))).orderBy(desc(things.madeAt)).limit(MOST_NOTES)
    return all.map(({ words: its, at }) => ({ on: at.toISOString().slice(0, 10), words: this.texts.hide(its).slice(0, 1_000) }))
  }

  /* ---------- putting things back ---------- */

  /** What a device did, it puts back itself. For the rest, the brain is told exactly what to take back, and nothing else gets through without a card. */
  private async putBack(): Promise<boolean> {
    const { undoing, undoes, steps } = this.row, [here] = undoing.filter((id) => undoes[id])
    if (here) {
      const call = `${UNDO_CALL}${here}`, its = undoes[here]!
      if (steps.some(({ id }) => id === call)) { await this.save((now) => ({ steps: now.steps.filter(({ id }) => id !== call), undoing: now.undoing.filter((id) => id !== here), shows: { says: 'That computer didn’t answer, so I couldn’t put it back.' }, stands: 'done', ...FREE })); return false }
      await this.want({ call, does: its.does, with: its.with }, { says: 'Putting it back', looks: true })
      return false
    }
    const told = `take back ${undoing.join(' ')}`
    if (this.heard.some(({ content }) => typeof content === 'string' && content.includes(told))) return true
    const which = steps.filter(({ id }) => undoing.includes(id))
    if (!which.length) { await this.save(() => ({ undoing: [], stands: 'done', shows: { says: 'It’s as it was.' }, ...FREE })); return false }
    const stopped = open(this.heard).map((call) => (call.type === 'tool_search_call' ? { type: 'tool_search_output', execution: 'client', call_id: call.call_id, status: 'completed', tools: [] } : answer(call, { not_done: 'They stopped you before this.' })))
    await this.save(this.hear(...stopped, { role: 'developer', content: `They pressed Undo: ${told}. Put back exactly this, to how it was before, and nothing else: ${which.map(({ id, says }) => `"${says}" (what you did with the call ${id})`).join('; ')}. Search for the action that takes it away or changes it back. Then say in one short sentence what's back.` }))
    return true
  }
  /** Only what this very job made, and only while they want it back: the app's own name for it was in the answer then. */
  private isTakingBack(is: string, args: Record<string, unknown>) { return (is === 'gone' || is === 'mine') && this.takenBack(args).length > 0 }
  private takenBack(args: Record<string, unknown>) {
    const outputs = new Map(this.heard.filter(({ type }) => type === 'function_call_output').map(({ call_id: id, output }) => [String(id), String(output)])), ids = Object.entries(args).filter(([name, is]) => /id$|ids$/i.test(name) && isFilledId(is)).flatMap(([, is]) => [is].flat().map(String))
    return this.row.undoing.filter((id) => { const said = outputs.get(id); return said !== undefined && ids.some((one) => said.includes(`"${one}"`)) })
  }
}
/** A thing the way a device has it, to change it from here. */
const asChange = ({ id, marks, kind, words, body, madeAt }: typeof things.$inferSelect): OneChange => ({ id, mark: marks.at(-1) ?? id, saw: marks.slice(0, -1), kind: kind as Kind, words, body, madeAt: madeAt.toISOString(), gone: false })
const MOST_NOTES = 12, LONG_ENOUGH = 6
const isFilledId = (is: unknown) => [is].flat().every((one) => typeof one === 'string' && one.length >= LONG_ENOUGH)
const BECAME = { waiting: 'still waiting for their yes', counting: 'about to go', sending: 'on its way', sent: 'went', 'not-sent': 'the app said no', unsure: 'nobody knows if it went', left: 'nobody knows if it went', gone: 'they threw it away, so it was not sent' } as const
const STEP_OF: Partial<Record<keyof typeof BECAME, Step['stands']>> = { sent: 'done', 'not-sent': 'no', unsure: 'unsure', left: 'unsure', gone: 'no' }
const waitsForThem = ({ name }: Call) => ['ask_the_person', 'connect_app', 'carry_on_after_yes'].includes(name)
const shownApp = (app: Connected | undefined) => ({ ...(app && { app: app.name }), ...(app?.logo && { logo: app.logo }) })

/* ---------- all of them. The live program looks twice a second, and whenever something changed ---------- */

const isFree = () => or(isNull(jobs.heldUntil), lt(jobs.heldUntil, new Date()))

/** Whoever holds it is the only one who works on it. */
async function claim(id: string, holder: string): Promise<Row | undefined> {
  const [row] = await db().update(jobs).set({ heldBy: holder, heldUntil: new Date(Date.now() + HOLDS_MS) }).where(and(eq(jobs.id, id), eq(jobs.stands, 'going'), isFree())).returning()
  return row
}

/** What worked for them lately. Only names of actions, and never what was in them. */
async function knownTo(person: string) {
  const lately = await db().select({ from: jobs.from }).from(jobs).where(and(eq(jobs.owner, person), sql`${jobs.madeAt} > now() - ${`${KNOWN_FOR_DAYS} days`}::interval`)).orderBy(desc(jobs.madeAt)).limit(MOST_AT_ONCE)
  return [...new Set(lately.flatMap(({ from }) => from.known))].slice(0, MOST_KNOWN)
}

async function workOn(id: string) {
  const holder = newId(), first = await claim(id, holder)
  if (!first) return
  try {
    const [[who], texts, apps] = await Promise.all([db().select().from(people).where(eq(people.id, first.owner)), textsOf(first.owner), connectedOf(first.owner).catch(() => [])])
    if (!who) return
    const row = first.rounds || first.from.known.length ? first : { ...first, from: { ...first.from, known: await knownTo(first.owner) } }
    const working = new Working(row, holder, { id: who.id, guest: Boolean(who.isAnonymous), name: who.isAnonymous ? '' : who.name }, texts, apps)
    if (row !== first) await working.save(() => ({ from: row.from }))
    await working.cardsNow()
    while (!landing.now && (await working.next())) { /* one step after the other */ }
    if (landing.now) await db().update(jobs).set(FREE).where(and(eq(jobs.id, id), eq(jobs.heldBy, holder), eq(jobs.stands, 'going')))
  } catch (error) {
    if (error instanceof NotOurs) return
    const fault = asFault(error)
    if (fault.code === 'who-is-this' || fault.code === 'not-yours') return
    await inTurn(first.owner, async ({ of, write }) => { const now = await of(id); if (now.heldBy === holder && now.stands === 'going') await write(id, { stands: 'stuck', shows: { says: fault.says, again: fault.again }, ...FREE }) }).catch(() => {})
    throw fault // for whoever runs Kakite
  }
}

const going = new Map<string, Promise<unknown>>()
/** The program is being put down. What's going on is picked up by the next one. */
const landing = { now: false }
/** A program that's told to stop finishes the step it's at. The next one goes on from there. */
export const landJobs = () => { landing.now = true; return Promise.allSettled(going.values()) }

/** Whoever runs Kakite sees it on their page. */
async function writeDown(fault: Fault) {
  const part = fault.code === 'broke' ? 'kakite' : whoseIs(fault.code), { code, at } = kindOf(fault.code === 'broke' ? fault.cause : fault)
  if (!part) return
  console.error('a job stopped:', part, code, at)
  await itBroke(part, code).catch(() => {})
}

export async function workDue() {
  if (landing.now) return
  // What waited for a yes goes on once none of its cards waits any more.
  await db().update(jobs).set({ stands: 'going', ...FREE }).where(and(eq(jobs.stands, 'waits'), sql`not exists (select 1 from ${cards} where ${cards.group} = ${jobs.id} and ${cards.stands} in ('waiting', 'counting', 'sending', 'not-sent'))`))
  const due = await db().select({ id: jobs.id }).from(jobs).where(and(eq(jobs.stands, 'going'), isFree())).orderBy(asc(jobs.stoodAt)).limit(MOST_AT_ONCE)
  for (const { id } of due) if (!going.has(id)) going.set(id, workOn(id).catch(writeDown).finally(() => going.delete(id)))
}

const PRIVATE_FOR = '1 day'
/** What it read for a job goes away a day after the job is over. What was done stays, until they delete it. */
export const forgetWhatWasRead = () => db().update(jobs).set({ heard: [], saidSince: [], undoes: {}, steps: sql`(select coalesce(jsonb_agg(step - 'canUndo'), '[]'::jsonb) from jsonb_array_elements(${jobs.steps}) step)` })
  .where(and(inArray(jobs.stands, ['done', 'stopped', 'stuck']), sql`${jobs.stoodAt} < now() - ${PRIVATE_FOR}::interval`, sql`jsonb_array_length(${jobs.heard}) > 0`))
