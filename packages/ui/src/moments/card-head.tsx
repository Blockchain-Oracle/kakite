// The top of a card: who gets it, and where it stands. And its words with the line that runs while it can still be taken back.
import { LEAVES_AFTER_MS } from '@kakite/core/cards/card'
import type { MyCard } from '@kakite/core/kept/kept'
import { Send, Undo2, Zap } from 'lucide-react'
import { type CSSProperties, type Ref } from 'react'
import { calledOn, isSend, names, titleOf, whereTo } from '@kakite/core/cards/says'
import { type Status } from './card.tsx'
import { useWordChange } from './dispute.tsx'
import { WithGaps } from './gaps.tsx'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'

export function State({ status, reading }: Status) {
  return (
    <small className="approval-state" role="status">
      <span data-reading={reading || undefined}>{status}</span>
    </small>
  )
}
export const CardHead = ({
  card,
  where,
  isAbout,
  ...status
}: { card: MyCard; where?: Ref<HTMLDivElement>; isAbout?: boolean } & Status) => (
  <div className="who" ref={where} data-checking={Boolean(status.status) || undefined}>
    <CardMark card={card} />
    <span>
      <ForWhom card={card} isAbout={isAbout} />
    </span>
    <State {...status} />
  </div>
)
/** Who it's for and where it goes, the same wherever a yes can be given. An address that didn't come from them says so. */
export function ForWhom({ card, isAbout }: { card: MyCard; isAbout?: boolean | undefined }) {
  const found = card.to.filter((one) => one.found),
    // Before something is gone for good, that stands there. Its logo says already which app it's in.
    // An answer says what it's about, and so does what they picked. Anything else has that over its words.
    where = (card.forGood && card.about) || [isAbout && card.about, whereTo(card)].filter(Boolean).join(' · ')
  return (
    <>
      <b>{card.to.length ? names(card) : titleOf(card)}</b>
      {where && <small>{where}</small>}
      {found.length > 0 && (
        <small className="found">
          {found.length === card.to.length ? 'This address' : names({ to: found })} came from something I read, not from
          you.
        </small>
      )}
    </>
  )
}
export const CardMark = ({ card }: { card: MyCard }) =>
  card.to[0] ? (
    <PersonMark name={calledOn(card.to[0])} logo={card.logo} />
  ) : card.logo ? (
    <AppMark app={card.logo} name={card.app ?? ''} />
  ) : (
    <span className="mark">{isSend(card) ? <Send size={20} aria-hidden /> : <Zap size={20} aria-hidden />}</span>
  )

// A sliced inline background follows the text through wrapping and font
// changes. Its right edge stays put as the line recedes from the first word.
export function Marked({
  card,
  gaps,
  now,
  left,
  swap,
}: {
  card: MyCard
  gaps: string[]
  now: number
  left: number | undefined
  swap: ReturnType<typeof useWordChange>['show']
}) {
  const changed = swap(card)
  const remaining = left ?? (card.until !== undefined ? Math.min(LEAVES_AFTER_MS, card.until - now) : 0)
  if (card.stands !== 'counting' || remaining <= 0) return changed ?? <WithGaps words={card.words} gaps={gaps} />
  return (
    <span
      className="approval-line"
      style={{ '--remaining': `${(remaining / LEAVES_AFTER_MS) * 100}%` } as CSSProperties}
    >
      {changed ?? card.words}
    </span>
  )
}

export function Undo({ back }: { back: () => void }) {
  return (
    <button type="button" className="approval-undo" title="Undo" aria-label="Undo" onClick={back}>
      <Undo2 size={23} aria-hidden />
    </button>
  )
}
