// They want something forgotten.
import { isPerson } from '@kakite/core/memory/keeping'
import { askToForgetAll, asForgotten, linesToForget } from '@kakite/core/memory/forgetting'
import { lineOf } from '@kakite/core/memory/says'
import { isTheirOwn } from '@kakite/core/memory/along'
import { bareName, MOST_FACT } from '@kakite/core/kept/thing'
import { text, tool } from '../tool.ts'
import { asWish, CHOOSE, isIn, wordsIn } from '../wish.ts'

export const forget = tool({
  name: 'forget',
  description:
    'They want something forgotten that you remember: "Forget that I work at the library." "Forget Daniel." "what": the line itself, word for word, or who it is, the way they call them, or "everything". Nothing else of theirs is deleted by this.',
  takes: { what: text },
  looks: false,
  run: asWish((args, { all, said, isAmbiguous }) => {
    const what = wordsIn(args, 'what', MOST_FACT),
      isAll = bareName(what) === 'everything',
      its = linesToForget(all, isAll ? 'everything' : { line: what }),
      who = its.length ? its : linesToForget(all, { called: what })
    if (!isAll && (isAmbiguous(what) || who.filter(isPerson).length > 1)) return CHOOSE
    if (!who.length) return { tells: { nothing_there: 'You don’t remember anything like that.' } }
    // All of it is never forgotten by one word. And a line they didn't name themselves goes only when they say so.
    const isNamed = who.every((one) =>
      isPerson(one)
        ? isIn(one.words, said) || (one.body.name !== undefined && isIn(one.body.name, said))
        : isTheirOwn(one.words, said) ||
          ((one.body as { about?: string }).about !== undefined &&
            isIn(String((one.body as { about?: string }).about), said)),
    )
    return {
      changes: asForgotten(who),
      done: { forgotten: who.length },
      ...(isAll
        ? { asks: { says: askToForgetAll(all), yes: 'Forget everything' } }
        : !isNamed && {
            asks: {
              says: `Shall I forget this? ${who.map(lineOf).join(' ')}`.slice(0, 2 * MOST_FACT),
              yes: 'Forget it',
            },
          }),
    }
  }),
})
