'use client'
import { filmAt, type Behind } from '@kakite/core/kept/shared'
import { newSigner, type OpenSigner } from '@kakite/core/signing/signer'
import { ask, take } from '@kakite/ui/engine/ask'
import { Face } from '@kakite/ui/parts/face'
import { useWhatCameEarly } from '@kakite/ui/use/early'
import { Marked } from '@kakite/ui/parts/marked'
import { Pause, RotateCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { GuestFoot, GuestHeadline } from '../../guest.tsx'

const fewLetters = 160
const recheckMs = 30_000
const nothing = () => () => {}

/** Only the transcript scrolls during playback. The signer stays in view. */
export function Watch({ code, from, signer: who, parts, of }: Behind & { code: string }) {
  const [requested, play] = useState<number>(),
    [still, rest] = useState(false),
    [unsupported, failed] = useState(false)
  const [signer, setSigner] = useState<OpenSigner>()
  const said = useRef<HTMLOListElement>(null),
    [showsAll, setShowsAll] = useState(false)
  useWhatCameEarly()
  const stands = useCallback(
    (room: HTMLDivElement) => {
      if (
        requested === undefined &&
        (document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion: reduce)').matches)
      ) {
        rest(true)
        return
      }
      // Never reuse a private film from another page or an older link.
      const it = newSigner({
        film: (part, gone) => take(filmAt(code, part), { gone }),
        signer: who,
        parts,
        kept: new Map(),
      })
      if (!it.canBeSeen) {
        it.close()
        failed(true)
        return
      }
      if (requested) it.from(requested)
      const place = document.createElement('canvas')
      room.replaceChildren(place)
      it.seen.shows(place)
      setSigner(it)
      return () => it.close()
    },
    [code, who, parts, requested],
  )
  const now = useSyncExternalStore(
    signer?.listen ?? nothing,
    () => signer?.now,
    () => undefined,
  )
  const { phase = 'coming', at = 0, isThere = false, slower = false, fault } = now ?? {}
  const ready = still && requested === undefined
  const isOut = unsupported || phase === 'words'
  const cannot = unsupported
    ? 'This browser can’t show the signer. The words are all here.'
    : fault?.code === 'cant-show-signer'
      ? fault.says
      : undefined
  useEffect(() => {
    const abort = new AbortController()
    let checking = false
    const check = async () => {
      if (document.hidden || checking) return
      checking = true
      try {
        const result = await ask<{ open: boolean }>('/api/shared/' + code, { gone: abort.signal })
        if (!abort.signal.aborted && result.open === false) window.location.reload()
      } catch {
        // A lost connection says nothing about withdrawal. Check on return.
      } finally {
        checking = false
      }
    }
    if (fault?.code === 'not-yours') void check()
    const timer = setInterval(check, recheckMs)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    window.addEventListener('online', check)
    return () => {
      abort.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
      window.removeEventListener('online', check)
    }
  }, [code, fault])
  const few = parts.reduce((sum, { says }) => sum + says.length, 0) < fewLetters
  const active = isThere && !isOut && phase !== 'done'
  useEffect(() => {
    const list = said.current,
      line = list?.children[at]
    if (!active || !list || !line) return
    const align = () => {
      const box = list.getBoundingClientRect(),
        row = line.getBoundingClientRect()
      if (row.top < box.top || row.bottom > box.bottom) list.scrollTop += row.top - box.top
    }
    const resize = new ResizeObserver(align)
    resize.observe(list)
    resize.observe(line)
    align()
    return () => resize.disconnect()
  }, [active, at])

  return (
    <main className="kakite-desk guest-page">
      <section className="guest-letter">
        <div className="watch" data-there={isThere && !isOut ? '' : undefined}>
          <img src={'/signer/' + who + '.webp'} alt="" aria-hidden />
          <div ref={stands} aria-hidden />
          {!isThere && !ready && !isOut && (
            <p role="status">
              <span className="spinner" aria-hidden />
              The signer is coming
            </p>
          )}
        </div>
        <div className="guest-words">
          <GuestHeadline>
            {from && <Face name={from} />}
            <span>
              <bdi>{from ?? 'Somebody'}</bdi> sent you this, signed
            </span>
          </GuestHeadline>
          <ol ref={said} className="said" data-few={few || undefined} aria-label="Letter">
            {parts.map(({ says }, part) => (
              <li key={part}>
                <button
                  type="button"
                  dir="auto"
                  aria-current={(active && part === at) || undefined}
                  data-is={!active ? 'over' : part === at ? 'now' : undefined}
                  disabled={!ready && (!isThere || isOut)}
                  onClick={() => (ready ? play(part) : signer?.from(part))}
                >
                  <Marked words={says} />
                </button>
              </li>
            ))}
          </ol>
          {isOut && (
            <p className="guest-info" role="status">
              {cannot ?? 'The signer can’t come right now. The words are all here.'}
            </p>
          )}
          <div className="guest-buttons">
            {ready ? (
              <button type="button" onClick={() => play(0)}>
                Show it
              </button>
            ) : isOut ? (
              !cannot && (
                <button type="button" onClick={() => signer?.tryAgain()}>
                  Try again
                </button>
              )
            ) : (
              <>
                <button type="button" disabled={!isThere} onClick={() => signer?.from(0)}>
                  <RotateCw size={20} aria-hidden />
                  Once more
                </button>
                <button type="button" disabled={!isThere} aria-pressed={slower} onClick={() => signer?.slower(!slower)}>
                  {slower ? 'Usual speed' : 'Slower'}
                </button>
                {active && (
                  <button
                    type="button"
                    className="guest-pause"
                    aria-label={phase === 'waiting' ? 'Go on' : 'Wait'}
                    onClick={() => (phase === 'waiting' ? signer?.goOn() : signer?.wait())}
                  >
                    {phase === 'waiting' ? 'Go on' : <Pause size={20} aria-hidden />}
                  </button>
                )}
              </>
            )}
            {of && (
              <button type="button" aria-expanded={showsAll} onClick={() => setShowsAll(!showsAll)}>
                {showsAll ? 'Hide the whole text' : 'Show the whole text'}
              </button>
            )}
          </div>
          {showsAll && of && (
            <textarea className="guest-whole" readOnly dir="auto" aria-label="Whole text" value={of} />
          )}
          <p className="guest-info">A computer signs this. Check the words for names, days and numbers.</p>
        </div>
      </section>
      <GuestFoot from={from} />
    </main>
  )
}
