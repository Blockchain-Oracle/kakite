'use client'

import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PRODUCT_NAME } from '@app/core/constants/product'
import type { Language } from '@app/core/i18n'
import { macSigningWords, macWords } from '@app/core/i18n/mac'
import { macCallPanel, macCallWords } from '@app/core/i18n/mac-calls'
import { asWatched, watchingWords } from '@app/core/i18n/watching'
import { CallFacts, CallOpening } from '@app/ui/calls/call-start'
import { CallStrip } from '@app/ui/calls/call-strip'
import { WatchStrip } from '@app/ui/calls/watch-strip'
import { Mark } from '@app/ui/components/mark'
import { CallTroubleBody, ListeningNow, OfferBody } from '@app/ui/panel/call-bodies'
import { Shell } from '@app/ui/panel/shell'
import { useCallShot } from './call-screens'

const nothing = () => {}

/** A call hanging from a Mac's camera. The states are the same ones the page has. */
export function PanelCallShot({ state, language }: { state: string; language: Language }) {
  const { props, answering } = useCallShot(state.replace('call-panel-', 'call-'), language)
  const { now, level, watching, teller } = props
  const words = now.isWatching ? asWatched(macCallWords(language), language) : macCallWords(language)
  const says = watchingWords(language)
  const signing = macSigningWords(language, 'Alt+Space')
  const [icon, setIcon] = useState<string>()
  useEffect(() => {
    const timer = setTimeout(() => setIcon((globalThis as { labIcon?: string }).labIcon))
    return () => clearTimeout(timer)
  }, [])
  const isPlaying = state === 'call-panel-offer-playing'
  const isOffer = state === 'call-panel-offer' || isPlaying
  const isFacts = state.startsWith('call-panel-facts')
  const isOver = now.step === 'over'
  const isOn = !isOffer && !isFacts && (now.step === 'on' || now.step === 'back')
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[linear-gradient(160deg,#cfd6e6,#9fb0cf_60%,#7a8fb8)]">
      <div className="absolute inset-x-0 top-0 h-[37px] bg-white/50" />
      <Shell
        screen={{ housing: { width: 185, height: 37 }, menuBar: 37, spot: 'top' }}
        label={macWords(language).panel.label}
        isResting={false}
        isOpen={!isOver}
        wide={isOn ? 'call' : isOver ? 'strip' : 'facts'}
        left={
          isOn ? (
            <ListeningNow now={now} words={words} />
          ) : isOffer ? (
            <span>{isPlaying ? 'Google Chrome' : 'Zoom'}</span>
          ) : (
            <>
              <Mark className="size-4.5" /> <span>{isOver && now.isWatching ? says.off : isOver ? `${words.notes.ended}, ${words.notes.minutes(now.seconds)}` : PRODUCT_NAME}</span>
            </>
          )
        }
        right={
          <button type="button">{isOn ? words.end : isOver ? (now.isWatching ? (now.isKept ? says.open : says.keep) : macCallPanel(language).notes) : <X aria-hidden />}</button>
        }
      >
        {isOffer ? (
          <OfferBody offer={{ what: isPlaying ? 'playing' : 'call', name: 'Zoom', bundleId: '', icon }} language={language} onYes={nothing} onNo={nothing} onNever={nothing} />
        ) : isFacts ? (
          <div className="flex flex-col p-6">
            <CallFacts isVideo={now.isWatching} words={words} signing={signing} onYes={nothing} onNo={nothing} />
          </div>
        ) : isOn && watching && teller ? (
          <WatchStrip now={now} watching={watching} teller={teller} level={level} words={words} says={says} caps="⌥ ⇧ Space" isInPanel onKeep={nothing} onEnd={nothing} />
        ) : isOn ? (
          <CallStrip now={now} {...answering} level={level} known={props.known ?? []} language={language} words={words} signing={signing} isInPanel onSign={nothing} letHerAnswer={now.from === 'example' ? nothing : undefined} onEnd={nothing} />
        ) : now.trouble ? (
          <CallTroubleBody now={now} language={language} words={words} onAgain={nothing} onOpenSettings={nothing} />
        ) : (
          !isOver && (
            <div className="p-6">
              <CallOpening now={now} words={words} onCancel={nothing} />
            </div>
          )
        )}
      </Shell>
    </div>
  )
}
