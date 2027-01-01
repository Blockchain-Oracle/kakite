// They never want to hear of somebody, unless they begin.
import { tellQuiet } from '@kakite/core/memory/keeping'
import { calledAs } from '@kakite/core/memory/who'
import { inside } from '@kakite/core/memory/never'
import { MOST_NAME } from '@kakite/core/kept/thing'
import { text, tool } from '../tool.ts'
import { asWish, CHOOSE, isIn, wordsIn } from '../wish.ts'

export const neverBringUp = tool({
  name: 'never_bring_up',
  description:
    'They never want to hear of somebody from you unless they begin: "Never bring up Tom." "again": they may be brought up again.',
  takes: { who: text, again: { type: 'boolean' } },
  looks: false,
  run: asWish((args, { all, said, from, isAmbiguous }) => {
    const who = wordsIn(args, 'who', MOST_NAME),
      isAgain = args.again === true
    if (!who) return { tells: { did_not_work: 'Say who.' } }
    if (isAmbiguous(who)) return CHOOSE
    const change = tellQuiet(all, who, !isAgain, from),
      called = inside(calledAs(who))
    if (!change) return { tells: { done: true, note: 'It was like that already.' } }
    return {
      changes: [change],
      done: { done: true },
      ...((isAgain || !isIn(who, said)) && {
        asks: {
          says: isAgain ? `May I bring up ${called} again?` : `Shall I never bring up ${called}?`,
          yes: isAgain ? 'You may' : 'Never',
        },
      }),
    }
  }),
})
