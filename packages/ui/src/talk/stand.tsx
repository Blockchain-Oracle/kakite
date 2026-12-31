// Whoever signs it. They stand behind the far edge of the table, come up when somebody talks, and go when there's nothing more to sign.
import type { OpenSigner } from '@kakite/core/signing/signer'
import { useSigner } from '../frame/in-the-way.tsx'
import { useStays } from '../parts/stays.ts'
import { useShown } from '../use/shown.ts'

const GOES_AFTER_MS = 5_000
export function Stand({
  signer,
  isCovered,
}: {
  signer: OpenSigner | undefined
  /** You're signing in the same place, or nobody should sign now. */ isCovered: boolean
}) {
  const now = useSigner(signer),
    place = useShown(signer?.seen),
    signs = Boolean(now?.isThere) && now!.phase !== 'done' && now!.phase !== 'words',
    isUp = useStays(signs, GOES_AFTER_MS) && !isCovered
  return (
    <div className="stand" data-up={isUp ? '' : undefined} aria-hidden>
      <div>{signer && <canvas ref={place} />}</div>
    </div>
  )
}
