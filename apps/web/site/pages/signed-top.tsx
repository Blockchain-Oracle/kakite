'use client'

import { Hand, X } from 'lucide-react'
import { useRef } from 'react'
import { lineAt, signedText } from '@app/core/constants/agreements'
import { SIGNED_PAGES } from '@app/core/constants/signed-pages'
import { Button } from '@app/ui/components/button'
import { useTeller } from '@app/ui/hooks/use-teller'
import { Signing } from '@app/ui/reading/signing'
import type { SiteWords } from './words'

type SignedTopProps = { page: 'privacy' | 'terms' | 'accessibility'; title: string; short: readonly string[]; /** Where the last line leads, if it asks for something. */ lastHref?: string; words: SiteWords['signed'] }

/** The top of a page about us: the short version in big letters, and someone who signs it. The line she's on stays dark. */
export function SignedTop({ page, title, short, lastHref, words }: SignedTopProps) {
  const top = useRef<HTMLDivElement>(null)
  const teller = useTeller()
  const { view, isOn } = teller
  const lines = SIGNED_PAGES[page]
  const at = isOn ? lineAt(lines, view.at) : undefined
  const tell = () => {
    teller.tell(signedText(lines))
    // On a small phone she may be off the top of the screen.
    if (top.current && top.current.getBoundingClientRect().top < -40) top.current.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  return (
    <div ref={top} className="signed-top">
      <Signing film={view.film} take={view.take} isPlaying={view.phase === 'signing'} label={words.signer} onEnded={teller.ended} className="signed-top-room" />
      <div className="signed-top-words">
        <h1 className="text-section font-[640] text-balance">{title}</h1>
        {/* Right under the title on a phone, so she and the key are in sight together. */}
        <Button look={isOn ? 'quiet' : 'primary'} onClick={() => (isOn ? teller.stop() : tell())} className="signed-top-key min-h-14 self-start px-7">
          {isOn ? <X aria-hidden className="size-5" /> : <Hand aria-hidden className="size-5" />}
          {isOn ? words.stop : words.play}
        </Button>
        <h2 className="sr-only">{words.short}</h2>
        <ul>
          {short.map((line, i) => (
            <li key={line} data-dim={at !== undefined && at !== i}>
              {lastHref && i === short.length - 1 ? <a href={lastHref} target="_blank" rel="noreferrer" className="underline underline-offset-4">{line}</a> : line}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
