'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { type CallOrder, followCall } from '@app/core/calls/mirror'
import { type KeptCall, removeCall } from '@app/core/calls/store'
import type { Way } from '@app/core/constants/calls'
import type { Language } from '@app/core/i18n'
import { keyCaps } from '@app/core/i18n/mac'
import { macCallPanel, macCallWords } from '@app/core/i18n/mac-calls'
import { signingWords } from '@app/core/i18n/signing'
import { asWatched } from '@app/core/i18n/watching'
import { askMac } from '@app/core/mac/ask'
import type { Settings } from '@app/core/mac/contract'
import { NO_CALL } from '@app/core/calls/desk'
import { CallFacts } from '../calls/call-start'
import { CallsView } from '../calls/calls-view'
import { TextButton } from '../components/button'
import { useDevice } from '../frame/device'
import { useCallDesk, useKeptCalls } from '../hooks/use-call-desk'
import { useKept, useSoundFacts } from '../hooks/use-kept'
import { useKnownInCall } from '../hooks/use-memory'
import { useTeller } from '../hooks/use-teller'
import { useWatching } from '../hooks/use-watching'

const WAYS: readonly Way[] = ['mac', 'mic', 'watch', 'example']

/** The panel's call, for as long as this screen is open. */
function usePanelsCall() {
  const [call, setCall] = useState<ReturnType<typeof followCall>>()
  useEffect(() => {
    const followed = followCall()
    // The panel answers a moment later. Until then this is a window with no call.
    const stop = followed.subscribe(() => setCall(followed))
    return () => {
      stop()
      followed.leave()
    }
  }, [])
  const now = useSyncExternalStore(call?.subscribe ?? noSubscription, call?.get ?? noCall)
  return [now, call] as const
}
const noSubscription = () => () => {}
const noCall = () => NO_CALL
const noLevel = () => undefined

/** Every call in one place: the one that's going on under the camera, and the ones from before. */
export function MacCalls({ settings, language }: { settings: Settings; language: Language }) {
  const says = macCallPanel(language)
  const signing = signingWords(language)
  const { base } = useDevice()
  const [live, call] = usePanelsCall()
  // One from before is only looked at here, so it never disturbs a call under the camera.
  const [before, desk] = useCallDesk({ base, language })
  const kept = useKeptCalls()
  const teller = useTeller(base)
  const soundFacts = useSoundFacts()
  const [isBig, setIsBig] = useKept('device', 'call-words')
  const [facts, setFacts] = useState<{ next?: Way }>()
  const [removed, setRemoved] = useState<KeptCall>()
  const [isHeard, setIsHeard] = useState(false)

  const isLive = live.step !== 'rest' || live.trouble !== undefined
  const now = isLive ? live : before
  const words = now.isWatching ? asWatched(macCallWords(language), language) : macCallWords(language)
  const watching = useWatching(now.said, () => (isLive ? (call?.get() ?? NO_CALL) : desk.get()).said, teller)
  const known = useKnownInCall(live)
  const order = (what: CallOrder) => call?.order(what)
  const start = (way: Way) => {
    desk.close()
    setRemoved(undefined)
    setIsHeard(false)
    order({ do: 'start', way })
  }
  const listen = (way: Way) => (soundFacts.isRead(way) ? start(way) : setFacts({ next: way }))
  const close = () => {
    teller.stop()
    if (isLive) order({ do: 'close' })
    else desk.close()
  }

  return (
    <CallsView
      now={now}
      elsewhere={now.isWatching ? undefined : says.answer(keyCaps(settings.signKey, language).join(' '))}
      watching={watching}
      known={known}
      teller={teller}
      ways={WAYS}
      facts={
        facts && (
          <CallFacts
            isVideo={facts.next === 'watch'}
            words={facts.next === 'watch' ? asWatched(macCallWords(language), language) : macCallWords(language)}
            signing={signing}
            teller={teller}
            onNo={() => setFacts(undefined)}
            onYes={
              facts.next &&
              (() => {
                if (!facts.next) return
                soundFacts.agree(facts.next)
                setFacts(undefined)
                start(facts.next)
              })
            }
          />
        )
      }
      fix={
        now.trouble === 'refused' && (
          <TextButton onClick={() => void askMac('openPane', now.from === 'mic' ? 'microphone' : 'sound')} className="-ml-2">
            {says.openSettings}
          </TextButton>
        )
      }
      kept={kept}
      removed={removed}
      isBig={isBig !== ''}
      isHeard={isHeard}
      language={language}
      words={words}
      act={{
        listen,
        facts: () => setFacts({}),
        end: () => order({ do: 'end' }),
        sign: (isOn) => order({ do: 'sign', isOn }),
        bigger: (big) => setIsBig(big ? 'yes' : ''),
        hear: (isOn) => {
          setIsHeard(isOn)
          order({ do: 'hear', isOn })
        },
        writeAgain: () => (isLive ? order({ do: 'write-again' }) : desk.writeAgain()),
        keep: () => (isLive ? order({ do: 'keep' }) : void desk.keep()),
        signNotes:
          language === 'en' && now.notes
            ? () => {
                if (teller.isOn) return teller.stop()
                const { about, asked } = now.notes ?? { about: '', asked: [] }
                teller.tell([about, asked.length > 0 && words.notes.asked, ...asked].filter(Boolean).join('\n'))
              }
            : undefined,
        another: close,
        open: desk.open,
        onRemoved: setRemoved,
        remove: () => {
          const gone = kept?.find(({ id }) => id === now.id)
          if (!gone) return
          setRemoved(gone)
          void removeCall(gone.id)
          close()
        },
      }}
      level={call?.level ?? noLevel}
    />
  )
}
