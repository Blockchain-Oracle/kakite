// Does something in another app, one step at a time: looks at its window, asks which box or button comes next, does that, and looks again. The last press, the one that others see, is only made ready here.
import { Cannot } from '@kakite/core/deeds/deed'
import type { DidHere, With } from '@kakite/core/deeds/index'
import {
  isBox,
  isSameText,
  isSecret,
  kindOf,
  MOST_ON_CARD,
  MOST_STEPS,
  NOT_IN_A_PAGE,
  riskier,
  riskOf,
  SEARCHES,
  type Before,
  type Held,
  type Holds,
  type Next,
  type Presses,
  type Task,
  type ToPress,
  type Whole,
} from '@kakite/core/deeds/pressing'
import { toSend, withoutCard, withoutCards, type Piece } from '@kakite/core/asking/seeing'
import { bareName } from '@kakite/core/kept/thing'

/** A row to choose from often has the last message in it, and that's nobody's business here. */
const LONGEST_NAME = 120,
  LONGEST_TO = 200,
  LONGEST_CHOICE = 40
const short = (words: string, most = LONGEST_NAME) => {
  const one = words.trim().replaceAll(/\s+/g, ' ')
  return one.length > most ? `${one.slice(0, most - 1)}…` : one
}
export const STOPPED = 'They stopped it.'
/** There's no way in: this computer doesn't have the app, or nobody is signed in there. */
export class Shut extends Cannot {}
const YOURS = 'That one is theirs to press: money, a password or a permission. It’s lit up.'

const A_CODE = 'I don’t write passwords or codes. That box is yours.'
/** The card couldn't say what it is, and nobody could see whether it's still the same one. */
const NO_NAME =
  'That button has no name, so I can’t say what it does. It’s lit up. If it’s the right one, it’s theirs to press.'

export type Asks = { next: (asked: ToPress) => Promise<Next>; isStopped: () => boolean }
type Seen = { app: string; sees: { title?: string | undefined; pieces: Piece[] } }

