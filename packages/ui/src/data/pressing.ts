// Does something in another app, one step at a time: looks at its window, asks which box or button comes next, does that, and looks again. The last press, the one that others see, is only made ready here.
import { Cannot, type Did, type With } from '@kakite/core/abilities'
import { isBox, isSecret, MOST_STEPS, MOST_WRITES, riskier, riskOf, SEARCHES, type Before, type Holds, type Next, type Presses, type Task, type ToPress, type Whole } from '@kakite/core/pressing'
import { toSend, withoutCard, type Piece } from '@kakite/core/seeing'
import { bareName } from '@kakite/core/things'

/** A row to choose from often has the last message in it, and that's nobody's business here. */
const LONGEST_NAME = 120, LONGEST_TO = 200, LONGEST_CHOICE = 40
const short = (words: string, most = LONGEST_NAME) => { const one = words.trim().replaceAll(/\s+/g, ' '); return one.length > most ? `${one.slice(0, most - 1)}…` : one }
const STOPPED = 'They stopped it.'
const YOURS = 'That one is theirs to press: money, a password or a permission. It’s lit up.'

const A_CODE = 'I don’t write passwords or codes. That box is yours.'

type Asks = { next: (asked: ToPress) => Promise<Next>; isStopped: () => boolean }
type Seen = { app: string; sees: { title?: string | undefined; pieces: Piece[] } }

/** `wrote`: what the same request had written before, in another go. */
export async function workInApp(presses: Presses, { app: wanted, wrote, ...task }: With<'use'> & { wrote?: string[] }, { next, isStopped }: Asks): Promise<Did> {
  const began = await presses.begin(wanted)
  if ('cannot' in began) throw new Cannot(began.cannot)
  const { run } = began
  let isLit = false
  try {
    const done: Before[] = [], isIn: number[] = []
    let menus = false, last = ''
    for (let step = 0; step < MOST_STEPS; step += 1) {
      const seen = await presses.look(run, menus)
      if ('cannot' in seen) throw new Cannot(seen.cannot)
      if (done.length) done[done.length - 1]!.changed = seen.changed
      if (isStopped()) throw new Cannot(STOPPED)
      // Every name that leaves here comes from what may leave, and that has no card numbers in it.
      const sees = toSend(seen.sees) as typeof seen.sees, asked: ToPress = { task, app: seen.app, sees, before: done, isIn, ...(wrote && { wrote }) }, what = await next(asked), of = (at: number) => sees.pieces[at]?.words ?? ''
      if (isStopped()) throw new Cannot(STOPPED)
      if (what.does === 'done') return { said: `${began.app}: ${done.map(({ did }) => did).join(', ') || 'it was like that already'}.${isIn.length < (task.writes?.length ?? 0) ? ' Not everything was written.' : ''}` }
      if (what.does === 'cannot') {
        // What isn't in the window is often in the menu at the top.
        if (!menus) { menus = true; continue }
        throw new Cannot(what.why)
      }
      if (what.does === 'which') {
        isLit = true
        await presses.light(run, what.pieces)
        return { said: `Nothing was pressed. These fit equally well, and are lit up with their numbers: ${what.pieces.map((at, i) => `${i + 1}. “${short(of(at), LONGEST_CHOICE)}”`).join(' ')}. Ask which one.` }
      }
      const { does, piece } = what, its = seen.sees.pieces[piece], name = short(what.does === 'press' && what.words ? what.words : of(piece)), same = JSON.stringify([does, name, does === 'write' ? what.text : ''])
      if (!its) throw new Cannot('That button is gone.')
      if (same === last && !done.at(-1)?.changed) throw new Cannot(`I pressed “${name}” and nothing changed there.`)
      last = same
      const spot = { piece, ...(what.does === 'press' && what.words && { words: what.words }) }, whole = does === 'press' ? await presses.whole(run, spot) : undefined
      if (does === 'press' || does === 'enter') {
        // Decided once more here, with what's really in the window. It can only become more careful.
        const isSearch = does === 'enter' && its.is === SEARCHES && !isIn.length, judged = does === 'enter' ? (isSearch ? what.risk : riskier(what.risk, 'waits')) : riskier(riskOf(asked, what.risk, name, its.is), ofWhole(asked, whole))
        if (judged !== 'safe') {
          isLit = true
          await presses.light(run, [piece])
          if (judged === 'theirs') throw new Cannot(`${YOURS} It’s called “${name}”.`)
          return { said: `One press is left in ${seen.app}, and it waits for their yes.`, holds: await ready(presses, run, task, isIn, { app: seen.app, sees }, what, whole) }
        }
      }
      if (what.does === 'write' && isSecret(its.words)) throw new Cannot(A_CODE)
      const words = what.does === 'write' ? textOf(task, what.text) : undefined
      const did = what.does === 'press' && !whole ? { is: 'missed' as const } : await presses.act(run, what.does === 'write' ? { does: 'write', piece, words: words ?? '', isFind: 'find' in what.text } : what.does === 'press' ? { does: 'press', ...spot, name: whole!.name } : { does: what.does, piece })
      if (did.is === 'stop') throw new Cannot(did.why)
      if (did.is === 'did' && what.does === 'write' && 'writes' in what.text) isIn.push(what.text.writes)
      const called = `“${name || 'a box'}”`, says = { press: `pressed ${called}`, enter: `pressed Return in ${called}`, show: `scrolled to ${called}`, write: `wrote “${short(words ?? '')}” into ${called}` }[does]
      done.push({ did: did.is === 'missed' ? `tried this, and it couldn’t be done: ${says}` : says, changed: true })
      menus = false
    }
    throw new Cannot(`I took ${MOST_STEPS} steps in ${began.app} and didn’t get there.`)
  } finally { await presses.end(run, isLit) }
}
const textOf = ({ find = [], writes = [] }: Task, text: Extract<Next, { does: 'write' }>['text']) => ('find' in text ? find[text.find] : writes[text.writes]?.words)
/** A row has the last message in it, and pressing it only opens that chat. So only what's a button or a link by itself is judged by all its words. */
const ofWhole = (asked: ToPress, whole: Whole | undefined) => (whole?.is ? riskOf(asked, 'safe', whole.name, whole.is) : 'safe')

