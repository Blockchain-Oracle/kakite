// Talk. Somebody is in front of you, and nobody presses anything: they talk, and you see it signed. You sign, and they hear it.
// The screen is yours. What's for them is one line, whose turn it is, and your words.
import { makerHere } from '@kakite/core/hearing/ear'
import { baseOf, ENGLISH, languageName } from '@kakite/core/languages'
import { addressOf } from '@kakite/core/places'
import { SAY } from '@kakite/core/talk/steer'
import type { Talk as Talking, TalkNow, Yours } from '@kakite/core/talk/talk'
import { useQueryClient } from '@tanstack/react-query'
import {
  ChevronRight,
  Clock,
  Ear,
  EarOff,
  Ellipsis,
  EraserIcon,
  Languages,
  ShieldAlert,
  Users,
  Volume2,
} from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { VOICES } from '../data/answering.ts'
import { setWays, useLeft, useMe, useWays } from '../data/me.ts'
import { useAfters } from '../data/kept-talks.ts'
import { big, lesson } from '../data/phrases.ts'
import { stopPlayed } from '../data/played.ts'
import { isAskedFirst, leaveTalk, setTalks, speaks, startTalk, useTalk, useTalks } from '../data/talk.ts'
import { namesNow } from '../data/things.ts'
import { device } from '../data/this-device.ts'
import { inTheWay, Says, useSigner, type InTheWay } from '../frame/in-the-way.tsx'
import { PageHead } from '../frame/page-head.tsx'
import { useShape } from '../frame/shape-context.ts'
import { Lesson } from '../frame/lesson.tsx'
import { TalkAsks } from '../frame/talk-asks.tsx'
import { Everybody, WhatYouMissed, WhoIs, type AsksWho } from '../frame/talk-people.tsx'
import { Stands, Turn, turnSays, Words } from '../frame/talk-words.tsx'
import { useWhere } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'
import { Choice, Setting, SwitchSetting } from '../parts/settings.tsx'
import { Task } from '../parts/task.tsx'
import { AfterTalk, ItsOver } from './kept-talk.tsx'
import { Pick } from './languages.tsx'
import { LinkTalk, Ways } from './link-talk.tsx'
import { Phrases } from './phrases.tsx'
import { Plays } from './plays.tsx'

export function Talk() {
  const { knows } = useTalks(),
    left = useLeft(),
    { inside, go } = useWhere(),
    [what, shows = ''] = inside
  // "Show them how to sign thank you", asked for in another place.
  useEffect(() => {
    if (what !== 'show') return
    lesson.set(shows)
    go(addressOf('talk'))
  }, [what, shows, go])
  // They listen to nobody, so there's nothing to understand first.
  if (what === 'phrases') return <Phrases key={left} />
  if (what === 'plays') return <Plays key={left} />
  if (!knows) return <Before />
  return what === 'link' ? <LinkTalk /> : <Now writes={what === 'write'} />
}

/* ---------- the first time ---------- */

function Before() {
  const client = useQueryClient(),
    { voice } = useWays(),
    { keep } = useShape()
  const start = () => {
    if (!voice) void setWays(client, { voice: VOICES[0][0] }).catch(() => {})
    setTalks({ knows: true })
  }
  return (
    <>
      <PageHead place="talk" name="Talk" />
      <div className="before-talk">
        <h2>They talk, and you see it signed. You sign, and they hear a voice.</h2>
        <ul className="lines">
          <li>
            <Ear size={22} aria-hidden />
            <span>
              {device().app === 'web'
                ? `${makerHere()} made this browser, and hears them to write down their words. `
                : ''}
              I keep no sound.
            </span>
          </li>
          <li>
            <Users size={22} aria-hidden />
            <span>
              With more than one of them, I tell their voices apart on this device. I forget them when the talk ends.
            </span>
          </li>
          <li>
            <ShieldAlert size={22} aria-hidden />
            <span>
              I mustn’t speak for you to the police, in a medical emergency, or to find out what an illness is.{' '}
              <button type="button" className="link" onClick={() => void keep('Emergency', { typed: true })}>
                Emergency
              </button>
            </span>
          </li>
        </ul>
        <Setting name="Your voice">
          <Choice
            name="Your voice"
            of={VOICES}
            now={voice ?? VOICES[0][0]}
            change={(to) => void setWays(client, { voice: to }).catch(() => {})}
          />
        </Setting>
        <p className="gap foot">
          <Button onClick={start}>I understand</Button>
        </p>
      </div>
    </>
  )
}

