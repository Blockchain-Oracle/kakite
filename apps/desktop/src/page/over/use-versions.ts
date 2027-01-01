// Other words in the place of the old ones: what there is to say about them first, and then every way it was put, to pick from.
import { isQuestion } from '@kakite/core/kept/job'
import { type Body, shortly } from '@kakite/core/kept/thing'
import { theLast } from '@kakite/ui/data/last'
import { goBack, type Made } from '@kakite/ui/data/making'
import { versionsOf } from '@kakite/ui/data/versions'
import type { Act } from '@kakite/ui/moments/line'
import { useSave } from '@kakite/ui/use/things'
import type { Selected } from '../../contract.ts'
import type { Versioned } from './shown.ts'
import type { Take } from './take-how.ts'
import { inEnglish, withoutThose } from '@kakite/ui/data/written-says'
import type { Answering } from './use-answers.ts'
import type { Putting } from './use-put.ts'
import type { Shape } from './use-shape.ts'

/** What they signed for it, and what they had selected then. Without them they only went back to another one. */
type Wish = { asked?: string | undefined; about?: Selected | undefined }

export function useVersions({
  shape,
  putting,
  answers,
  take,
}: {
  shape: Shape
  putting: Putting
  answers: Answering
  take: Take
}) {
  const { show, next, meanwhile, sessionRef } = shape
  const { put, writeInstead, dropped } = putting
  const { askToSend } = answers
  const save = useSave()

  /** They're in. What may be wrong about them is said first. */
  function changed(made: Made, asked?: string, about?: Selected) {
    const { note, written } = made,
      { left = [], look: [look] = [], name } = written ?? {},
      wish = { asked, about }
    if (made.old === note.words)
      return meanwhile(name === 'Shorter' ? 'That’s as short as it gets.' : 'It’s already like that.', {
        // With something selected it was surely about that, and not words to write.
        acts: asked === undefined || about ? [] : writeInstead(asked),
      })
    const unsure = look ? `Is “${shortly(look)}” right?` : '',
      without = left.length ? withoutThose(left) : ''
    if ((note.body as Body<'note'>).offered)
      return askToSend(made, [unsure, without].filter(Boolean).join(' ') || `${name || 'Changed'}.`)
    const fine = () => stand(made, wish)
    if (unsure)
      return meanwhile(unsure, {
        marks: look,
        acts: [
          { says: 'Yes', does: fine },
          { says: 'Put mine back', does: () => void turn(made, 0, wish) },
        ],
        stays: 'long',
      })
    if (without)
      return meanwhile(without, {
        acts: [
          {
            says: 'Put it back in',
            does: () =>
              void take(`Put ${left.map((its) => `“${its}”`).join(' and ')} back in.`, {
                typed: true,
                wants: 'change',
              }),
          },
          { says: 'That’s fine', does: fine },
        ],
        stays: 'long',
      })
    fine()
  }

  /** Every way it was put, and the one that stands there. */
  function stand(made: Made, { asked, about }: Wish) {
    const has = versionsOf(made.note)
    if (!has) return next()
    const acts: Act[] =
      asked === undefined
        ? []
        : has.at === 0
          ? writeInstead(asked)
          : // "Is this kind?" is easily taken for "make it kinder".
            about && isQuestion(asked)
            ? [{ says: 'Answer instead', does: () => answerInstead(made, asked, about) }]
            : []
    const its: Versioned = {
      is: 'versions',
      ...has,
      small: (made.written && inEnglish(made.written)) || undefined,
      acts,
      pick: (at) => void turn(made, at, { asked, about }),
      next,
    }
    show(sessionRef.current ? { is: 'signing', stays: true, under: its } : its)
  }

  /** Another version of it takes the place of the one that's there. Nobody is asked for it. */
  async function turn({ note }: Made, at: number, wish: Wish) {
    const made = goBack(note, at)
    if (!made) return next()
    theLast.is(note.id)
    void save(made.note).catch(() => {})
    await put(made.note.words, { goes: 'ours', old: made.old, of: made, after: () => stand(made, wish) })
  }

  /** They only asked. What was there before goes back first. `gone` is there when it was a note of theirs that changed, and otherwise it was only made for this. */
  function answerInstead({ note, gone, old }: Made, asked: string, about: Selected) {
    const made = goBack(
      note,
      versionsOf(note)?.all.findIndex(({ words }) => words === old),
    )
    if (made)
      void put(made.note.words, {
        goes: 'ours',
        old: made.old,
        after: () => {
          if (gone) void save(made.note).catch(() => {})
          else dropped(made.note)
          void take(asked, { wants: 'answer', about })
        },
      })
  }

  return { changed }
}
export type Versions = ReturnType<typeof useVersions>
