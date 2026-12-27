'use client'

import type { CallNow } from '@app/core/calls/desk'
import type { CallWords } from '@app/core/i18n/calls'
import type { SigningWords } from '@app/core/i18n/signing'
import { Switch } from '../components/switch'
import type { Teller } from '../hooks/use-teller'
import { Signing } from '../reading/signing'
import { ROOM } from '../signing/room'
import type { StageView } from '../signing/view'
import { You } from '../signing/you'
import { LiveFilm } from './call-parts'

const nothing = () => {}

type CallRoomProps = {
  now: Pick<CallNow, 'step' | 'isSigned' | 'film' | 'isSigningUsed' | 'isWatching'>
  /** Your answer, while you sign it. */
  view: StageView
  isAnswering: boolean
  /** They're reading what happens to their picture, and that has its own key to have it signed. */
  hasFacts: boolean
  /** She has the notes to sign. */
  teller?: Teller
  words: CallWords
  signing: SigningWords
  onSign: (isOn: boolean) => void
}

/** Where the signing is. She signs what they say, and steps aside for you when you answer. */
export function CallRoom({ now: { step, isSigned, film, isSigningUsed, isWatching }, view, isAnswering, hasFacts, teller, words, signing, onSign }: CallRoomProps) {
  const isOn = step === 'on' || step === 'back'
  /** On a phone there's a picture only while somebody signs. */
  const isSeen = isSigned || Boolean(teller?.isOn)
  /** On a phone nobody is in the picture yet, and the words need the room. */
  const isAway = (isOn || hasFacts) && !isSeen
  const room = isAway && !isAnswering ? ROOM.none : isSeen || isAnswering ? ROOM.signing : ROOM.still
  return (
    <div className={`relative overflow-clip rounded-panel ${room}`}>
      <Signing
        film={teller?.view.film}
        take={teller?.view.take ?? 0}
        isPlaying={teller?.view.phase === 'signing'}
        label={isOn ? words.signIt : words.start.signer}
        says={teller?.view.phase === 'waiting' ? words.oneMoment : undefined}
        onEnded={teller?.ended ?? nothing}
        className={`size-full ${isAway ? 'max-lg:hidden' : ''}`}
      >
        {isSigned && <LiveFilm film={film} />}
      </Signing>
      {isOn && !isWatching && !hasFacts && (
        <div className="absolute inset-x-4 bottom-4 flex justify-center max-lg:data-[off=true]:static" data-off={!isSigned}>
          {isSigningUsed ? (
            <p className="rounded-[1.375rem] bg-white px-5 py-2.5 text-center text-body font-semibold text-balance shadow-float">{words.signItUsed}</p>
          ) : (
            <Switch isOn={isSigned} onChange={onSign} className="rounded-full bg-white py-1 pr-6 pl-3 font-semibold! shadow-float max-lg:in-data-[off=true]:shadow-none">
              {words.signIt}
            </Switch>
          )}
        </div>
      )}
      {isAnswering && (
        <div className="absolute inset-0 animate-arrive bg-page">
          <You view={view} words={signing} size="room" />
        </div>
      )}
    </div>
  )
}