/* ---------- the talk ---------- */

function Now({ writes }: { /** They were asked to write it down. */ writes: boolean }) {
  const client = useQueryClient(),
    { talk } = useTalk()
  // Somebody in front of them goes before a video.
  useEffect(() => {
    stopPlayed()
    startTalk(client)
    return leaveTalk
  }, [client])
  return talk ? (
    <Live
      talk={talk}
      writes={writes}
      again={() => {
        lesson.set(undefined)
        startTalk(client)
      }}
    />
  ) : null
}

const useNow = (talk: Talking) =>
  useSyncExternalStore(
    talk.listen,
    () => talk.now,
    () => talk.now,
  )

function Live({ talk, writes, again }: { talk: Talking; writes: boolean; again: () => void }) {
  const client = useQueryClient(),
    [asked, setAsked] = useState<AsksWho>()
  const now = useNow(talk),
    { phase, lines, isForgetting, signer } = now,
    isOver = phase === 'over'
  const { talks } = useShape(),
    name = useMe().data?.person?.name.trim().split(' ')[0]
  useEffect(() => {
    if (isOver) return
    talks(talk)
    return () => talks(undefined)
  }, [talks, talk, isOver])
  const [isFlat, setIsFlat] = useState(false),
    [theyType, setTheyType] = useState(writes),
    [isOpen, setIsOpen] = useState(false)
  const after = useAfters().find((one) => one.talk === talk),
    shown = lesson.useNow(),
    isShowing = shown !== undefined && !isOver
  // Where nobody can be heard, they can still type.
  const canType = !isOver && (theyType || (now.deaf ? !now.deaf.again || now.deaf.code === 'no-internet' : false))
  return (
    <section className="talk" data-over={isOver ? '' : undefined} data-empty={lines.length ? undefined : ''}>
      <PageHead place="talk" name="Talk">
        <Ways now="here" />
      </PageHead>
      {isFlat && !isOver && !isShowing && <Facing now={now} name={name} />}
      {!isOver && <Everybody now={now} ask={setAsked} />}
      {after ? (
        <AfterTalk
          after={after}
          begins={howItEnded(now.isAlone)}
          again={
            <Button look={after.is === 'asked' || after.unsafe ? 'plain' : 'main'} onClick={again}>
              New talk
            </Button>
          }
        />
      ) : isOver ? (
        <ItsOver />
      ) : isShowing ? (
        <Lesson talk={talk} signer={signer} words={shown} isFlat={isFlat} />
      ) : (
        <Words talk={talk} now={now} isOver={false} canKeep={!isForgetting} ask={setAsked}>
          {!lines.length && <Hello isDeaf={Boolean(now.deaf)} canType={canType} />}
        </Words>
      )}
      {isOver ? (
        !after && <Over now={now} again={again} />
      ) : (
        <>
          <div className="talk-room">
            {now.missed ? (
              <WhatYouMissed talk={talk} now={now} />
            ) : (
              <Notice talk={talk} now={now} isShowing={isShowing} open={() => setIsOpen(true)} />
            )}
            {/* Nobody signs while they pick what to learn. */}
            {signer && shown !== '' && <Stands signer={signer} now={now} />}
            {canType && !isShowing && <TheyType talk={talk} />}
          </div>
          {!isShowing && (
            <TalkAsks
              talk={talk}
              now={now}
              said={(starter) => {
                if (starter === 'write') setTheyType(true)
              }}
            />
          )}
          <footer className="talk-foot">
            <Turn talk={talk} now={now} name={name} />
            <Button look="round" aria-label="More" onClick={() => setIsOpen(true)}>
              <Ellipsis size={22} aria-hidden />
            </Button>
            <Button
              look="plain"
              onClick={() => {
                lesson.set(undefined)
                talk.end()
              }}
            >
              End
            </Button>
          </footer>
          <About
            talk={talk}
            now={now}
            isOpen={isOpen}
            close={() => setIsOpen(false)}
            flat={[isFlat, setIsFlat]}
            types={[theyType, setTheyType]}
          />
          <WhoIs
            talk={talk}
            people={now.people}
            asked={asked}
            close={() => setAsked(undefined)}
            names={namesNow(client)}
          />
          {now.wants && (
            <div className="talk-wants" key={now.wants.times} data-flat={isFlat ? '' : undefined} role="status">
              <p>{now.wants.words}</p>
            </div>
          )}
        </>
      )}
    </section>
  )
}

