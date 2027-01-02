// A video, a lesson or a voice message: whoever signs it, and under them only its words. Nothing can be asked back, so there's nothing to press.
import type { Talk, Theirs } from '@kakite/core/talk/talk'
import { lastOfTheirs } from '@kakite/core/talk/what-stands'
import { useStays } from '../parts/stays.ts'
import { useNow } from '../use/room.ts'
import { useOpenSigner } from '../use/open-signer.ts'
import { useFits } from '../parts/fits.ts'
import { PlateStands } from './plate-stands.tsx'
import { Said } from './theirs.tsx'

/** While nobody talks in it, neither of them is there. */
const LEAVES_AFTER_MS = 2_500
const LETTERS = { most: 22, least: 16 } as const

export function PlatePlays({
  talk,
  isOn,
  isHidden,
}: {
  talk: Talk
  isOn: boolean
  /** Kakite signs something of its own. There's room for one. */ isHidden: boolean
}) {
  const now = useNow(talk),
    signs = useOpenSigner(now.signer),
    isSigning = signs?.phase === 'coming' || signs?.phase === 'signing' || signs?.phase === 'waiting',
    line = lineOf(now.lines, isSigning ? signs.at : undefined),
    isThere = useStays(isOn || isSigning, LEAVES_AFTER_MS)
  if (isHidden || !line || !isThere) return null
  return (
    <PlateStands name="What it says" says="plays" signer={now.signer} isThere={isSigning}>
      <Words key={line.id} line={line} now={now} />
    </PlateStands>
  )
}
function Words({ line, now }: { line: Theirs; now: Talk['now'] }) {
  const box = useFits<HTMLDivElement>(LETTERS.most, LETTERS.least)
  return (
    <div className="plate-fits" ref={box} role="log">
      <div className="plate-one" data-bare="">
        <div>
          <Said line={line} now={now} />
        </div>
      </div>
    </div>
  )
}
/** What's being signed right now. Otherwise what was said last. */
const lineOf = (lines: Talk['now']['lines'], at: number | undefined) =>
  (at === undefined
    ? undefined
    : lines.findLast(
        (one): one is Theirs => one.by === 'them' && Boolean(one.signed && one.signed.from <= at && at < one.signed.to),
      )) ?? lastOfTheirs(lines)
