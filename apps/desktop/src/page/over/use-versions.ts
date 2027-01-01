// Other words in the place of the old ones: what changed, the one before, and their own again.
// What happens over the screen: the key, your words, and where they end up.
import { type Body, shortly } from '@kakite/core/kept/thing'
import { theLast } from '@kakite/ui/data/last'
import { goBack, hasFirst, type Made } from '@kakite/ui/data/making'
import { useSave } from '@kakite/ui/use/things'
import type { Selected } from '../../contract.ts'
import type { Act } from './shown.ts'
import type { Take } from './take-how.ts'
import { inEnglish } from './under.ts'
import type { Answering } from './use-answers.ts'
import type { Putting } from './use-put.ts'
import type { Shape } from './use-shape.ts'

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
  const { show, next, meanwhile } = shape
  const { put, writeInstead, dropped } = putting
  const { askToSend } = answers
  const save = useSave()
  /** They're in. How it was before is one press away. Without `asked` they went back themselves. `about`: what they had selected. */
  function changed(made: Made, asked?: string, about_?: Selected) {
    const { note, written } = made,
      { left = [], look: [look] = [] } = written ?? {}
    if (made.old === note.words)
      return meanwhile('It’s already like that', {
        acts: asked === undefined ? [] : [writeInstead(asked)],
        stays: 'long',
      })
    if ((note.body as Body<'note'>).offered)
      return askToSend(
        made,
        `${[look ? `Is “${shortly(look)}” right?` : '', left.length ? `I left out: ${left.join(', ')}.` : ''].filter(Boolean).join(' ') || `${written?.name || 'Changed'}.`}`,
      )
    const acts: Act[] = [
      {
        says: 'What changed',
        does: () => {
          show({ is: 'changes', made, asked: asked ?? '', about: about_ })
        },
        aside: true,
      },
    ]
    if (asked === undefined) acts.push({ says: 'The other one', does: () => void back(note), aside: true })
    else if (hasFirst(note)) acts.push({ says: 'The first one', does: () => void back(note, true), aside: true })
    // "Is this kind?" is easily taken for "make it kinder".
    else if (about_) acts.push({ says: 'Answer instead', does: () => answerInstead(made, asked, about_), aside: true })
    const says = look
        ? `Is “${shortly(look)}” right?`
        : left.length
          ? `I left out: ${left.join(', ')}`
          : written?.name || 'Changed',
      english = written && inEnglish(written)
    meanwhile(english ? `${says}${look ? '' : '.'} ${english}` : says, {
      ...(!look && { mark: 'done' }),
      acts,
      stays: 'long',
    })
  }
  /** They only asked. Their own words go back first. `gone` is there when it was a note of theirs that changed, and otherwise it was only made for this. */
  function answerInstead({ note, gone }: Made, asked: string, about_: Selected) {
    const made = goBack(note)
    if (made)
      void put(made.note.words, {
        goes: 'ours',
        old: made.old,
        after: () => {
          if (gone) void save(made.note).catch(() => {})
          else dropped(made.note)
          void take(asked, { wants: 'answer', about: about_ })
        },
      })
  }
  /** Another version of it, without asking anybody. */
  async function back(note: Made['note'], toTheFirst = false) {
    const made = goBack(note, toTheFirst)
    if (!made) return next()
    theLast.is(note.id)
    void save(made.note).catch(() => {})
    await put(made.note.words, { goes: 'ours', old: made.old, of: made, after: () => changed(made) })
  }
  /** Their own words again, however often they were changed since. What they signed can still be written, if that's what it was. */
  function mineBack({ note }: Made, asked: string) {
    const made = goBack(note, true)
    if (!made) return next()
    theLast.is(note.id)
    void save(made.note).catch(() => {})
    void put(made.note.words, {
      goes: 'ours',
      old: made.old,
      after: () => meanwhile('Yours is back', { mark: 'done', acts: [writeInstead(asked)], stays: 'long' }),
    })
  }

  return {
    changed,
    answerInstead,
    back,
    mineBack,
  }
}
export type Versions = ReturnType<typeof useVersions>
