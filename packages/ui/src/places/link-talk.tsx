// Talk with a link. They open it in any browser and just talk. They need no app and no account, and nobody comes in without you.
import { introduction, linkMessage } from '@kakite/core/link/message'
import { ENGLISH, languageName } from '@kakite/core/languages'
import type { GuestNow, LinkNow } from '@kakite/core/link/host'
import { HERE_MARK } from '@kakite/core/link/says'
import type { Person } from '@kakite/core/talk/people'
import type { TalkNow, Theirs } from '@kakite/core/talk/talk'
import { useQueryClient } from '@tanstack/react-query'
import {
  ChevronRight,
  Clock,
  DoorOpen,
  EarOff,
  Ellipsis,
  EraserIcon,
  Link2,
  MessageSquareText,
  MonitorSmartphone,
  SquarePlay,
  Users,
  Volume2,
  WifiOff,
} from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { VOICES } from '../data/answering.ts'
import { LinkSheet } from '../parts/link-sheet.tsx'
import { useAfters } from '../data/kept-talks.ts'
import {
  anotherLink,
  endsLink,
  insideOf,
  openLinkTalk,
  useKnocks,
  useLinkNow,
  useLinkTalk,
  type LinkTalk as Talking,
} from '../data/link-talk.ts'
import { setWays, useMe, useWays } from '../data/me.ts'
import { stopPlayed } from '../data/played.ts'
import { useInFront } from '../data/shared.ts'
import { Door } from '../frame/at-the-door.tsx'
import { inTheWay, Says, useSigner, type InTheWay } from '../frame/in-the-way.tsx'
import { shortly } from '../frame/short-name.ts'
import { PageHead } from '../frame/page-head.tsx'
import { useShape } from '../frame/shape-context.ts'
import { TalkAsks } from '../frame/talk-asks.tsx'
import { colourOf, Dot, WhatYouMissed } from '../frame/talk-people.tsx'
import { Stands, Turn, Words } from '../frame/talk-words.tsx'
import { Go } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Choice, Setting, SwitchSetting } from '../parts/settings.tsx'
import { SquareCode } from '../parts/square-code.tsx'
import { Task } from '../parts/task.tsx'
import { AfterTalk, ItsOver } from './kept-talk.tsx'
import { Pick } from './languages.tsx'

/** The ways to talk. */
export const Ways = ({ now }: { now: 'here' | 'link' | 'phrases' | 'plays' }) => (
  <nav className="choice talk-ways" aria-label="How you talk">
    <Go to={['talk']} aria-current={now === 'here' ? 'page' : undefined}>
      <Users size={19} aria-hidden />
      Here
    </Go>
    <Go to={['talk', 'link']} aria-current={now === 'link' ? 'page' : undefined}>
      <Link2 size={19} aria-hidden />
      With a link
    </Go>
    <Go to={['talk', 'phrases']} aria-current={now === 'phrases' ? 'page' : undefined}>
      <MessageSquareText size={19} aria-hidden />
      Phrases
    </Go>
    <Go to={['talk', 'plays']} aria-current={now === 'plays' ? 'page' : undefined}>
      <SquarePlay size={19} aria-hidden />
      Videos
    </Go>
  </nav>
)

export function LinkTalk() {
  const client = useQueryClient(),
    { its, why } = useLinkTalk()
  useEffect(() => {
    void openLinkTalk(client)
  }, [client])
  if (its) return <Its key={its.code} its={its} />
  return (
    <section className="talk" data-empty="">
      <PageHead place="talk" name="Talk">
        <Ways now="link" />
      </PageHead>
      {why ? (
        <div className="link-none">
          <p>{why.says}</p>
          <Button onClick={() => void openLinkTalk(client)}>Try again</Button>
        </div>
      ) : (
        <p className="link-none" role="status">
          <span className="spinner" aria-hidden />
          <span className="sr">Making your link</span>
        </p>
      )}
    </section>
  )
}

function Its({ its }: { its: Talking }) {
  const { link, talk } = its,
    client = useQueryClient(),
    isInFront = useInFront(),
    room = useLinkNow(link)!,
    now = useSyncExternalStore(
      talk.listen,
      () => talk.now,
      () => talk.now,
    ),
    knocks = useKnocks()
  // They see that you're looking at something else.
  useEffect(() => {
    link.away(!isInFront)
    return () => link.away(true)
  }, [link, isInFront])
  const inside = insideOf(room.guests),
    isOver = now.phase === 'over',
    isGoing = !isOver && (inside.length > 0 || now.lines.length > 0),
    { talks } = useShape()
  // Somebody they talk with goes before a video.
  useEffect(() => {
    if (!isGoing) return
    stopPlayed()
    talks(talk)
    return () => talks(undefined)
  }, [talks, talk, isGoing])
  return (
    <section className="talk" data-over={isOver ? '' : undefined} data-empty={isGoing ? undefined : ''}>
      <PageHead place="talk" name="Talk">
        <Ways now="link" />
      </PageHead>
      {!isOver && <Door knocks={knocks} />}
      {isOver ? (
        <Over its={its} now={now} again={() => void anotherLink(client)} />
      ) : isGoing ? (
        <Live its={its} now={now} room={room} />
      ) : (
        <Invite address={its.address} room={room} again={link.again} end={talk.end} />
      )}
    </section>
  )
}

