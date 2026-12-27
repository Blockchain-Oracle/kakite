'use client'

import { Hand, X } from 'lucide-react'
import { type ReactNode, useEffect, useEffectEvent } from 'react'
import { signedText } from '@app/core/constants/agreements'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { SIGNED_PAGES } from '@app/core/constants/signed-pages'
import { homePath, type Language, LOCALES } from '@app/core/i18n'
import { TextButton } from '@app/ui/components/button'
import { Mark } from '@app/ui/components/mark'
import { useTeller } from '@app/ui/hooks/use-teller'
import { Signing } from '@app/ui/reading/signing'
import { signedWords } from './signed-words'
import './astray.css'

type AstrayProps = { says: 'lost' | 'broken'; language: Language; title: string; body: string; children: ReactNode }

/** When there's no page to show. Whoever signs in this product says so herself, and the way out is beside her. */
export function Astray({ says, language, title, body, children }: AstrayProps) {
  const words = signedWords[language]
  const teller = useTeller()
  const { view, isOn } = teller
  const sign = () => teller.tell(signedText(SIGNED_PAGES[says]))

  const onArrive = useEffectEvent(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) sign()
  })
  useEffect(() => {
    const first = setTimeout(() => onArrive(), 500)
    return () => clearTimeout(first)
  }, [])

  return (
    <div className="astray" lang={LOCALES[language]}>
      <header className="notch notch-small">
        <div className="notch-bar">
          <a href={homePath(language)} className="notch-name">
            <Mark className="h-5 w-auto" /> {PRODUCT_NAME}
          </a>
        </div>
      </header>
      <Signing film={view.film} take={view.take} isPlaying={view.phase === 'signing'} label={words.signer} onEnded={teller.ended} className="astray-room" />
      <main className="astray-words">
        <h1 className="text-section font-[640] text-balance">{title}</h1>
        <p className="max-w-[26em] text-lead text-pretty">{body}</p>
        <TextButton onClick={isOn ? teller.stop : sign} className="-ml-2 self-start">
          {isOn ? <X aria-hidden className="size-5" /> : <Hand aria-hidden className="size-5" />}
          {isOn ? words.stop : words.play}
        </TextButton>
        {children}
      </main>
    </div>
  )
}