const upper = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)
/** Only the computer knows which button it is. The card gets its name, the exact words, and whose chat it is as that app shows it. */
async function ready(presses: Presses, run: string, task: Task, isIn: number[], { app, sees: { pieces, title } }: Seen, what: Extract<Next, { does: 'press' | 'enter' }>, whole: Whole | undefined): Promise<Holds> {
  const written = isIn.map((at) => task.writes![at]!), longest = task.others ? written.toSorted((a, b) => b.words.length - a.words.length)[0] : undefined, isPress = what.does === 'press'
  const held = isPress && !whole ? undefined : await presses.hold(run, { piece: what.piece, ...(isPress && what.words && { words: what.words }), ...(whole && { name: whole.name }), ...(what.to !== undefined && !isBox(pieces[what.to]?.is) && { to: what.to }), isKey: !isPress, ...(longest && { text: longest.words }) })
  if (!held) throw new Cannot('Something moved there, so nothing was pressed.')
  // They wrote it themselves, and only want it sent. It goes out all the same, so it's all on the card.
  const { id, stood } = held, theirs = longest ? undefined : stood.find(({ goes }) => goes), words = longest?.words ?? theirs?.words, to = held.to && short(withoutCard(held.to), LONGEST_TO), isForOthers = task.others || what.to !== undefined
  const more = [
    ...written.filter((one) => one !== longest).map(({ what: called, words: its }) => ({ name: upper(called), is: its })),
    ...stood.filter((one) => one !== theirs).map(({ name, words: its }) => ({ name: upper(short(name, LONGEST_BOX)) || 'Another box', is: its })),
    // Never guessed: without a name on top of it, they have to look themselves.
    ...(!to && isForOthers ? [{ name: 'To', is: words ? 'I can’t read whose chat this is. Look there first.' : 'I can’t read who this is for. Look there first.' }] : []),
    ...(!to && title && bareName(title) !== bareName(app) ? [{ name: 'Window', is: short(title, LONGEST_TO) }] : []),
  ]
  return { id, app, button: isPress ? short(withoutCard(whole!.is ? whole!.name : what.words ?? pieces[what.piece]!.words)) : '', ...(to && { to }), ...(words && { words }), ...(more.length && { more: more.slice(0, MOST_WRITES) }) }
}
const LONGEST_BOX = 80
