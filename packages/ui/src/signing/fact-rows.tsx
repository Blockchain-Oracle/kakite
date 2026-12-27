'use client'

import { Hand, X } from 'lucide-react'
import { useEffect, useEffectEvent } from 'react'
import { type Agreement, AGREEMENTS, lineAt, signedText } from '@app/core/constants/agreements'
import { Button } from '../components/button'
import { type Teller, useTeller } from '../hooks/use-teller'
import { Signing } from '../reading/signing'

type FactRowsProps = {
  which: Agreement
  list: readonly { name: string; body: string }[]
  /** What they should do themselves. She signs it last. */
  others?: string
  /** Whoever signs in the big picture beside this. Without one, she stands right here. */
  teller?: Teller
  words: { toMe: string; stop: string; signer: string }
}

/** What someone agrees to, in English and signed. Nobody should have to say yes to something in their second language. */
export function FactRows({ which, list, others, teller: beside, words: { toMe, stop, signer } }: FactRowsProps) {
  const here = useTeller()
  const teller = beside ?? here
  const at = teller.isOn ? lineAt(AGREEMENTS[which], teller.view.at) : undefined
  /** The one she's signing stays dark. */
  const lit = (row: number) => `transition-opacity duration-settle ${at === undefined || at === row ? '' : 'opacity-45'}`

  const leave = useEffectEvent(() => teller.stop())
  useEffect(() => () => leave(), [])

  return (
    <>
      {here.isOn && (
        <Signing film={here.view.film} take={here.view.take} isPlaying={here.view.phase === 'signing'} label={signer} onEnded={here.ended} className="mb-5 h-52 animate-arrive max-sm:h-44" />
      )}
      <Button look="quiet" onClick={() => (teller.isOn ? teller.stop() : teller.tell(signedText(AGREEMENTS[which])))} className="mb-6 min-h-11 self-start justify-self-start bg-reader-pale! px-5 hover:bg-reader!">
        {teller.isOn ? <X aria-hidden className="size-5" /> : <Hand aria-hidden className="size-5" />}
        {teller.isOn ? stop : toMe}
      </Button>
      <dl className="grid gap-4">
        {list.map(({ name, body }, i) => (
          <div key={name} className={`grid gap-x-5 sm:grid-cols-[7rem_1fr] ${lit(i)}`}>
            <dt className="font-semibold">{name}</dt>
            <dd className="text-pretty text-ink-quiet">{body}</dd>
          </div>
        ))}
      </dl>
      {others && <p className={`mt-5 text-body font-semibold text-pretty ${lit(list.length)}`}>{others}</p>}
    </>
  )
}
