// Your words are written, and they aren't in the box: there was none, you typed there meanwhile, or it can only be read.
import { shortly } from '@kakite/core/kept/thing'
import { useAudience } from '@kakite/ui/look/audience'
import { Line, Pills, WAITS_MS, type Act } from '@kakite/ui/moments/line'
import { useSignedAnswers } from '@kakite/ui/moments/signed-answers'
import { Copied, YourWords } from '@kakite/ui/moments/words'
import { usePasses } from '@kakite/ui/use/passes'
import { useState } from 'react'
import { mac } from '../bridge.ts'
import type { Now } from './shown.ts'

type Waiting = Extract<Now, { is: 'waits' }>
/** `words`: they're shown too, because nobody has seen them yet. */
const WHY: Record<Waiting['why'], { says: string; words?: true; goes?: string }> = {
  nowhere: { says: 'Click a box, and it goes in.', words: true },
  elsewhere: { says: 'You’re somewhere else now.', words: true, goes: 'Put it here' },
  changed: { says: 'You were typing, so I left it.', goes: 'Put mine in' },
  readOnly: { says: 'Those can only be read. Here’s mine.', words: true },
  tooLong: { says: 'That’s too much for one go. This is the first part.', words: true },
  link: { says: 'The link in it would go.', goes: 'Change it anyway' },
  orders: { says: 'Something there gave me orders. Is this what you meant?', words: true, goes: 'Put it here' },
}

export function Waits({
  words,
  why,
  copied,
  link,
  of,
  instead,
  isOnCamera,
  put,
  toOpen,
  away,
}: Waiting & {
  isOnCamera: boolean
  put: () => void
  /** There's no box for it yet. */ toOpen: { isReply: boolean; open: () => void } | undefined
  away: () => void
}) {
  const { quiet } = useAudience(),
    [isShown, show] = useState(!quiet),
    [isCopied, setIsCopied] = useState(false),
    { goes, words: shows } = WHY[why],
    says = link ? `The link on “${shortly(link)}” would go.` : WHY[why].says,
    name = of?.written?.name
  // They go on signing, and every sentence joins the one before. It lies here as long as the camera is on.
  // An answer to a line they selected has a place to go to, and that one is offered.
  if (why === 'nowhere' && (copied || isCopied) && !toOpen?.isReply)
    return (
      <Lasting away={isOnCamera ? undefined : away}>
        <YourWords words={isShown ? words : ''} more={instead && <Instead does={instead} />}>
          <Copied />
        </YourWords>
      </Lasting>
    )
  const acts: Act[] = [
    ...(why === 'link' ? [{ says: 'Leave mine', does: away }] : []),
    ...(goes ? [{ says: why === 'link' && name ? `${name} anyway` : goes, does: put, isMain: why !== 'link' }] : []),
    ...(toOpen
      ? [{ says: toOpen.isReply ? 'Open the reply' : 'Find a place', does: toOpen.open, isMain: toOpen.isReply }]
      : []),
    ...(why === 'link'
      ? []
      : [
          {
            says: isCopied ? 'Copied' : 'Copy',
            does: () => {
              void mac.ask('copy', words)
              setIsCopied(true)
            },
          },
        ]),
  ]
  return (
    <Line
      says={copied && why !== 'readOnly' ? `${says} It’s copied.` : says}
      words={shows && isShown ? words : undefined}
      acts={shows && !isShown ? [{ says: 'Show words', does: () => show(true), isMain: true }] : acts}
      stays="waits"
      gone={away}
    />
  )
}

function Instead({ does }: { does: () => void }) {
  const acts: Act[] = [{ says: 'Do it instead', does, isMain: true }]
  useSignedAnswers(acts, false)
  return <Pills acts={acts} />
}
function Lasting({ away, children }: { away: (() => void) | undefined; children: React.ReactNode }) {
  usePasses(away && WAITS_MS, away ?? (() => {}))
  return children
}