/** `page`: where it is in a browser, when this computer doesn't have the app. `wrote`: what the same request had written before, in another go. `notInPages`: the words come from what was read in their apps, and nobody has asked them yet. */
export async function workInApp(
  presses: Presses,
  {
    app: wanted,
    page,
    wrote,
    notInPages,
    ...task
  }: With<'use'> & { page?: string; wrote?: string[]; notInPages?: boolean },
  { next, isStopped }: Asks,
): Promise<DidHere> {
  let began = await presses.begin(wanted)
  if ('cannot' in began && began.isMissing && page) began = await presses.begin({ page })
  if ('cannot' in began) throw began.isMissing ? new Shut(began.cannot) : new Cannot(began.cannot)
  const { run } = began
  let isLit = false
  try {
    if (notInPages && began.isBrowser && task.writes?.length) throw new Cannot(NOT_IN_A_PAGE)
    const done: Before[] = [],
      isIn: number[] = []
    let menus = false,
      last = ''
    for (let step = 0; step < MOST_STEPS; step += 1) {
      const seen = await presses.look(run, menus)
      if ('cannot' in seen) throw new Cannot(seen.cannot)
      if (page && seen.isOut) throw new Shut('Nobody is signed in there.')
      if (done.length) done[done.length - 1]!.changed = seen.changed
      if (isStopped()) throw new Cannot(STOPPED)
      // Every name that leaves here comes from what may leave, and that has no card numbers in it.
      const sees = toSend(seen.sees) as typeof seen.sees,
        asked: ToPress = { task, app: seen.app, sees, before: done, isIn, ...(wrote && { wrote }) },
        what = await next(asked),
        of = (at: number) => sees.pieces[at]?.words ?? '',
        isNamed = (at: number) => ['button', 'link', 'menu item'].includes(sees.pieces[at]?.is ?? '')
      if (isStopped()) throw new Cannot(STOPPED)
      if (what.does === 'done')
        return {
          said: `${began.app}: ${done.map(({ did }) => did).join(', ') || 'it was like that already'}.${isIn.length < (task.writes?.length ?? 0) ? ' Not everything was written.' : ''}`,
        }
      if (what.does === 'cannot') {
        // What isn't in the window is often in the menu at the top.
        if (!menus) {
          menus = true
          continue
        }
        throw new Cannot(what.why)
      }
      if (what.does === 'which') {
        isLit = true
        await presses.light(run, what.pieces)
        return {
          said: `Nothing was pressed. These fit equally well, and are lit up with their numbers: ${what.pieces.map((at, i) => `${i + 1}. “${short(of(at), LONGEST_CHOICE)}”`).join(' ')}. Ask which one.`,
        }
      }
      const { does, piece } = what,
        its = seen.sees.pieces[piece],
        name = short(
          what.does === 'press' && what.words ? what.words : of(piece),
          isNamed(piece) ? LONGEST_NAME : LONGEST_CHOICE,
        ),
        same = JSON.stringify([does, name, does === 'write' ? what.text : ''])
      if (!its) throw new Cannot('That button is gone.')
      if (same === last && !done.at(-1)?.changed) throw new Cannot(`I pressed “${name}” and nothing changed there.`)
      last = same
      const spot = { piece, ...(what.does === 'press' && what.words && { words: what.words }) },
        whole = does === 'press' ? await presses.whole(run, spot) : undefined
      if (does === 'press' || does === 'enter') {
        // Decided once more here, with what's really in the window. It can only become more careful.
        const isSearch = does === 'enter' && its.is === SEARCHES && !isIn.length,
          judged =
            does === 'enter'
              ? isSearch
                ? what.risk
                : riskier(what.risk, 'waits')
              : riskier(
                  riskOf(asked, what.risk, of(piece) && !('words' in what && what.words) ? of(piece) : name, its.is),
                  ofWhole(asked, whole, its.is),
                )
        if (judged !== 'safe') {
          isLit = true
          await presses.light(run, [piece])
          if (judged === 'theirs') throw new Cannot(`${YOURS} It’s called “${name}”.`)
          if (whole && !whole.name.trim()) throw new Cannot(NO_NAME)
          return {
            said: `One press is left in ${seen.app}, and it waits for their yes.`,
            holds: await ready(
              presses,
              run,
              { ...task, ...(wrote && { wrote }) },
              isIn,
              { app: seen.app, sees },
              what,
              whole,
            ),
          }
        }
      }
      if (what.does === 'write' && isSecret(its.words)) throw new Cannot(A_CODE)
      const words = what.does === 'write' ? textOf(task, what.text) : undefined
      const did =
        what.does === 'press' && !whole
          ? { is: 'missed' as const }
          : await presses.act(
              run,
              what.does === 'write'
                ? { does: 'write', piece, words: words ?? '', isFind: 'find' in what.text }
                : what.does === 'press'
                  ? { does: 'press', ...spot, name: whole!.name }
                  : { does: what.does, piece },
            )
      if (did.is === 'stop') throw new Cannot(did.why)
      if (did.is === 'did' && what.does === 'write' && 'writes' in what.text) isIn.push(what.text.writes)
      const called = `“${name || 'a box'}”`,
        says = {
          press: `pressed ${called}`,
          enter: `pressed Return in ${called}`,
          show: `scrolled to ${called}`,
          write: `wrote “${short(words ?? '')}” into ${called}`,
        }[does]
      done.push({ did: did.is === 'missed' ? `tried this, and it couldn’t be done: ${says}` : says, changed: true })
      menus = false
    }
    throw new Cannot(`I took ${MOST_STEPS} steps in ${began.app} and didn’t get there.`)
  } finally {
    await presses.end(run, isLit)
  }
}
const textOf = ({ find = [], writes = [] }: Task, text: Extract<Next, { does: 'write' }>['text']) =>
  'find' in text ? find[text.find] : writes[text.writes]?.words
/** Judged by all its words, and by where it stands: a row in a list only opens something. */
const ofWhole = (asked: ToPress, whole: Whole | undefined, its?: string) =>
  whole ? riskOf(asked, 'safe', whole.name, kindOf(whole, its)) : 'safe'

