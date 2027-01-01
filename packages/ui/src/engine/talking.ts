// Every talk that's on: in person, in a meeting, by link, or what plays. It's a fact for everybody else, and its signer takes turns with the others.
import type { Facts } from '@kakite/core/now/now'
import type { Talk } from '@kakite/core/talk/talk'
import type { Engine } from './engine.ts'
import { sharesSigner } from './shares.ts'

type On = NonNullable<Facts['talk']>
type Is =
  | Pick<On, 'with' | 'app'>
  /** A video, a lesson, a voice message. Nobody's there to answer, so it isn't a talk for anybody else. */
  | { with: 'sound' }

export function newTalking(engine: Engine) {
  let on: readonly On[] = [],
    many = 0
  const tells = () => engine.first.put({ talk: on.at(-1) })
  return {
    begins(talk: Talk, is: Is) {
      const id = `talk:${(many += 1)}`,
        its = is.with === 'sound' ? undefined : { ...is, id, with: is.with },
        shares = sharesSigner(engine, { id, why: its ? 'people' : 'sound', otherwise: 'wait' }),
        signs = () => shares.with(talk.now.signer),
        stops = talk.listen(signs)
      const isWith = (isThere: boolean) => {
        if (!its || on.includes(its) === isThere) return
        on = isThere ? [...on, its] : on.filter((one) => one !== its)
        tells()
      }
      isWith(true)
      signs()
      return {
        /** Whether anybody's there yet. Until then nobody is talked with. */ isWith,
        ends() {
          isWith(false)
          stops()
          shares.ends()
        },
      }
    },
  }
}
