// Kakite beside a video, a lesson or a voice message that somebody talks in. It comes by itself, and goes when nobody talks any more.
import type { Named } from '@kakite/core/hearing/sounds'
import { baseOf, languageName } from '@kakite/core/languages'
import { Loud } from '@kakite/ui/frame/in-the-way'
import { whoAsks, type AsksWho } from '@kakite/ui/frame/talk-people'
import { SwitchSetting } from '@kakite/ui/parts/settings'
import { Ellipsis, X } from 'lucide-react'
import { useState } from 'react'
import type { Act } from './now.ts'
import { mac } from '../bridge.ts'
import { Hinders, line, Row, useKeyboard, WhatLanguage, WhoTalks } from './call.tsx'
import { OneLine } from './line.tsx'
import type { AsksPlay, usePlays } from './use-plays.ts'

type Playing = ReturnType<typeof usePlays>
/** One small word at the edge, and it goes by itself. From the sound alone it can be wrong, so it never says more than this. */
const SOUNDS: Record<Named, string> = {
  laughing: 'Laughing',
  crying: 'Crying',
  clapping: 'Clapping',
  dog: 'A dog',
  ringing: 'Something rings',
  knock: 'Knocking',
  bell: 'A bell',
  siren: 'A siren',
  glass: 'Glass breaks',
  thunder: 'Thunder',
  coughing: 'Coughing',
  scream: 'Screaming',
}

type Opened = 'more' | 'language' | 'who' | AsksWho
export function InPlay({ play, open }: { play: Playing; open: (path: string) => void }) {
  const { now, talkNow, asks, named, isAsked, isOver } = play,
    [opened, setOpened] = useState<Opened>(),
    shut = () => setOpened(undefined)
  useKeyboard(typeof opened === 'object')
  if (isAsked) return line('The Mac asks if I may hear it. Press Allow.')
  if (!now || !talkNow)
    return asks ? (
      <Asks play={play} asks={asks} />
    ) : named ? (
      <OneLine
        key={`${named.app.id} ${named.what}`}
        is="line"
        says={`${SOUNDS[named.what]} in ${named.app.name}`}
        next={play.passed}
      />
    ) : null
  const {
    talk,
    app: { name },
  } = now
  if (opened) {
    return (
      <div className="call-more">
        <p className="call-head">
          <b>
            {typeof opened === 'object'
              ? whoAsks(opened)
              : { more: `What ${name} plays`, language: 'What do they speak?', who: 'Who’s talking?' }[opened]}
          </b>
          <button type="button" className="shuts" aria-label="Close" onClick={shut}>
            <X size={19} aria-hidden />
          </button>
        </p>
        {opened === 'language' && (
          <WhatLanguage
            has={talkNow.language}
            pick={(language) => {
              play.speaks(language)
              shut()
            }}
          />
        )}
        {(opened === 'who' || typeof opened === 'object') && (
          <WhoTalks talk={talk} now={talkNow} opened={opened} open={setOpened} close={shut} />
        )}
        {opened === 'more' && (
          <div className="part-here">
            <SwitchSetting
              name="Sign it"
              why="Off, and you only read the words."
              on={!now.isRead}
              change={(is) => {
                shut()
                play.reads(!is)
              }}
            />
            {talkNow.lines.length > 0 && (
              <Row
                isNow
                says="What did I miss?"
                does={() => {
                  shut()
                  talk.missed()
                }}
              />
            )}
            {talkNow.people.length > 1 && <Row says="Who’s talking?" does={() => setOpened('who')} />}
            <Row says={`They speak ${languageName(baseOf(talkNow.language))}`} does={() => setOpened('language')} />
            <Row
              isNow
              says={`Never in ${name}`}
              does={() => {
                shut()
                play.away(now.app)
              }}
            />
            <Row
              says="When I come up by myself"
              does={() => {
                shut()
                open('/you/sounds')
              }}
            />
          </div>
        )}
      </div>
    )
  }
  return (
    <>
      {asks ? (
        <Asks play={play} asks={asks} />
      ) : (
        <Hinders talk={talk} now={talkNow} pick={() => setOpened('language')} />
      )}
      <p className="call-rest">
        <span className="call-waits">
          {now.isRead ? `Writing down ${name}` : `Signing ${name}`}
          <Loud talk={talk} isOn={now.isOn} />
        </span>
        <i aria-hidden />
        <span>
          {isOver && !now.isRead ? (
            <button type="button" className="dark" onClick={() => talk.allAgain()}>
              Sign it again
            </button>
          ) : (
            <button type="button" className="dark" onClick={play.notThis}>
              Not this one
            </button>
          )}
          <button type="button" className="over type" aria-label="More" title="More" onClick={() => setOpened('more')}>
            <Ellipsis size={21} aria-hidden />
          </button>
        </span>
      </p>
    </>
  )
}

/** One question at a time. Each goes by itself when nobody answers. */
function Asks({ play, asks }: { play: Playing; asks: AsksPlay }) {
  const { close } = play,
    lines = (): { says: string; small?: string; acts: Act[] } => {
      switch (asks.is) {
        case 'first':
          return {
            says: `Something’s playing in ${asks.app.name}. Shall I sign it when somebody talks?`,
            small: 'I hear it on this Mac and keep nothing. Only the words go out, to be signed.',
            acts: [
              { says: 'Yes', does: play.yes },
              { says: `Not in ${asks.app.name}`, does: () => play.away(asks.app) },
            ],
          }
        case 'never':
          return {
            says: `Never in ${asks.app.name}?`,
            acts: [
              { says: 'Only not this one', does: close },
              { says: `Never in ${asks.app.name}`, does: () => play.away(asks.app) },
            ],
          }
        case 'which':
          return {
            says: 'Two apps are playing. Which one?',
            acts: asks.apps.map((app) => ({ says: app.name, does: () => play.this(app) })),
          }
        case 'goOn':
          return {
            says: 'I’ve signed for 20 minutes. Shall I go on?',
            small: 'There’s one hour of signing a day. The words go on either way.',
            acts: [
              { says: 'Go on', does: play.goOn },
              { says: 'Only the words', does: play.onlyWords },
            ],
          }
        case 'silent':
          return {
            says: `I hear nothing from ${asks.app.name}.`,
            small: 'It may be paused. Try again when you see somebody talking.',
            acts: [],
          }
        case 'nobody':
          return {
            says: `Nobody talks in ${asks.app.name} right now.`,
            small: 'Choose it again when somebody talks.',
            acts: [],
          }
        case 'notAllowed':
          return {
            says: 'I’m not allowed to hear what your Mac plays.',
            acts: [{ says: 'Show me the switch', does: () => void mac.ask('openHearingSwitch') }],
          }
      }
    }
  return (
    <OneLine
      isStill={asks.is === 'first'}
      key={asks.is}
      is="line"
      {...lines()}
      stays={asks.is === 'never' || asks.is === 'silent' || asks.is === 'nobody' ? 'long' : 'waits'}
      next={asks.is === 'which' ? () => play.this(asks.apps[0]) : asks.is === 'goOn' ? play.onlyWords : close}
    />
  )
}
