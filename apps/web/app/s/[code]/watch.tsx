'use client'
import { filmAt, type Behind } from '@kakite/core/shared'
import { newSigner, type OpenSigner } from '@kakite/core/signing/signer'
import { take } from '@kakite/ui/ask'
import { useWhatCameEarly } from '@kakite/ui/early'
import { Marked } from '@kakite/ui/parts/marked'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Out } from '../../out.tsx'
import './watch.css'

/** So few that they can stand there big. */
const FEW_LETTERS = 120
const nothing = () => () => {}

/** Somebody signs it to whoever has the link. The words stand beside it, and a press on a sentence signs that one. */
export function Watch({ code, from, signer: who, parts, of }: Behind & { code: string }) {
  const [signer, setSigner] = useState<OpenSigner>(), said = useRef<HTMLOListElement>(null), [showsAll, setShowsAll] = useState(false)
  useWhatCameEarly()
  /** They come as soon as there's a place to stand. */
  const stands = useCallback((room: HTMLDivElement) => {
    const it = newSigner({ film: (part, gone) => take(filmAt(code, part), { gone }), signer: who, parts })
    room.replaceChildren(it.canvas)
    setSigner(it)
    return () => it.close()
  }, [code, who, parts])
  const now = useSyncExternalStore(signer?.listen ?? nothing, () => signer?.now, () => undefined), { phase = 'coming', at = 0, isThere = false, slower = false, fault } = now ?? {}
  // A long one goes along with the signing.
  useEffect(() => { if (isThere) said.current?.children[at]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [at, isThere])

  const isOut = phase === 'words', cannot = isOut && fault?.code === 'cant-show-signer' ? fault : undefined, few = parts.reduce((sum, { says }) => sum + says.length, 0) < FEW_LETTERS
  return (
    <Out turned end={<Link className="btn plain" href="/get">Get Kakite</Link>} beside={
      <div className="watch" data-there={isThere ? '' : undefined}>
        <img src={`/signer/${who}.webp`} alt="" aria-hidden />
        <div ref={stands} aria-hidden />
        {!isThere && !isOut && <p role="status"><span className="spinner" aria-hidden /> The signer is coming</p>}
      </div>
    }>
      <ol ref={said} className="said" data-few={few ? '' : undefined}>
        {parts.map(({ says }, part) => <li key={part}><button type="button" aria-current={part === at || undefined} data-is={isOut || phase === 'done' ? 'over' : part === at ? 'now' : undefined} disabled={!isThere} onClick={() => signer?.from(part)}><Marked words={says} /></button></li>)}
      </ol>
      {isOut && <p className="fine" role="status">{cannot?.says ?? 'The signer can’t come right now. The words are all here.'}</p>}
      <p className="gap">
        {isOut ? !cannot && <button type="button" className="btn big" onClick={() => signer?.tryAgain()}>Try again</button>
          : isThere && <><button type="button" className="btn big" onClick={() => (phase === 'waiting' ? signer?.goOn() : phase === 'done' ? signer?.again() : signer?.wait())}>{phase === 'waiting' ? 'Go on' : phase === 'done' ? 'Again' : 'Wait'}</button><button type="button" className="btn plain big" onClick={() => signer?.slower(!slower)}>{slower ? 'Usual speed' : 'Slower'}</button></>}
        {of && <button type="button" className="btn plain big" aria-expanded={showsAll} onClick={() => setShowsAll(!showsAll)}>{showsAll ? 'Hide the whole text' : 'Show the whole text'}</button>}
      </p>
      {showsAll && of && <p className="whole" dir="auto">{of}</p>}
      <p className="fine">{from ?? 'Somebody'} had this signed for you. A computer signs it, so a name, a day or a number can come out wrong. The words are right.</p>
    </Out>
  )
}
