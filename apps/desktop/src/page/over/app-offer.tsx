// You opened an app, and Kakite says once what you could sign there. Which app it is comes from the Mac, and nothing is asked of anybody for it.
import { enabled, examples, introName, LIMIT, type Example } from '@kakite/core/now/offers'
import { AppMark } from '@kakite/ui/parts/app-mark'
import type { Engine } from '@kakite/ui/engine/engine'
import { useMayOffer, useSaidYesToOffers } from '@kakite/ui/use/offers'
import { useCard, useFacts } from '@kakite/ui/use/now'
import { useEngine } from '@kakite/ui/use/provider'
import { Hand } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import type { AppOffer } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { undoes } from '@kakite/ui/moments/line'
import { Question, type Answer } from '@kakite/ui/moments/question'

/** Before that nobody can have read it, so it doesn't count as one they left alone. */
const SEEN_AFTER_MS = 2_000
const suggestion = (app: Example) => ({ kind: 'app', app }) as const
/** Notes and documents have no sentence of their own: there it simply writes. */
const isForWriting = (app: Example) => app === 'notes' || app === 'googledocs'

export function ExampleLine({ app }: { app: Example }) {
  const allowed = useSaidYesToOffers()
  return allowed && !isForWriting(app) ? (
    <span className="arrival-example">
      <span>{examples[app]}</span>or anything else
    </span>
  ) : null
}

type Introduction = AppOffer & { stage: 'ask' | 'declined' | 'rest' | 'never' }
/** What they've pressed comes at once. The last word about it is only for when nothing else is there. */
const WHY = { ask: 'offer', rest: 'finished', declined: 'pressed', never: 'pressed' } as const
/** `isOnCamera`: they're seen already, so there's nothing to open first. */
export function useAppOffer(isOnCamera: boolean) {
  const { offers } = useEngine(),
    isSigning = useFacts().hands === 'up',
    on = useSaidYesToOffers()
  const [item, put] = useState<Introduction>(),
    [wasSeen, setWasSeen] = useState(false)
  /** The last one they left alone still says that it was the last one. */
  const introduced = useMayOffer('app') || Boolean(item)
  const receive = useEffectEvent((offer: AppOffer | null) => {
    put(offer && on ? { ...offer, stage: 'ask' } : undefined)
  })
  const started = useEffectEvent((app: Example | undefined) => {
    if (app) offers.note(suggestion(app), 'used')
    put(undefined)
  })
  useEffect(() => {
    const stops = [
      mac.hear('appOffer', (offer) => receive(offer)),
      mac.hear('start', (where) => started(where.example)),
      mac.hear('power', (locked) => {
        if (locked) put(undefined)
      }),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])
  useEffect(() => {
    void mac.ask('suggestions', on && introduced)
    return () => void mac.ask('suggestions', false)
  }, [on, introduced])
  const stage = item?.stage,
    stands = useCard(
      item && {
        id: `app:${item.id}:${item.stage}`,
        why: WHY[item.stage],
        ...(item.stage === 'ask' && { offer: suggestion(item.app) }),
      },
    )
  // Nobody answered, or it wasn't a good moment. The last one they left alone says that it was the last.
  if (item && (stands === 'gone' || !on))
    put(stage === 'ask' && wasSeen && on && !enabled(offers.history(), 'app') ? { ...item, stage: 'rest' } : undefined)
  if (!item && wasSeen) setWasSeen(false)
  const isThere = stands === 'has',
    asks = isThere && stage === 'ask' ? item : undefined,
    asked = asks?.id,
    app = asks?.app
  useEffect(() => {
    if (asked === undefined || !app) return
    void mac.ask('offerVisible', asked, true)
    const seen = setTimeout(() => {
      offers.note(suggestion(app), 'shown')
      setWasSeen(true)
    }, SEEN_AFTER_MS)
    return () => {
      clearTimeout(seen)
      void mac.ask('offerVisible', asked, false)
    }
  }, [asked, app, offers])
  // They sign with it in front of them. That's what it was for, whatever they say.
  useEffect(() => {
    if (app && isSigning) offers.note(suggestion(app), 'used')
  }, [app, isSigning, offers])
  if (!isThere || !item) return null
  return (
    <Introduces
      key={`${item.id} ${item.stage}`}
      {...item}
      isOnCamera={isOnCamera}
      to={(next) => put({ ...item, stage: next })}
      gone={() => put(undefined)}
    />
  )
}

function Introduces({
  app,
  id,
  keys,
  stage,
  isOnCamera,
  to,
  gone,
}: Introduction & { isOnCamera: boolean; to: (stage: Introduction['stage']) => void; gone: () => void }) {
  const { offers } = useEngine(),
    name = introName(app),
    writes = isForWriting(app),
    its = { icon: <AppMark app={app} name={name} small />, isOwnIcon: app === 'notes' }
  const after = { ...its, isWide: true, goesIn: LIMIT.declineMs, gone }
  const resumes = (what: Parameters<Engine['offers']['note']>[0]) => () => {
    offers.note(what, 'resume')
    gone()
  }
  if (stage === 'declined')
    return (
      <Question
        {...after}
        says="OK."
        answers={[
          {
            says: `Never in ${name}`,
            does: () => {
              offers.note(suggestion(app), 'never')
              to('never')
            },
          },
          { says: 'Never offer anything', does: () => offers.turn(false) },
        ]}
      />
    )
  if (stage === 'rest')
    return (
      <Question
        {...after}
        says="I won’t offer this any more."
        answers={[{ says: 'Go on offering', does: resumes({ kind: 'app' }) }]}
      />
    )
  if (stage === 'never')
    return (
      <Question
        {...after}
        why="You can change it in You"
        says={`I won’t offer anything in ${name}.`}
        answers={[undoes(resumes(suggestion(app)))]}
      />
    )
  const accepts: Answer = {
    says: 'Sign',
    isMain: true,
    shows: (
      <>
        <Hand size={19} strokeWidth={2.2} aria-hidden />
        Sign{keys.length > 0 && <kbd>{keys.join(' ')}</kbd>}
      </>
    ),
    does: () =>
      void mac.ask('acceptOffer', id).then((ok) => {
        if (!ok) gone()
      }),
  }
  return (
    <Question
      {...its}
      why={writes ? `In ${name}` : 'You can sign here:'}
      says={examples[app]}
      isTheirs={!writes}
      isWide={app === 'gmail' || app === 'outlook'}
      leftMs={LIMIT.hintMs}
      gone={gone}
      answers={[...(isOnCamera ? [] : [accepts]), { says: 'Not now', does: () => to('declined') }]}
    />
  )
}
