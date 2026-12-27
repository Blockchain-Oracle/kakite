'use client'

import { ArrowRight, Check } from 'lucide-react'
import { type MouseEvent, useEffect, useEffectEvent, useRef, useState } from 'react'
import { CODE, PITCH } from '@app/core/constants/site'
import { buttonLook, textButtonLook } from '@app/ui/components/button'
import { useKept } from '@app/ui/hooks/use-kept'
import { DEMO_STEPS } from './steps'

/** The list stays open in its own tab, ready with the next one. */
const NEW_TAB = { target: '_blank', rel: 'noopener' } as const

const UNDER_THE_NOTCH = 72
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** A list to go through. What you've opened is ticked, and the next one is ready. */
export function DemoSteps() {
  const [kept, setKept] = useKept('session', 'demo')
  const [picked, setPicked] = useState<string>()
  const seen = kept.split(' ').filter(Boolean)
  const next = DEMO_STEPS.find(({ id }) => !seen.includes(id))?.id
  const open = picked ?? next ?? DEMO_STEPS[0]?.id

  /** Where the pressed row was, so that it stays under the finger while the one above it closes. */
  const pressedAt = useRef<number>(undefined)

  const openHere = (id: string, event: MouseEvent<HTMLElement>) => {
    pressedAt.current = event.currentTarget.getBoundingClientRect().top
    setPicked(id)
  }
  const go = (id: string) => {
    const now = [...new Set([...seen, id])]
    const at = DEMO_STEPS.findIndex((step) => step.id === id)
    setKept(now.join(' '))
    // On from the one they did, and round to what they skipped.
    setPicked([...DEMO_STEPS.slice(at + 1), ...DEMO_STEPS.slice(0, at)].find((step) => !now.includes(step.id))?.id ?? id)
  }

  const bringUp = useEffectEvent((id: string) => {
    const row = document.getElementById(`step-${id}`)
    if (!row) return
    const was = pressedAt.current
    pressedAt.current = undefined
    if (was !== undefined) scrollBy({ top: (row.firstElementChild ?? row).getBoundingClientRect().top - was, behavior: 'instant' })
    const { top, bottom } = row.getBoundingClientRect()
    if (top < UNDER_THE_NOTCH || bottom > innerHeight) row.scrollIntoView({ block: 'start', behavior: was === undefined || isStill() ? 'instant' : 'smooth' })
  })
  useEffect(() => {
    if (picked) bringUp(picked)
  }, [picked])

  // "Step 4", further down, points here.
  const openNamed = useEffectEvent(() => {
    const id = location.hash.replace('#step-', '')
    if (DEMO_STEPS.some((step) => step.id === id)) setPicked(id)
  })
  useEffect(() => {
    const follow = () => openNamed()
    follow()
    addEventListener('hashchange', follow)
    return () => removeEventListener('hashchange', follow)
  }, [])

  return (
    <>
      <ol className="demo-steps">
        {DEMO_STEPS.map(({ id, name, body, press, href, photo, other }, i) => {
          const isOpen = id === open
          const isSeen = seen.includes(id)
          return (
            <li key={id} id={`step-${id}`} data-open={isOpen}>
              <button type="button" aria-expanded={isOpen} aria-controls={`about-${id}`} onClick={(event) => openHere(id, event)}>
                <span className="demo-tick" data-seen={isSeen}>
                  {isSeen ? <Check aria-hidden /> : <span aria-hidden>{i + 1}</span>}
                </span>
                <strong>{name}</strong>
                {isSeen && <span className="sr-only">Opened</span>}
              </button>
              <div id={`about-${id}`} hidden={!isOpen}>
                <p>{body}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                  <a href={href} {...NEW_TAB} onClick={() => go(id)} className={buttonLook.primary}>
                    {press} <ArrowRight aria-hidden className="size-5" />
                    <span className="sr-only">Opens in a new tab</span>
                  </a>
                  {other && (
                    <a href={other.href} {...NEW_TAB} onClick={() => go(id)} className={textButtonLook}>
                      {other.press}
                      <span className="sr-only">Opens in a new tab</span>
                    </a>
                  )}
                </div>
                <div className="demo-side">
                  <figure>
                    <div className={photo.height > photo.width * 1.5 ? 'demo-phone studio' : undefined}>
                      <img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} loading={i === 0 ? 'eager' : 'lazy'} />
                    </div>
                    <figcaption>A prepared example. What opens is the real product.</figcaption>
                  </figure>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      <output className="demo-end">
        {next === undefined && (
          <>
            That’s all eight. Next: <a href={CODE}>the code</a>, or <a href={PITCH}>why we made it</a>.
          </>
        )}
      </output>
    </>
  )
}
