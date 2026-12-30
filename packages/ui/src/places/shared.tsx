// A link they gave out to something signed: what's in it, the link itself, and taking it back.
import { asFault } from '@kakite/core/faults'
import type { Shared } from '@kakite/core/shared'
import { Link2 } from 'lucide-react'
import { useState } from 'react'
import { useTakeBack } from '../data/links.ts'
import { useNote } from '../frame/note.tsx'
import { Go, useWhere } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { inOneLine } from '../parts/thing.tsx'
import { dayOf, timeOf } from '../parts/when.ts'
import { Back } from './back.tsx'

export const SharedLine = ({ shared: { id, words, madeAt } }: { shared: Shared }) => (
  <Go className="item" to={['library', id]}>
    <span className="mark"><Link2 size={21} aria-hidden /></span>
    <span><b>{inOneLine(words)}</b><small>Signed, for anybody with the link</small></span>
    <time dateTime={madeAt}>{timeOf(madeAt)}</time>
  </Go>
)

export function SharedOpen({ shared: { id, address, words, hasOf, madeAt } }: { shared: Shared }) {
  const take = useTakeBack(), note = useNote(), { go } = useWhere(), [isTaking, setIsTaking] = useState(false)
  const back = async () => {
    setIsTaking(true)
    try { await take(id); go('/library'); note({ words: 'Taken back. The link opens nothing now.' }) } catch (error) { setIsTaking(false); note({ words: asFault(error).says }) }
  }
  return (
    <>
      <Back to="library" />
      <article className="one">
        <div className="who">
          <span className="mark"><Link2 size={21} aria-hidden /></span>
          <span><b>Signed, for anybody with the link</b><small>{dayOf(madeAt)} at {timeOf(madeAt)}{hasOf ? '. With the whole text' : ''}</small></span>
        </div>
        <h1 className="words" data-long={words.length > 120 ? '' : undefined}>{words}</h1>
        <p className="address">{address}</p>
        <div className="gap">
          <Copy className="btn" words={address} />
          <a className="btn plain" href={address} target="_blank" rel="noreferrer">See it</a>
          <Button look="bad" busy={isTaking} onClick={() => void back()}>Take it back</Button>
        </div>
      </article>
    </>
  )
}
