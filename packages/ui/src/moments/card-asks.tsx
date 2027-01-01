// When nobody can tell if a message went: they look there themselves, or they just know. It's never sent a second time by itself.
import { WITH_A_PAGE } from '@kakite/core/apps/sites'
import { isWaiting } from '@kakite/core/cards/card'
import type { MyCard } from '@kakite/core/kept/kept'
import { pressedBy, saysNo } from '@kakite/core/sentence/pressed-by'
import { Trash2 } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { Button } from '../parts/button.tsx'
import { useToCards } from '../use/things.ts'
import { useIsStill } from '../use/is-still.ts'
import type { InFront } from '../frame/shape-context.ts'

type Found = 'there' | 'not there' | 'whatever'

/** Nobody knows if it went, and it's never sent twice by itself. So they look there first, and then say what they found. */
export function Looks({
  card: { app, logo, link },
  busy,
  found,
}: {
  card: MyCard
  busy: boolean
  found: (what: 'there' | 'not there' | 'whatever') => void
}) {
  const page = isWeb(link) ? link : WITH_A_PAGE.find(({ id }) => id === logo)?.site,
    [looked, setLooked] = useState(!page)
  return (
    <div className="gap approval-actions">
      {looked ? (
        <>
          <Button busy={busy} onClick={() => found('there')}>
            It’s there
          </Button>
          <Button look="plain" disabled={busy} onClick={() => found('not there')}>
            It isn’t
          </Button>
        </>
      ) : (
        <a className="btn" href={page} target="_blank" rel="noreferrer" onClick={() => setLooked(true)}>
          Open {app}
        </a>
      )}
      <Button
        look="round"
        aria-label="Throw it away"
        title="Throw it away"
        disabled={busy}
        onClick={() => found('whatever')}
      >
        <Trash2 size={20} aria-hidden />
      </Button>
    </div>
  )
}

const YES = 'Yes',
  SEND_IT = 'No, send it'
/** It isn't in that app's drafts any more, so the words above ask: “Did you send it from there?” */
export function DidYouSend({
  busy,
  yes,
  send,
  drop,
}: {
  busy: boolean
  yes: () => void
  send: () => void
  drop: () => void
}) {
  return (
    <div className="gap approval-actions">
      <Button busy={busy} onClick={yes}>
        {YES}
      </Button>
      <Button look="plain" disabled={busy} onClick={send}>
        {SEND_IT}
      </Button>
      <Button look="round" aria-label="Throw it away" title="Throw it away" disabled={busy} onClick={drop}>
        <Trash2 size={20} aria-hidden />
      </Button>
    </div>
  )
}
/** The same two answers, signed. A “no” alone sends nothing: then the card only waits again. */
export function useAsksIfSent(
  isOpen: boolean,
  { found, send }: { found: (what: Found) => void; send: () => void },
): Pick<InFront, 'asks'> {
  const isStill = useIsStill(),
    is = (words: string) => (saysNo(words) ? 2 : pressedBy(words, { buttons: [YES, SEND_IT], isAsked: true }))
  if (!isOpen) return {}
  return {
    asks: {
      isStill,
      answers: [
        { is: YES, press: YES, hears: (words) => is(words) === 0, does: () => found('there') },
        { is: SEND_IT, press: SEND_IT, hears: (words) => is(words) === 1, does: send },
        { is: 'No', press: SEND_IT, hears: (words) => is(words) === 2, does: () => found('not there'), isLight: true },
      ],
    },
  }
}

/** It also lies in that app's own drafts, and they may just come from there. So each time it's in front of them again, somebody looks. */
export function useLooksThere(card: MyCard) {
  const toCards = useToCards(),
    isThere = isWaiting(card) && Boolean(card.draft) && !card.draft?.isTheirs && !card.draft?.isGone
  // Nothing of it is said when it can't be asked: it's looked at once more before it goes.
  const look = useEffectEvent(() => void toCards({ do: 'look', id: card.id }).catch(() => {}))
  useEffect(() => {
    if (!isThere) return
    look()
    const again = () => look()
    window.addEventListener('focus', again)
    return () => window.removeEventListener('focus', again)
  }, [isThere])
}

/** It came from an app. Only a real web address is ever opened. */
export const isWeb = (link: string | undefined): link is string => link?.startsWith('https://') ?? false
