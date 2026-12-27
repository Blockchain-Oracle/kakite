'use client'

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { aboutCall } from '@app/core/calls/about'
import { asStart } from '@app/core/calls/desk'
import { canShareSound } from '@app/core/calls/sound'
import { type KeptCall, removeCall } from '@app/core/calls/store'
import { EXAMPLE_ANSWER, type Way } from '@app/core/constants/calls'
import type { Language } from '@app/core/i18n'
import { callWords } from '@app/core/i18n/calls'
import { signingWords } from '@app/core/i18n/signing'
import { asWatched, watchingWords } from '@app/core/i18n/watching'
import { useDevice } from '../frame/device'
import { isListening, useCallAnswer } from '../hooks/use-call-answer'
import { useCallDesk, useKeptCalls } from '../hooks/use-call-desk'
import { canFloat, useFloating } from '../hooks/use-floating'
import { FACTS_READ, useKept, useSoundFacts } from '../hooks/use-kept'
import { mayRemember, useKnownInCall } from '../hooks/use-memory'
import { useTeller } from '../hooks/use-teller'
import { useWatching } from '../hooks/use-watching'
import { Facts } from '../signing/notices'
import { CallFacts } from './call-start'
import { CallStrip } from './call-strip'
import { CallsView } from './calls-view'
import { WatchStrip } from './watch-strip'

const noSubscription = () => () => {}
const never = () => false

type CallsScreenProps = { language: Language }

/** What people say, in words, while they say it. And your signed answer, said aloud or ready for the chat. */
export function CallsScreen({ language }: CallsScreenProps) {
  const signing = signingWords(language)
  const device = useDevice()
  const [now, desk] = useCallDesk({ base: device.base, language })
  const words = now.isWatching ? asWatched(callWords(language), language) : callWords(language)
  const kept = useKeptCalls()
  const canShare = useSyncExternalStore(noSubscription, canShareSound, never)
  const mayFloat = useSyncExternalStore(noSubscription, canFloat, never)
  const floating = useFloating()

  const soundFacts = useSoundFacts()
  const [cameraFacts, setCameraFacts] = useKept('device', FACTS_READ)
  const [facts, setFacts] = useState<{ about: 'sound'; next?: Way } | { about: 'camera' }>()
  const [isBig, setIsBig] = useKept('device', 'call-words')
  const [removed, setRemoved] = useState<KeptCall>()
  const [isHeard, setIsHeard] = useState(false)
  const teller = useTeller(device.base)
  const watching = useWatching(now.said, () => desk.get().said, teller)
  const known = useKnownInCall(now)

  const isOn = isListening(now)
  const { stage, answer, quick, isUnanswered, forgetSent } = useCallAnswer({
    now,
    desk,
    base: device.base,
    mayFilm: cameraFacts !== '',
    onAskFirst: () => setFacts({ about: 'camera' }),
    isPaused: facts !== undefined,
    isInSight: () => floating.small !== undefined,
    toChat: async (text) => {
      await device.copy(text)
      return { how: 'copied' }
    },
    onOver: floating.close,
    language,
    words,
    signing,
  })

  const start = (way: Way) => {
    setFacts(undefined)
    forgetSent()
    setRemoved(undefined)
    setIsHeard(false)
    teller.stop()
    void desk.start({ ...asStart(way, 'share'), about: way === 'share' || way === 'mic' ? aboutCall({}, mayRemember([])) : undefined })
  }
  const listen = (way: Way) => {
    if (!soundFacts.isRead(way)) return setFacts({ about: 'sound', next: way })
    start(way)
  }

  // It has to be plain from any tab that something here is listening.
  useEffect(() => {
    if (!isOn) return
    const { title } = document
    document.title = `● ${words.listening}`
    return () => {
      document.title = title
    }
  }, [isOn, words.listening])

  // The front page's link leads straight to the example. Once followed, a reload starts clean.
  const onArrive = useEffectEvent(() => {
    if (location.hash !== '#example') return
    history.replaceState(history.state, '', location.pathname)
    listen('example')
  })
  useEffect(() => {
    const first = setTimeout(() => onArrive())
    return () => clearTimeout(first)
  }, [])

  /** What floats on top of the call, or of the video. */
  const small = () =>
    now.isWatching ? (
      <WatchStrip
        now={now}
        watching={watching}
        teller={teller}
        level={desk.level}
        words={words}
        says={watchingWords(language)}
        onKeep={() => void desk.keep()}
        onEnd={desk.end}
      />
    ) : (
      <CallStrip now={now} answer={answer} quick={quick} level={desk.level} known={known} language={language} words={words} signing={signing} onSign={desk.sign} onEnd={desk.end} />
    )

  return (
    <>
      <CallsView
        now={now}
        answering={{ answer, quick }}
        elsewhere={floating.small && !now.isWatching ? words.isOnTop : undefined}
        watching={watching}
        known={known}
        teller={teller}
        ways={canShare ? ['share', 'mic', 'watch', 'example'] : ['mic', 'example']}
        facts={
          facts?.about === 'camera' ? (
            <Facts
              words={signing}
              teller={teller}
              onNo={() => setFacts(undefined)}
              onYes={() => {
                setCameraFacts('yes')
                setFacts(undefined)
                stage.signNow()
              }}
            />
          ) : facts ? (
            <CallFacts
              isVideo={facts.next === 'watch'}
              words={facts.next === 'watch' ? asWatched(callWords(language), language) : callWords(language)}
              signing={signing}
              teller={teller}
              onNo={() => setFacts(undefined)}
              onYes={
                facts.next &&
                (() => {
                  if (!facts.next) return
                  soundFacts.agree(facts.next)
                  start(facts.next)
                })
              }
            />
          ) : undefined
        }
        kept={kept}
        removed={removed}
        isBig={isBig !== ''}
        isHeard={isHeard}
        float={mayFloat && now.from !== 'example' ? { isOn: floating.small !== undefined, open: () => void floating.open(), close: floating.close } : undefined}
        language={language}
        words={words}
        act={{
          listen,
          facts: () => setFacts({ about: 'sound' }),
          end: desk.end,
          sign: desk.sign,
          bigger: (big) => setIsBig(big ? 'yes' : ''),
          hear: (aloud) => {
            setIsHeard(aloud)
            desk.hearExample(aloud)
          },
          letHerAnswer: now.from === 'example' && isUnanswered ? () => stage.playSample(EXAMPLE_ANSWER) : undefined,
          writeAgain: desk.writeAgain,
          keep: () => void desk.keep(),
          signNotes:
            language === 'en' && now.notes
              ? () => {
                  if (teller.isOn) return teller.stop()
                  const { about, asked } = now.notes ?? { about: '', asked: [] }
                  teller.tell([about, asked.length > 0 && words.notes.asked, ...asked].filter(Boolean).join('\n'))
                }
              : undefined,
          another: () => {
            teller.stop()
            desk.close()
          },
          open: desk.open,
          onRemoved: setRemoved,
          remove: () => {
            const call = kept?.find(({ id }) => id === now.id)
            if (!call) return
            setRemoved(call)
            void removeCall(call.id)
            desk.close()
          },
        }}
        level={desk.level}
      />
      {floating.small && createPortal(small(), floating.small.document.body)}
    </>
  )
}