/* ---------- nobody is here yet ---------- */

const shownAs = (address: string) => address.replace(/^https?:\/\//, '')
function Invite({
  address,
  room,
  again,
  end,
}: {
  address: string
  room: LinkNow
  again?: () => void
  end?: () => void
}) {
  const [sharing, show] = useState(false),
    trouble = brokeOf(room, again)
  if (room.line === 'no') return <p role="status">{trouble?.says}</p>
  return (
    <div className="link-invite">
      <figure>
        <SquareCode of={`${address}${HERE_MARK}`} label="A square that a phone in the same room can read" />
        <figcaption>At one table? Everybody opens it on their own phone.</figcaption>
      </figure>
      <div>
        <h2>Send this to whoever you want to talk to.</h2>
        <p className="invitation">{introduction.talk}</p>
        <div className="invite-copy">
          <span className="address">{shownAs(address)}</span>
          <Copy className="btn plain" words={linkMessage('talk', introduction.talk, address)} />
          <Button onClick={() => show(true)}>Share</Button>
        </div>
        <p className="fine">
          <DoorOpen size={20} aria-hidden />
          Nobody comes in without you.
        </p>
        {sharing && <LinkSheet kind="talk" end={end} address={address} close={() => show(false)} />}
        {trouble && (
          <div className="talk-notice" role="status">
            <trouble.Icon size={22} aria-hidden />
            <p>{trouble.says}</p>
            {trouble.acts?.map(([name, does]) => (
              <Button key={name} onClick={does}>
                {name}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
/** What's wrong with our own line. */
function brokeOf({ line, why }: LinkNow, again: () => void = () => {}): InTheWay | undefined {
  if (line === 'no')
    return { Icon: MonitorSmartphone, says: 'Somebody else is signed in now, so this isn’t your link.' }
  if (line !== 'lost') return undefined
  if (why && !why.again) return { Icon: WifiOff, says: why.says, acts: [['Try again', again]] }
  return {
    Icon: WifiOff,
    says: navigator.onLine ? 'The line dropped. I’m trying again.' : 'No internet. I’m trying again.',
  }
}

/* ---------- they're here ---------- */

function Live({ its: { link, talk, address }, now, room }: { its: Talking; now: TalkNow; room: LinkNow }) {
  const [isOpen, setIsOpen] = useState(false),
    [asked, setAsked] = useState<string>(),
    inside = insideOf(room.guests),
    name = useMe().data?.person?.name.trim().split(' ')[0],
    { signer, lines } = now
  const about = inside.find(({ id }) => id === asked),
    open = (n: number) => setAsked(inside.find((one) => one.n === n)?.id),
    isTable = inside.some((one) => one.isHere && one.isThere)
  // Whoever signs needs nobody to sign it. So they're big, and the signer comes only for the others.
  const signs = inside.filter((one) => one.is?.signs && one.isThere),
    someSign = signs.length > 0,
    phase = useSigner(signer)?.phase,
    /** Or somebody who signs has typed, or Kakite signs a line of its own to them. */ isNeeded =
      inside.some((one) => !one.is?.signs) || (phase !== undefined && phase !== 'done')
  return (
    <>
      <Faces guests={inside} now={now} isTable={isTable} open={setAsked} />
      <Words
        talk={talk}
        now={now}
        isOver={false}
        canKeep={!now.isForgetting}
        ask={(who) => {
          if ('person' in who) open(who.person.id)
          else {
            const { voice } = who.lines[0]!
            if (typeof voice === 'number') open(voice)
          }
        }}
      >
        {!lines.length && (
          <div className="talk-hello">
            <p dir="auto">{inside.length === 1 ? `${inside[0]!.name} is here.` : 'They’re here.'}</p>
            <p>Sign or type, and they hear it.</p>
          </div>
        )}
      </Words>
      <div className="talk-room" data-few={someSign && !isNeeded ? '' : undefined}>
        {now.missed ? (
          <WhatYouMissed talk={talk} now={now} />
        ) : (
          <Notice
            its={link}
            talk={talk}
            now={now}
            room={room}
            open={(n) => (n === undefined ? setIsOpen(true) : open(n))}
          />
        )}
        {signer && isNeeded && <Stands signer={signer} now={now} />}
      </div>
      <TalkAsks talk={talk} now={now} />
      <footer className="talk-foot">
        <Turn talk={talk} now={now} name={name} />
        <Button look="round" aria-label="More" onClick={() => setIsOpen(true)}>
          <Ellipsis size={22} aria-hidden />
        </Button>
        <Button look="plain" onClick={talk.end}>
          End
        </Button>
      </footer>
      <About talk={talk} room={room} now={now} address={address} isOpen={isOpen} close={() => setIsOpen(false)} />
      {about && <TheirOwn key={about.id} link={link} guest={about} close={() => setAsked(undefined)} />}
      {now.wants && (
        <div className="talk-wants" key={now.wants.times} role="status">
          <p>{now.wants.words}</p>
        </div>
      )}
    </>
  )
}

const personOf = ({ n = 1, name }: GuestNow): Person => ({ id: n, n, name })
const stateOf = ({ isThere, is, hears, why, isHere }: GuestNow) =>
  !isThere
    ? 'Line dropped'
    : !is
      ? 'Coming in'
      : is.signs
        ? 'Signs'
        : why
          ? 'I can’t hear them'
          : is.mic === 'off'
            ? 'Microphone off'
            : hears === 'none'
              ? 'Types'
              : isHere
                ? 'Here with you'
                : undefined
function Faces({
  guests,
  now,
  isTable,
  open,
}: {
  guests: readonly GuestNow[]
  now: TalkNow
  isTable: boolean
  open: (id: string) => void
}) {
  if (!guests.length) return null
  const talks = new Set(now.lines.flatMap((one) => (one.by === 'them' && one.isDraft ? [one.voice] : [])))
  return (
    <ul className="link-faces" aria-label="Who’s here">
      {guests.map((one) => {
        const { id, n, name, is, stream, isThere } = one,
          state = stateOf(one),
          isSeen = Boolean(isThere && is?.camera && stream)
        return (
          <li
            key={id}
            data-on={talks.has(n) ? '' : undefined}
            data-seen={isSeen ? '' : undefined}
            data-signs={isSeen && is?.signs ? '' : undefined}
            data-gone={isThere ? undefined : ''}
            style={colourOf(personOf(one))}
          >
            <button type="button" title={`About ${name}`} onClick={() => open(id)}>
              {/* Whoever sits at the table with you needs to hear them. */}
              {stream && isThere && <Sees stream={stream} isOn={isSeen} hears={isTable && !one.isHere} />}
              {!isSeen && <Dot person={personOf(one)} />}
              <span>
                <b dir="auto">{name}</b>
                {state && <small>{state}</small>}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
function Sees({ stream, isOn, hears }: { stream: MediaStream; isOn: boolean; hears: boolean }) {
  const film = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (film.current) film.current.muted = !hears
  }, [hears])
  useEffect(() => {
    const it = film.current
    if (!it) return
    it.srcObject = stream
    void it.play().catch(() => {})
    return () => {
      it.srcObject = null
    }
  }, [stream])
  return <video ref={film} autoPlay playsInline muted hidden={!isOn} />
}

/* ---------- what gets in the way, one thing at a time ---------- */

function Notice({
  its,
  talk,
  now,
  room,
  open,
}: {
  its: Talking['link']
  talk: Talking['talk']
  now: TalkNow
  room: LinkNow
  /** The settings of the talk, or one of them. */ open: (n?: number) => void
}) {
  const signs = useSigner(now.signer),
    it = noticeOf()
  if (!it) return null
  return <Says it={it} talk={talk} now={now} signs={signs} />

  function noticeOf(): InTheWay | undefined {
    const broke = brokeOf(room, its.again),
      inside = insideOf(room.guests),
      there = inside.filter(({ isThere }) => isThere),
      last = now.lines.at(-1),
      theirs = now.lines.findLast((one): one is Theirs => one.by === 'them'),
      late = now.lines.find((one) => one.by === 'you' && one.is === 'late')
    if (broke) return broke
    if (now.phase === 'asks')
      return { Icon: Clock, says: 'Nobody has talked for 5 minutes.', acts: [['Go on', talk.goOn]] }
    const dropped = inside.find(({ isThere }) => !isThere),
      deaf = there.find(({ why }) => why)
    if (!there.length)
      return {
        Icon: Users,
        says:
          last?.by === 'you' && last.is === 'press'
            ? 'Nobody is here to hear it. I’ll say it when they come back.'
            : 'Nobody else is here now. They can come back with the same link.',
      }
    if (dropped)
      return {
        Icon: WifiOff,
        says: `${dropped.name}’s line dropped. ${dropped.name} can come back with the same link.`,
      }
    if (late)
      return {
        Icon: Clock,
        says: `They’re back. Shall I still say “${shortly(late.words)}”?`,
        acts: [
          ['Say it', () => talk.late(late.id, true)],
          ['No', () => talk.late(late.id, false)],
        ],
      }
    if (deaf) return { Icon: EarOff, says: `I can’t hear ${deaf.name}. ${deaf.why!.says}` }
    if (last?.by === 'you' && last.is === 'read')
      return { Icon: Volume2, says: 'It wasn’t said aloud. It stands on their screen.' }
    return (
      inTheWay(talk, now, signs, () => open(typeof theirs?.voice === 'number' ? theirs.voice : undefined)) ??
      (now.isForgetting ? { Icon: EraserIcon, says: 'Nothing from this talk is kept.' } : undefined)
    )
  }
}

/* ---------- one of them ---------- */

function TheirOwn({ link, guest, close }: { link: Talking['link']; guest: GuestNow; close: () => void }) {
  const { id, name, is, isHere } = guest,
    [picks, setPicks] = useState(false),
    language = is?.language ?? ENGLISH
  if (picks)
    return (
      <Task title={`What does ${name} speak?`} open close={close}>
        <Pick
          has={[language]}
          pick={(one) => {
            link.speaks(id, one)
            close()
          }}
        />
      </Task>
    )
  return (
    <Task title={name} open close={close}>
      <button type="button" className="item bare" disabled={!is} onClick={() => setPicks(true)}>
        <span>
          <b>Speaks {languageName(language)}</b>
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>
      <SwitchSetting
        name="In the same room as you"
        why="Then your device speaks for you, and not their phone."
        on={isHere}
        change={(to) => link.isHere(id, to)}
      />
      {is?.forget && (
        <p className="tip">{name} asked me not to keep what they say. Each sentence goes when the next one comes.</p>
      )}
      <div className="end">
        <Button
          look="plain"
          onClick={() => {
            link.lets(id, 'no')
            close()
          }}
        >
          Take {name} out
        </Button>
      </div>
    </Task>
  )
}

/* ---------- this talk, the way they want it ---------- */

function About({
  talk,
  room,
  now: { isForgetting },
  address,
  isOpen,
  close,
}: {
  talk: Talking['talk']
  room: LinkNow
  now: TalkNow
  address: string
  isOpen: boolean
  close: () => void
}) {
  const client = useQueryClient(),
    { voice } = useWays(),
    { keep } = useShape(),
    [asks, setAsks] = useState(false),
    shut = () => {
      setAsks(false)
      close()
    }
  if (asks)
    return (
      <Task title="Somebody else" open={isOpen} close={shut}>
        <Invite address={address} room={room} />
      </Task>
    )
  return (
    <Task title="This talk" open={isOpen} close={shut}>
      <button type="button" className="item bare" onClick={() => setAsks(true)}>
        <span>
          <b>Bring somebody else in</b>
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>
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
      <SwitchSetting
        name="Write nothing down"
        why="Every sentence goes when the next one comes."
        on={isForgetting}
        change={talk.forget}
      />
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

function Over({
  its,
  now: { lines, isAlone, isForgetting },
  now,
  again,
}: {
  its: Talking
  now: TalkNow
  again: () => void
}) {
  const client = useQueryClient(),
    after = useAfters().find((one) => one.talk === its.talk)
  if (its.isElsewhere) {
    const back = (
      <Button look={after?.is === 'asked' ? 'plain' : 'main'} onClick={() => void openLinkTalk(client)}>
        Bring it here
      </Button>
    )
    // It's on another device, and nobody there knows what was said here.
    if (after)
      return (
        <AfterTalk
          after={after}
          begins="This talk goes on somewhere else. What was said here is only here."
          again={back}
        />
      )
    return (
      <>
        <Words talk={its.talk} now={now} isOver canKeep={false} ask={undefined}>
          {null}
        </Words>
        <div className="talk-over">
          <p>This talk is open somewhere else. Here I stopped listening.</p>
          <div className="gap">{back}</div>
        </div>
      </>
    )
  }
  const begins = its.notEnded
    ? `The link still opens. ${its.notEnded.says}`
    : `${isAlone ? 'I ended it, because nobody was talking.' : 'It’s over.'} The link opens nothing now.`
  // Ending the link comes before the words: as long as it opens, somebody can still come in.
  const next = its.notEnded ? (
    <Button onClick={() => void endsLink(client, its)}>End it</Button>
  ) : (
    <Button look={after?.is === 'asked' || after?.unsafe ? 'plain' : 'main'} onClick={again}>
      New link
    </Button>
  )
  if (after) return <AfterTalk after={after} begins={begins} again={next} />
  return (
    <>
      <ItsOver />
      <div className="talk-over">
        <p>
          {begins}
          {isForgetting && lines.length > 0 && ' Nothing from it is kept.'}
        </p>
        <div className="gap">{next}</div>
      </div>
    </>
  )
}
