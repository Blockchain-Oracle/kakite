'use client'

import { ArrowRight, Check } from 'lucide-react'
import { CODE, PITCH } from '@app/core/constants/site'
import { textButtonLook } from '@app/ui/components/button'
import { useKept } from '@app/ui/hooks/use-kept'
import { DEMO_STEPS } from './steps'

/** The list stays open in its own tab. */
const NEW_TAB = { target: '_blank', rel: 'noopener' } as const

/** Every part of the real product, one press each. What you've opened is ticked. */
export function DemoSteps() {
  const [kept, setKept] = useKept('session', 'demo')
  const seen = kept.split(' ').filter(Boolean)
  const go = (id: string) => setKept([...new Set([...seen, id])].join(' '))
  return (
    <>
      <ol className="demo-steps">
        {DEMO_STEPS.map(({ id, name, body, press, href, other }, i) => {
          const isSeen = seen.includes(id)
          return (
            <li key={id} id={`step-${id}`}>
              <span className="demo-tick" data-seen={isSeen}>
                {isSeen ? <Check aria-label="Opened" /> : <span aria-hidden>{i + 1}</span>}
              </span>
              <div>
                <h3>{name}</h3>
                <p>{body}</p>
              </div>
              <div className="demo-open">
                {[{ press, href }, ...(other ? [other] : [])].map((way) => (
                  <a key={way.href} href={way.href} {...NEW_TAB} onClick={() => go(id)} className={textButtonLook}>
                    {way.press} <ArrowRight aria-hidden className="size-4.5" />
                    <span className="sr-only">Opens in a new tab</span>
                  </a>
                ))}
              </div>
            </li>
          )
        })}
      </ol>
      <output className="demo-end">
        {DEMO_STEPS.every(({ id }) => seen.includes(id)) && (
          <>
            That’s all of it. Next: <a href={CODE}>the code</a>, or <a href={PITCH}>why we made it</a>.
          </>
        )}
      </output>
    </>
  )
}
