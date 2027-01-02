// What Kakite could do with what's in front of them: one line, and it goes by itself. A no has two ways to end it for good, and each of them can be taken back.
// Only the words and the answers. When one may come, and what became of it, is decided in `core/now`.
import { isToSign, marksTip, offerSays, OFFERS_NOTHING, type Asks, type Offered } from '@kakite/core/now/offered'
import { LIMIT, MARKED, type Offer as What } from '@kakite/core/now/offers'
import { FileText, Hand } from 'lucide-react'
import { AppMark } from '../parts/app-mark.tsx'
import { useEngine } from '../use/provider.tsx'
import { Line, undoes } from './line.tsx'
import { Question, type Answer } from './question.tsx'

/** `rest`: it was left alone three times in a row, so it stops, and says so once. */
export type OfferIs = 'ask' | 'declined' | 'never' | 'nothing' | 'rest'
export const whatOf = (offered: Offered): What =>
  offered.kind === 'app' ? { kind: 'app', app: offered.app } : { kind: offered.kind }

/** It goes by itself, and how long that takes can be seen. */
const passes = (ms: number) => ({ goesIn: ms, leftMs: ms })
const iconOf = (offered: Asks) => {
  const app = offered.kind === 'date' ? offered.calendar : offered.kind === 'typing' ? undefined : offered.app
  if (app) return { icon: <AppMark app={app} name="" small />, isOwnIcon: app === 'notes' }
  const Icon = offered.kind === 'letter' || offered.kind === 'form' ? FileText : Hand
  return { icon: <Icon size={25} strokeWidth={2.1} aria-hidden />, isDark: true }
}

export function Offer({
  offered,
  is,
  keys,
  isOnCamera,
  accept,
  to,
  gone,
}: {
  offered: Asks
  is: OfferIs
  /** What they press for it on this computer. */ keys: readonly string[]
  /** They're seen already, so there's nothing to open first: they just sign. And then it doesn't go by itself either. */
  isOnCamera: boolean
  accept: () => void
  to: (next: OfferIs) => void
  gone: () => void
}) {
  const { offers } = useEngine(),
    what = whatOf(offered),
    { why, what: says, isTheirs, never, off } = offerSays(offered),
    its = { ...iconOf(offered), gone }
  const resumes = (one: What) => () => {
    offers.note(one, 'resume')
    gone()
  }
  if (is === 'declined')
    return (
      <Question
        {...its}
        {...passes(LIMIT.declineMs)}
        offer="ask"
        says="OK."
        answers={[
          {
            says: never,
            does: () => {
              offers.note(what, 'never')
              to('never')
            },
          },
          {
            says: 'Never offer anything',
            does: () => {
              offers.turn(false)
              to('nothing')
            },
          },
        ]}
      />
    )
  if (is === 'never' || is === 'nothing')
    return (
      <Question
        {...its}
        {...passes(LIMIT.declineMs)}
        offer="told"
        why="You can change it in You"
        says={is === 'never' ? off : OFFERS_NOTHING}
        answers={[
          undoes(
            is === 'never'
              ? resumes(what)
              : () => {
                  offers.turn(true)
                  gone()
                },
          ),
        ]}
      />
    )
  if (is === 'rest')
    return (
      <Question
        {...its}
        {...passes(LIMIT.hintMs)}
        offer="told"
        why={says}
        says="I won’t offer this any more."
        answers={[{ says: 'Go on offering', does: resumes({ kind: offered.kind }) }]}
      />
    )
  const isSigned = isToSign(offered.kind),
    yes: Answer = isSigned
      ? {
          says: 'Sign',
          isMain: true,
          shows: (
            <>
              <Hand size={19} strokeWidth={2.2} aria-hidden />
              Sign{keys.length > 0 && <kbd>{keys.join(' ')}</kbd>}
            </>
          ),
          does: accept,
        }
      : { says: 'Yes', isMain: true, does: accept }
  return (
    <Question
      {...its}
      offer="ask"
      why={why}
      says={says}
      isTheirs={isTheirs}
      orElse={isTheirs && 'or anything else'}
      leftMs={isOnCamera ? undefined : LIMIT.hintMs}
      answers={[...(isSigned && isOnCamera ? [] : [yes]), { says: 'Not now', does: () => to('declined') }]}
    />
  )
}

/** They've marked something, and nothing asks them anything. It only says how it goes on. */
export const MarksTip = ({ keys, gone }: { keys: string[]; gone: () => void }) => (
  <Line says={marksTip(keys)} keys={keys} lasts={MARKED.staysMs} gone={gone} isBeside />
)

/** They've pressed it, and the camera is there. Nothing for notes and documents: whatever they sign there is written. */
export function exampleOf(offered: Offered | undefined) {
  const { what, isTheirs } = offered && offered.kind !== 'marked' ? offerSays(offered) : {}
  return isTheirs ? (
    <span className="offer-example">
      <span>{what}</span>or anything else
    </span>
  ) : undefined
}