const upper = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)
/** Only the computer knows which button it is. The card gets its name, and whose chat it is as that app shows it. Its own words are only what we wrote there. What lay there before is said beside it, as something that may go out too. */
async function ready(
  presses: Presses,
  run: string,
  task: Task & { wrote?: string[] },
  isIn: number[],
  { app, sees: { pieces, title } }: Seen,
  what: Extract<Next, { does: 'press' | 'enter' }>,
  whole: Whole | undefined,
): Promise<Holds> {
  const written = isIn.map((at) => task.writes![at]!),
    lies = task.others && !written.length ? liesIn(pieces, task.wrote) : undefined,
    mine = task.others ? written.toSorted((a, b) => b.words.length - a.words.length)[0] : undefined,
    isPress = what.does === 'press',
    longest = mine ?? (lies === undefined ? undefined : { what: 'message', words: lies })
  const held =
    isPress && !whole
      ? undefined
      : await presses.hold(run, {
          piece: what.piece,
          ...(isPress && what.words && { words: what.words }),
          ...(whole && { name: whole.name }),
          ...(what.to !== undefined && !isBox(pieces[what.to]?.is) && { to: what.to }),
          isKey: !isPress,
          ...(longest && { text: longest.words }),
        })
  if (!held) throw new Cannot('Something moved there, so nothing was pressed.')
  // Kakite put it there before this began. It's only ours to say if that's what this press sends, to the letter.
  const isLying = (one: Held['stood'][number]) => one.goes && lies !== undefined && isSameText(one.words, lies),
    isOurs = mine !== undefined || held.stood.some(isLying)
  const { id, hasMore } = held,
    words = isOurs ? longest?.words : undefined,
    to = held.to && short(withoutCard(held.to), LONGEST_TO),
    row = held.row && short(withoutCard(held.row), LONGEST_CHOICE),
    stood = shown(held.stood.filter((one) => !isLying(one)))
  // What they have to know comes first, so it's never what gets cut off.
  const all = [
      // Never guessed: without a name on top of it, they have to look themselves.
      ...(!to && !row && (task.others || what.to !== undefined)
        ? [
            {
              name: 'To',
              is: words
                ? 'I can’t read whose chat this is. Look there first.'
                : 'I can’t read who this is for. Look there first.',
            },
          ]
        : []),
      ...(row ? [{ name: 'In the row', is: row }] : []),
      ...(!to && title && bareName(title) !== bareName(app) ? [{ name: 'Window', is: short(title, LONGEST_TO) }] : []),
      ...(hasMore
        ? [{ name: 'Also there', is: 'Something else is written there that I can’t show here. Look there first.' }]
        : []),
      ...stood
        .filter(({ goes }) => goes)
        .map(({ name, is }) => ({ name: 'In the box, and may go out with it', is: name ? `${name}: ${is}` : is })),
      ...written
        .filter((one) => one !== longest)
        .map(({ what: called, words: its }) => ({ name: upper(called), is: its })),
      ...stood.filter(({ goes }) => !goes).map(({ name, is }) => ({ name: upper(name) || 'Another box', is })),
    ],
    more =
      all.length > MOST_ON_CARD
        ? [
            ...all.slice(0, MOST_ON_CARD - 1),
            {
              name: 'And more',
              is: `${all.length - MOST_ON_CARD + 1} more boxes there have something in them. Look there first.`,
            },
          ]
        : all
  return {
    id,
    app,
    button: isPress ? short(withoutCard(whole!.name)) : '',
    ...(to && words && !more.length && { isSeen: true }),
    ...(to && { to }),
    ...(words && { words }),
    ...(more.length && { more }),
  }
}
/** Something Kakite wrote earlier lies in a box there, just as it was. */
const liesIn = (pieces: Piece[], wrote: string[] = []) =>
  wrote.findLast((words) => pieces.some(({ is, now }) => isBox(is) && now !== undefined && isSameText(now, words)))
const LONGEST_BOX = 80,
  LONGEST_STOOD = 5_000
/** What's in a box that we didn't fill is theirs. A code or a card's numbers never leave this computer, also not for the card. */
function shown(stood: Held['stood']) {
  const plain = withoutCards(stood.map(({ words }) => words))
  return stood.map(({ name, goes }, i) => ({
    goes,
    name: short(withoutCard(name), LONGEST_BOX),
    is: isSecret(name)
      ? 'Something is filled in. I don’t show it here.'
      : plain[i]!.length > LONGEST_STOOD
        ? `${plain[i]!.slice(0, LONGEST_STOOD)}… There’s more of it there.`
        : plain[i]!,
  }))
}
