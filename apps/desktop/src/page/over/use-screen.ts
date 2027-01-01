// What's on their screen: keeping the picture with the drawing, and what there is to say when it couldn't be looked at.
// What happens over the screen: the key, your words, and where they end up.
import { type Unseen } from '@kakite/core/asking/seeing'
import { asPicture } from '@kakite/ui/parts/drawn'
import { mac } from '../bridge.ts'
import type { Act } from './shown.ts'
import type { Take } from './take-how.ts'
import type { Putting } from './use-put.ts'
import type { Shape } from './use-shape.ts'

export function useScreen({ shape, putting, take }: { shape: Shape; putting: Putting; take: Take }) {
  const { roundRef, appRef, show, next, line, open } = shape
  const { letMe, writeInstead } = putting
  async function keepIt() {
    const mine = show({ is: 'writing', words: 'Keep it' }),
      seen = await mac.ask('pictureWithMarks')
    if (mine !== roundRef.current) return
    if ('why' in seen)
      return line(seen.why === 'closed' ? 'I didn’t keep it' : 'That was another window', {
        acts: [{ says: 'Try again', does: () => void keepIt() }],
        stays: 'long',
      })
    await mac.ask('saveDrawing', await (await asPicture(seen)).arrayBuffer())
    if (mine === roundRef.current)
      line('It’s in your Pictures', {
        mark: 'done',
        acts: [
          {
            says: 'Show me',
            does: () => {
              void mac.ask('showDrawing')
              next()
            },
          },
        ],
        stays: 'long',
      })
  }

  /** They meant something there, and I couldn't look. */
  function notSeen({ unseen, what = '' }: Unseen, words: string, typed: boolean, target?: string) {
    const go = (sees: 'yes' | 'pick') => () => void take(words, { typed, sees, target }),
      write = writeInstead(words, undefined, target)
    const anyway = (how: 'once' | 'always'): Act => ({
      says: how === 'once' ? 'Just this once' : 'Always here',
      does: () => void mac.ask('lookAnyway', how).then(go('yes')),
      aside: how === 'always',
    })
    if (unseen === 'closed') return line('I didn’t look', { acts: [write], stays: 'long' })
    if (unseen === 'ask')
      return line(`Shall I look at ${appRef.current || 'this window'}?`, {
        acts: [{ says: 'Look', does: go('yes') }, write],
        stays: 'long',
      })
    if (unseen === 'notAllowed')
      return line('I can’t see your screen yet', {
        acts: [
          { says: 'Let me', does: () => void letMe('', go('yes')) },
          { says: 'Show me once', does: go('pick'), aside: true },
          write,
        ],
        stays: 'long',
      })
    if (unseen === 'never')
      return line('You told me never to look', {
        acts: [{ says: 'Change that', does: () => open('/you/sees') }, write],
        stays: 'long',
      })
    if (unseen === 'leftOut')
      return line(`You told me never to look at ${what}`, {
        mark: 'lock',
        acts: [anyway('once'), anyway('always'), write],
        stays: 'long',
      })
    if (unseen === 'private') return line('I never look at banks or passwords', { mark: 'lock', stays: 'long' })
    if (unseen === 'privateWindow') return line('I never look in private windows', { mark: 'lock', stays: 'long' })
    line('I need a picture of it', { acts: [{ says: 'Show it to me', does: go('pick') }, write], stays: 'long' })
  }

  return {
    keepIt,
    notSeen,
  }
}
export type Seeing = ReturnType<typeof useScreen>
