// A part of "You", lying right under an answer about it. "How do I change the signer?" ends with the signers themselves, to pick.
import { HELP, type HelpId } from '@kakite/core/help/help'
import { ChevronRight } from 'lucide-react'
import { Go } from '../parts/which-window.tsx'
import { partOf } from './you.tsx'

export default function PartHere({ id }: { id: HelpId }) {
  const part = partOf(id)
  // Not on this device: a phone has no key to change. The answer says where there is one.
  if (!part) return null
  return (
    <section className="part-here" aria-label={HELP[id].name}>
      <Go className="its-page" to={['you', id]}>
        {HELP[id].name}
        <ChevronRight size={20} aria-hidden />
      </Go>
      {part.page}
    </section>
  )
}
