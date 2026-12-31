import { examples, introName, type Example } from '@kakite/core/app-offers'
import { enabled, LIMIT } from '@kakite/core/offers'
import { AppMark } from '@kakite/ui/parts/app-mark'
import { offerThings, usePassiveSuggestions } from '@kakite/ui/local'
import { historyHere, noteOffer, present } from '@kakite/ui/offer-history'
import { Hand, Undo2 } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import type { AppOffer } from '../../contract.ts'
import { mac } from '../bridge.ts'

const suggestion = (app: Example) => ({ kind: 'app', app }) as const
function Icon({ app }: { app: Example }) {
  return <AppMark app={app} name={introName(app)} small />
}
export function ExampleLine({ app }: { app: Example }) {
  const allowed = usePassiveSuggestions()
  return allowed && app !== 'notes' && app !== 'googledocs' ? (
    <span className="arrival-example">
      <span>{examples[app]}</span>or anything else
    </span>
  ) : null
}

type Introduction = AppOffer & { stage: 'ask' | 'declined' | 'rest' | 'never' }
export function useAppOffer({ busy, quiet }: { busy: boolean; quiet: boolean }) {
  const on = usePassiveSuggestions()
  const [item, put] = useState<Introduction>()
  const [introduced, update] = useState(() => enabled(historyHere(), 'app'))
  useEffect(() => {
    const refresh = () => update(enabled(historyHere(), 'app'))
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  const receive = useEffectEvent((offer: AppOffer | null) => {
    if (!offer || !on || !present([suggestion(offer.app)], { busy, quiet })) return put(undefined)
    put({ ...offer, stage: 'ask' })
  })
  const started = useEffectEvent((app: Example | undefined) => {
    if (app) noteOffer(suggestion(app), 'used')
    put(undefined)
  })
  useEffect(() => {
    const end = mac.hear('appOffer', (offer) => receive(offer))
    const start = mac.hear('start', (where) => started(where.example))
    const power = mac.hear('power', (locked) => {
      if (locked) put(undefined)
    })
    return () => {
      end()
      start()
      power()
    }
  }, [])
  useEffect(() => {
    void mac.ask('suggestions', on && introduced)
    return () => {
      void mac.ask('suggestions', false)
    }
  }, [on, introduced])
  const free = on && introduced && !busy && !quiet
  if (item && !free) put(undefined)
  useEffect(() => {
    if (!item || !free) return
    const { id, stage } = item
    if (stage === 'ask') void mac.ask('offerVisible', id, true)
    const end = setTimeout(
      () => {
        if (stage === 'ask' && !enabled(historyHere(), 'app')) put({ ...item, stage: 'rest' })
        else {
          put(undefined)
          update(enabled(historyHere(), 'app'))
        }
      },
      stage === 'ask' ? LIMIT.hintMs : LIMIT.declineMs,
    )
    return () => {
      clearTimeout(end)
      if (stage === 'ask') void mac.ask('offerVisible', id, false)
    }
  }, [item, free])
  if (!free || !item) return null
  const { app, id, keys, stage } = item
  const name = introName(app),
    writes = app === 'notes' || app === 'googledocs'
  const accept = async () => {
    if (!(await mac.ask('acceptOffer', id))) put((now) => (now?.id === id ? undefined : now))
  }
  const never = () => {
    noteOffer(suggestion(app), 'never')
    put({ ...item, stage: 'never' })
  }
  const undo = () => {
    noteOffer(suggestion(app), 'resume')
    put(undefined)
  }
  const resume = () => {
    noteOffer({ kind: 'app' }, 'resume')
    put(undefined)
  }
  const decline = () => put({ ...item, stage: 'declined' })
  return (
    <div
      className="arrival"
      role="status"
      key={id}
      data-wide={stage !== 'ask' || app === 'gmail' || app === 'outlook' ? '' : undefined}
    >
      <span className="arrival-logo" data-own={app === 'notes' ? '' : undefined}>
        <Icon app={app} />
      </span>
      {stage === 'ask' ? (
        <>
          <span className="arrival-copy">
            <small>{writes ? 'In ' + name : 'You can sign here:'}</small>
            <b className={writes ? '' : 'mine'}>{examples[app]}</b>
          </span>
          <button type="button" className="yes" onClick={() => void accept()}>
            <Hand size={19} strokeWidth={2.2} aria-hidden />
            Sign{keys.length > 0 && <kbd>{keys.join(' ')}</kbd>}
          </button>
          <button type="button" onClick={decline}>
            Not now
          </button>
          <span className="arrival-time" style={{ animationDuration: LIMIT.hintMs + 'ms' }} />
        </>
      ) : stage === 'declined' ? (
        <>
          <b className="arrival-copy">OK.</b>
          <button type="button" onClick={never}>
            Never in {name}
          </button>
          <button type="button" onClick={() => offerThings(false)}>
            Never offer anything
          </button>
        </>
      ) : stage === 'rest' ? (
        <>
          <b className="arrival-copy">I won’t offer this any more.</b>
          <button type="button" onClick={resume}>
            Go on offering
          </button>
        </>
      ) : (
        <span className="arrival-copy">
          <small>You can change it in You</small>
          <b>I won’t offer anything in {name}.</b>
        </span>
      )}
      {stage === 'never' && (
        <button type="button" aria-label="Undo" onClick={undo}>
          <Undo2 size={22} aria-hidden />
        </button>
      )}
    </div>
  )
}