const Hello = ({ isDeaf, canType }: { isDeaf: boolean; canType: boolean }) => (
  <div className="talk-hello">
    <p>{isDeaf ? 'I’m Deaf.' : 'I’m Deaf. Just talk.'}</p>
    <p>
      {!isDeaf
        ? 'I’ll see it signed. Your words are written down here.'
        : canType
          ? 'Type here, and I’ll see it signed.'
          : 'One moment.'}
    </p>
  </div>
)

/** The other half of a phone that lies between two people. */
function Facing({ now, name }: { now: TalkNow; name: string | undefined }) {
  // One that may say something else in their language isn't theirs to read before you say so.
  const last = now.lines.findLast((one): one is Yours => one.by === 'you' && one.is !== 'doubt')
  return (
    <div className="talk-facing" aria-hidden>
      {last ? <p dir="auto">{last.theirs ?? last.words}</p> : <p>I’m Deaf. Just talk.</p>}
      <small>{turnSays(now, name)}</small>
    </div>
  )
}

/* ---------- what gets in the way, one thing at a time ---------- */

function Notice({
  talk,
  now,
  isShowing,
  open,
}: {
  talk: Talking
  now: TalkNow
  /** The signer shows somebody a sign, so nothing else is signed. */ isShowing: boolean
  open: () => void
}) {
  const { getting: fetches } = useTalk(),
    signs = useSigner(now.signer),
    [seesSwitch, setSeesSwitch] = useState(false)
  const it = noticeOf()
  if (!it) return null
  return <Says it={it} talk={talk} now={now} signs={signs} isRead={isShowing} />

  function noticeOf(): InTheWay | undefined {
    const { deaf, phase, lines, language, isForgetting } = now,
      last = lines.at(-1),
      its = languageName(language),
      getting = fetches ?? (now.getting === undefined ? undefined : { language, part: now.getting })
    if (phase === 'asks')
      return { Icon: Clock, says: 'Nobody has talked for 5 minutes.', acts: [['Keep listening', talk.goOn]] }
    if (last?.by === 'you' && last.is === 'press')
      return { Icon: Volume2, says: 'Press once, and I can speak here.', acts: [['Say it', talk.wake]] }
    if (deaf?.code === 'mic-off')
      return {
        Icon: EarOff,
        says: seesSwitch ? 'Press the sign beside the address, at the top, and switch the microphone on.' : deaf.says,
        acts: seesSwitch
          ? [['Try again', talk.open]]
          : [
              ['Show me the switch', () => setSeesSwitch(true)],
              ['Try again', talk.open],
            ],
      }
    if (deaf?.code === 'cant-hear-that')
      return { Icon: Languages, says: `I can’t hear ${its} here.`, acts: [['Another language', open]] }
    if (deaf?.code === 'no-internet')
      return { Icon: EarOff, says: 'No internet, so I can’t hear them. They can type here, and they still hear you.' }
    if (deaf)
      return {
        Icon: EarOff,
        says: deaf.says,
        ...(deaf.again && deaf.code !== 'hears-nothing' && { acts: [['Try again', talk.open]] }),
      }
    if (getting)
      return {
        Icon: Languages,
        says: `Getting ${languageName(getting.language)} ready on this device. ${Math.round(getting.part * 100)}%`,
      }
    if (last?.by === 'you' && last.isUnheard && !last.isCut)
      return {
        Icon: Volume2,
        says: 'I couldn’t hear myself. Is the sound off?',
        acts: [['Say it again', () => talk.sayAgain(last.id)]],
      }
    if (last?.by === 'you' && last.is === 'read')
      return {
        Icon: Volume2,
        says: last.why ? 'They can’t hear this one.' : `I have no voice for ${its}.`,
        acts: [['Show it big', () => big.set({ words: last.theirs ?? last.words })]],
      }
    const other = inTheWay(talk, now, signs, open)
    if (other) return other
    return isForgetting ? { Icon: EraserIcon, says: 'Nothing from this talk is kept.' } : undefined
  }
}

function TheyType({ talk }: { talk: Talking }) {
  const [words, setWords] = useState('')
  return (
    <form
      className="talk-type field"
      onSubmit={(sent) => {
        sent.preventDefault()
        talk.typed(words)
        setWords('')
      }}
    >
      <input
        aria-label="They type here"
        placeholder="Type here, and I’ll see it signed"
        value={words}
        autoComplete="off"
        enterKeyHint="send"
        onChange={(typed) => setWords(typed.target.value)}
      />
      <Button type="submit" disabled={!words.trim()}>
        Sign it
      </Button>
    </form>
  )
}

