// Whoever signs to you. They stay large, also while you answer (rule 42), and rest there between two sentences.
import type { OpenSigner } from '@kakite/core/signing/signer'
import { useShown } from '../use/shown.ts'

export function SignerSpot({ signer }: { signer: OpenSigner }) {
  const place = useShown(signer.seen)
  return (
    <div className="stage-signer" aria-hidden>
      <canvas ref={place} />
    </div>
  )
}
