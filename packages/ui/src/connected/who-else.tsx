import { ChevronDown } from 'lucide-react'
import type { Language } from '@app/core/i18n'
import { connectedWords } from '@app/core/i18n/connected'

/** Who else sees something once an app is connected. Folded, and always where they're about to say yes to it. */
export function WhoElse({ language }: { language: Language }) {
  const { leaves } = connectedWords(language).apps
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold hover:text-ink [&::-webkit-details-marker]:hidden">
        {leaves.name} <ChevronDown aria-hidden className="size-4.5 transition-transform duration-touch group-open:rotate-180" />
      </summary>
      <p>{leaves.body}</p>
    </details>
  )
}