/* ---------- this talk, the way they want it ---------- */

type Has = [boolean, (is: boolean) => void]
function About({
  talk,
  now: { lines, language, isForgetting, cantName },
  isOpen,
  close,
  flat,
  types,
}: {
  talk: Talking
  now: TalkNow
  isOpen: boolean
  close: () => void
  flat: Has
  types: Has
}) {
  const client = useQueryClient(),
    { voice, keeps } = useWays(),
    { hello, how, angry } = useTalks(),
    { keep } = useShape(),
    [picks, setPicks] = useState(false),
    isEnglish = baseOf(language) === ENGLISH,
    knowsKept = lines.some((one) => one.by === 'you' && one.tellsKept)
  const shut = () => {
    setPicks(false)
    close()
  }
  if (picks)
    return (
      <Task title="What do they speak?" open={isOpen} close={shut}>
        <Pick
          has={[language]}
          pick={(one) => {
            speaks(one)
            shut()
          }}
        />
      </Task>
    )
  return (
    <Task title="This talk" open={isOpen} close={shut}>
      <button type="button" className="item bare" onClick={() => setPicks(true)}>
        <span>
          <b>They speak {languageName(language)}</b>
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>
      <button
        type="button"
        className="item bare"
        onClick={() => {
          shut()
          lesson.set('')
        }}
      >
        <span>
          <b>Show them a sign</b>
          <small>The signer does it, and they try it.</small>
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>
      {isEnglish && (
        <Setting name="Your voice">
          <Choice
            name="Your voice"
            of={VOICES}
            now={voice ?? VOICES[0][0]}
            change={(to) => {
              talk.otherVoice()
              void setWays(client, { voice: to }).catch(() => {})
            }}
          />
        </Setting>
      )}
      <SwitchSetting
        name="Say hello first"
        why={`“${keeps === 'always' ? SAY.helloKept : SAY.hello}”`}
        on={hello}
        change={(to) => setTalks({ hello: to })}
      />
      {keeps !== 'never' && !isForgetting && !knowsKept && (
        <button
          type="button"
          className="item bare"
          aria-label="Tell them I keep the words"
          onClick={() => {
            shut()
            talk.sayKept()
          }}
        >
          <span>
            <b>Tell them I keep the words</b>
            <small>{SAY.kept}</small>
          </span>
        </button>
      )}
      <SwitchSetting
        name="Say how they said it"
        why="Laughing, shouting, maybe joking, maybe angry. A “maybe” is a guess."
        on={how}
        change={(to) => setTalks({ how: to })}
      />
      {how && isAskedFirst() && (
        <SwitchSetting
          name="Guess when they’re angry"
          why="Not at work or at school: in many countries a computer may not guess that there."
          on={angry}
          change={(to) => setTalks({ angry: to })}
        />
      )}
      <SwitchSetting name="Lay it between us" why="Your words turn round to them." on={flat[0]} change={flat[1]} />
      <SwitchSetting
        name="They type"
        why="When it’s too loud, or they’d rather not talk."
        on={types[0]}
        change={types[1]}
      />
      <SwitchSetting
        name="Write nothing down"
        why="Every sentence goes when the next one comes."
        on={isForgetting}
        change={talk.forget}
      />
      {cantName && (
        <p className="tip">
          {cantName === 'slow'
            ? 'This device is too slow to tell voices apart, so I can’t say who’s talking.'
            : 'I can’t tell voices apart right now, so I can’t say who’s talking.'}
        </p>
      )}
      <div className="end">
        <Button
          look="plain"
          onClick={() => {
            shut()
            void keep('Emergency', { typed: true })
          }}
        >
          Emergency
        </Button>
      </div>
    </Task>
  )
}

/* ---------- it's over ---------- */

function Over({ now: { isAlone, isForgetting }, again }: { now: TalkNow; again: () => void }) {
  return (
    <div className="talk-over">
      <p>
        {howItEnded(isAlone)}
        {isForgetting && ' Nothing from it is kept.'}
      </p>
      <div className="gap">
        <Button onClick={again}>New talk</Button>
      </div>
    </div>
  )
}
const howItEnded = (isAlone: boolean | undefined) =>
  isAlone ? 'I stopped listening, because nobody was talking.' : 'I stopped listening.'
