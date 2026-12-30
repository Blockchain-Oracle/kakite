// Talk. Somebody is in front of you, and nobody presses anything: they talk, and you see it signed. You sign, and they hear it.
// The screen is yours. What's for them is one line, whose turn it is, and your words.
import { makerHere } from '@kakite/core/hearing/ear'
import { baseOf, ENGLISH, languageName } from '@kakite/core/languages'
import type { OpenSigner } from '@kakite/core/signing/signer'
import { SAY } from '@kakite/core/talk/steer'
import { nameOf, saidBy } from '@kakite/core/talk/people'
import type { Lost, Talk as Talking, TalkNow, Theirs, Yours } from '@kakite/core/talk/talk'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Clock, Ear, EarOff, Ellipsis, EraserIcon, Hand, Languages, ShieldAlert, Users, Volume2 } from 'lucide-react'
import { Fragment, memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { VOICES } from '../data/answering.ts'
import { setWays, useMe, useWays } from '../data/me.ts'
import { leaveTalk, setTalks, speaks, startTalk, useTalk, useTalks } from '../data/talk.ts'
import { namesNow } from '../data/things.ts'
import { device } from '../data/this-device.ts'
import { inTheWay, Loud, useSigner, type InTheWay } from '../frame/in-the-way.tsx'
import { PageHead } from '../frame/page-head.tsx'
import { useShape } from '../frame/shape-context.ts'
import { colourOf, Everybody, isGoingOn, SaidBy, WhatYouMissed, WhoIs, type AsksWho } from '../frame/talk-people.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Choice, Setting, SwitchSetting } from '../parts/settings.tsx'
import { Task } from '../parts/task.tsx'
import { Pick } from './languages.tsx'

export function Talk() {
  const { knows } = useTalks()
  return knows ? <Now /> : <Before />
}

/* ---------- the first time ---------- */

function Before() {
  const client = useQueryClient(), { voice } = useWays(), { keep } = useShape()
  const start = () => { if (!voice) void setWays(client, { voice: VOICES[0][0] }).catch(() => {}); setTalks({ knows: true }) }
  return (
    <>
      <PageHead place="talk" name="Talk" />
      <div className="before-talk">
        <h2>They talk, and you see it signed. You sign, and they hear a voice.</h2>
        <ul className="lines">
          <li><Ear size={22} aria-hidden /><span>{device().app === 'web' ? `${makerHere()} made this browser, and hears them to write down their words. ` : ''}I keep no sound.</span></li>
          <li><Users size={22} aria-hidden /><span>With more than one of them, I tell their voices apart on this device. I forget them when the talk ends.</span></li>
          <li><ShieldAlert size={22} aria-hidden /><span>I mustn’t speak for you to the police, in a medical emergency, or to find out what an illness is. <button type="button" className="link" onClick={() => void keep('Emergency', { typed: true })}>Emergency</button></span></li>
        </ul>
        <Setting name="Your voice"><Choice name="Your voice" of={VOICES} now={voice ?? VOICES[0][0]} change={(to) => void setWays(client, { voice: to }).catch(() => {})} /></Setting>
        <p className="gap foot"><Button onClick={start}>I understand</Button></p>
      </div>
    </>
  )
}

/* ---------- the talk ---------- */

function Now() {
  const client = useQueryClient(), { talk } = useTalk()
  useEffect(() => { startTalk(client); return leaveTalk }, [client])
  return talk ? <Live talk={talk} again={() => startTalk(client)} /> : null
}

const useNow = (talk: Talking) => useSyncExternalStore(talk.listen, () => talk.now, () => talk.now)

function Live({ talk, again }: { talk: Talking; again: () => void }) {
  const client = useQueryClient(), [asked, setAsked] = useState<AsksWho>()
  const now = useNow(talk), { phase, lines, isForgetting, signer } = now, isOver = phase === 'over'
  const { talks } = useShape(), name = useMe().data?.person?.name.trim().split(' ')[0]
  useEffect(() => { if (isOver) return; talks(talk); return () => talks(undefined) }, [talks, talk, isOver])
  const [isFlat, setIsFlat] = useState(false), [theyType, setTheyType] = useState(false), [isOpen, setIsOpen] = useState(false)
  // Where nobody can be heard, they can still type.
  const canType = !isOver && (theyType || (now.deaf ? !now.deaf.again || now.deaf.code === 'no-internet' : false))
  return (
    <section className="talk" data-over={isOver ? '' : undefined}>
      <PageHead place="talk" name="Talk" />
      {isFlat && !isOver && <Facing now={now} name={name} />}
      <Everybody now={now} ask={isOver ? undefined : setAsked} />
      <Words talk={talk} now={now} isOver={isOver} canKeep={!isForgetting} ask={isOver ? undefined : setAsked}>{!lines.length && <Hello isDeaf={Boolean(now.deaf)} canType={canType} />}</Words>
      {isOver ? <Over now={now} name={name} again={again} /> : (
        <>
          <div className="talk-room">
            {now.missed ? <WhatYouMissed talk={talk} now={now} /> : <Notice talk={talk} now={now} open={() => setIsOpen(true)} />}
            {signer && <Stands signer={signer} now={now} />}
            {canType && <TheyType talk={talk} />}
          </div>
          {now.people.length > 1 && <div className="talk-asks gap"><Button look="plain" onClick={talk.myTurn}><Hand size={20} aria-hidden />Get my turn</Button><Button look="plain" onClick={talk.missed}>What did I miss?</Button></div>}
          <footer className="talk-foot">
            <Turn talk={talk} now={now} name={name} />
            <Button look="round" aria-label="More" onClick={() => setIsOpen(true)}><Ellipsis size={22} aria-hidden /></Button>
            <Button look="plain" onClick={talk.end}>End</Button>
          </footer>
          <About talk={talk} now={now} isOpen={isOpen} close={() => setIsOpen(false)} flat={[isFlat, setIsFlat]} types={[theyType, setTheyType]} />
          <WhoIs talk={talk} people={now.people} asked={asked} close={() => setAsked(undefined)} names={namesNow(client)} />
          {now.wants && <div className="talk-wants" key={now.wants.times} data-flat={isFlat ? '' : undefined} role="status"><p>{now.wants.words}</p></div>}
        </>
      )}
    </section>
  )
}

const Hello = ({ isDeaf, canType }: { isDeaf: boolean; canType: boolean }) => <div className="talk-hello"><p>{isDeaf ? 'I’m Deaf.' : 'I’m Deaf. Just talk.'}</p><p>{!isDeaf ? 'I’ll see it signed. Your words are written down here.' : canType ? 'Type here, and I’ll see it signed.' : 'One moment.'}</p></div>

/* ---------- whose turn it is ---------- */

const TURNS: Record<TalkNow['turn'], string> = { listening: 'Listening', talking: 'They’re talking', signing: 'Still being signed', you: 'Signing', reading: 'Reading the signs', saying: 'Saying it' }
const turnSays = (now: TalkNow, name = '') => { const { phase, turn, deaf, sound, people } = now, last = now.lines.findLast((one): one is Theirs => one.by === 'them'), who = turn === 'talking' && last?.isDraft && people.length > 1 ? saidBy(now, last)?.person : undefined; return sound && turn !== 'you' && turn !== 'saying' ? `${people.length > 1 ? 'Somebody’s' : 'They’re'} ${sound}` : who ? `${nameOf(who)} is talking` : turnOf({ phase, turn, deaf }, name) }
const turnOf = ({ phase, turn, deaf }: Pick<TalkNow, 'phase' | 'turn' | 'deaf'>, name: string) => (phase === 'opening' ? 'One moment' : turn === 'listening' && deaf ? 'Not listening' : turn === 'you' && name ? `${name} is signing` : TURNS[turn])
const Turn = ({ talk, now, name }: { talk: Talking; now: TalkNow; name: string | undefined }) => <p className="talk-turn" data-turn={now.turn}><Loud talk={talk} isOn={!now.deaf} /><span role="status">{turnSays(now, name)}</span></p>

/** The other half of a phone that lies between two people. */
function Facing({ now, name }: { now: TalkNow; name: string | undefined }) {
  const last = now.lines.findLast((one) => one.by === 'you')
  return <div className="talk-facing" aria-hidden>{last ? <p dir="auto">{(last as Yours).theirs ?? last.words}</p> : <p>I’m Deaf. Just talk.</p>}<small>{turnSays(now, name)}</small></div>
}

/* ---------- the words ---------- */

const NEAR_THE_END = 60
type AskWho = ((who: AsksWho) => void) | undefined
function Words({ talk, now: { lines, language, people, who }, isOver, canKeep, ask, children }: { talk: Talking; now: TalkNow; isOver: boolean; canKeep: boolean; ask: AskWho; children: ReactNode }) {
  const { how } = useTalks(), box = useRef<HTMLDivElement>(null), isAtEnd = useRef(true)
  // Whoever has gone back to read something isn't pulled away from it.
  useLayoutEffect(() => { if (box.current && isAtEnd.current) box.current.scrollTop = box.current.scrollHeight })
  return (
    <div className="talk-words" ref={box} role="log" aria-label="What was said" onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => { isAtEnd.current = scrollHeight - scrollTop - clientHeight < NEAR_THE_END }}>
      {children}
      <ol>{lines.map((line, i) => (line.by === 'them' ? <Their key={line.id} line={line} talk={talk} isLast={!isOver && i === lines.length - 1} canPress={!isOver && canKeep} language={language} people={people} who={who} ask={ask} showsHow={how} goesOn={people.length > 1 && isGoingOn(line, lines[i - 1])} /> : <Your key={line.id} line={line} talk={talk} isLast={!isOver && i === lines.length - 1} canPress={!isOver && canKeep} />))}</ol>
    </div>
  )
}

const LOST: Record<Lost, string> = { not: 'There’s a “not” in it, and maybe not in this. Ask them.', number: 'A number may be wrong in this.' }
/** The words that weren't clear, with a line under them. */
function Unsure({ words, unsure }: Pick<Theirs, 'words' | 'unsure'>) {
  if (!unsure.length) return words
  // "15," is still 15.
  return words.split(/(\s+)/).map((piece, i) => { const its = piece.replace(/[.,!?;:]+$/, ''); return unsure.some(({ word }) => word.toLowerCase() === its.toLowerCase()) ? <Fragment key={i}><u>{its}</u>{piece.slice(its.length)}</Fragment> : piece })
}
type Shows<T> = { line: T; talk: Talking; isLast: boolean; canPress: boolean }
const Their = memo(function Their({ line, talk, isLast, canPress, language, people, who, ask, showsHow, goesOn }: Shows<Theirs> & Pick<TalkNow, 'language' | 'people' | 'who'> & { ask: AskWho; showsHow: boolean; goesOn: boolean }) {
  const { id, words, isDraft, unsure, english, why, lost } = line
  return (
    <li className="theirs" data-last={isLast ? '' : undefined} data-draft={isDraft ? '' : undefined} data-on={goesOn ? '' : undefined}>
      {!goesOn && <SaidBy talk={talk} now={{ people, who }} line={line} ask={talk.canFix(id) ? ask : undefined} showsHow={showsHow} />}
      <p dir="auto" lang={language}><span className="sr">They: </span><Unsure words={words} unsure={unsure} /></p>
      {english && <p className="english">{english}</p>}
      {(why ?? lost) && <small>{why ? `${why.says} So this one isn’t signed.` : LOST[lost!]}</small>}
      {canPress && !isDraft && !why && <button type="button" aria-label="Sign it to me again" title="Sign it to me again" onClick={() => talk.signAgain(id)}><Hand size={20} aria-hidden /></button>}
    </li>
  )
})
const Your = memo(function Your({ line: { id, words, theirs, is, upTo, lost, why }, talk, isLast, canPress }: Shows<Yours>) {
  const all = theirs ?? words, isSaying = is === 'saying', to = isSaying ? upTo + (/^[^\s]*/.exec(all.slice(upTo))?.[0].length ?? 0) : 0
  return (
    <li className="yours" data-last={isLast ? '' : undefined} data-is={is}>
      <p dir="auto"><span className="sr">You: </span>{isSaying ? <><mark>{all.slice(0, to)}</mark>{all.slice(to)}</> : all}</p>
      {theirs && <small>{words}</small>}
      {(why ?? lost) && <small>{why ? why.says : LOST[lost!]}</small>}
      {canPress && is === 'said' && <button type="button" aria-label="Say it again" title="Say it again" onClick={() => talk.sayAgain(id)}><Volume2 size={20} aria-hidden /></button>}
    </li>
  )
})

/* ---------- somebody signs it ---------- */

function Stands({ signer, now }: { signer: OpenSigner; now: TalkNow }) {
  const { lines, people } = now
  const { phase, at, isThere } = useSyncExternalStore(signer.listen, () => signer.now, () => signer.now), room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { room.current?.replaceChildren(signer.canvas) }, [signer])
  const isHere = isThere && phase !== 'done' && phase !== 'words', newest = (lines.findLast((one) => one.by === 'them' && one.signed) as Theirs | undefined)?.signed
  // What's written last isn't what's signed right now, so they say which one it is.
  const isBehind = isHere && newest && at < newest.from, line = isHere && people.length > 1 ? lines.findLast((one): one is Theirs => one.by === 'them' && Boolean(one.signed && one.signed.from <= at && at < one.signed.to)) : undefined, by = line && saidBy(now, line)
  return (
    <div className="talk-signer" data-there={isHere ? '' : undefined} data-none={phase === 'words' ? '' : undefined}>
      <div ref={room} aria-hidden />
      {(isBehind || by) && <p>{by && <b style={colourOf(by.person)}>{by.name}</b>}{isBehind && signer.parts[at]?.says}</p>}
      {phase === 'coming' && !isThere && <p>The signer is coming</p>}
    </div>
  )
}

/* ---------- what gets in the way, one thing at a time ---------- */

function Notice({ talk, now, open }: { talk: Talking; now: TalkNow; open: () => void }) {
  const { getting: fetches } = useTalk(), signs = useSigner(now.signer), [seesSwitch, setSeesSwitch] = useState(false)
  const it = noticeOf()
  if (!it) return null
  const { Icon, says, acts = [] } = it
  return <div className="talk-notice" role="status"><Icon size={22} aria-hidden /><p>{says}</p>{acts.length > 0 && <div className="gap">{acts.map(([name, does], i) => <Button key={name} look={i ? 'plain' : 'main'} onClick={does}>{name}</Button>)}</div>}</div>

  function noticeOf(): InTheWay | undefined {
    const { deaf, phase, lines, language, isForgetting } = now, last = lines.at(-1), its = languageName(language), getting = fetches ?? (now.getting === undefined ? undefined : { language, part: now.getting })
    if (phase === 'asks') return { Icon: Clock, says: 'Nobody has talked for 5 minutes.', acts: [['Keep listening', talk.goOn]] }
    if (last?.by === 'you' && last.is === 'press') return { Icon: Volume2, says: 'Press once, and I can speak here.', acts: [['Say it', talk.wake]] }
    if (deaf?.code === 'mic-off') return { Icon: EarOff, says: seesSwitch ? 'Press the sign beside the address, at the top, and switch the microphone on.' : deaf.says, acts: seesSwitch ? [['Try again', talk.open]] : [['Show me the switch', () => setSeesSwitch(true)], ['Try again', talk.open]] }
    if (deaf?.code === 'cant-hear-that') return { Icon: Languages, says: `I can’t hear ${its} here.`, acts: [['Another language', open]] }
    if (deaf?.code === 'no-internet') return { Icon: EarOff, says: 'No internet, so I can’t hear them. They can type here, and they still hear you.' }
    if (deaf) return { Icon: EarOff, says: deaf.says, ...(deaf.again && deaf.code !== 'hears-nothing' && { acts: [['Try again', talk.open]] }) }
    if (getting) return { Icon: Languages, says: `Getting ${languageName(getting.language)} ready on this device. ${Math.round(getting.part * 100)}%` }
    if (last?.by === 'you' && last.isUnheard) return { Icon: Volume2, says: 'I couldn’t hear myself. Is the sound off?', acts: [['Say it again', () => talk.sayAgain(last.id)]] }
    if (last?.by === 'you' && last.is === 'read') return { Icon: Volume2, says: last.why ? 'They can’t hear this one. Show it to them.' : `I have no voice for ${its}. Show it to them.` }
    const other = inTheWay(talk, now, signs, open)
    if (other) return other
    return isForgetting ? { Icon: EraserIcon, says: 'Nothing from this talk is kept.' } : undefined
  }
}

function TheyType({ talk }: { talk: Talking }) {
  const [words, setWords] = useState('')
  return (
    <form className="talk-type field" onSubmit={(sent) => { sent.preventDefault(); talk.typed(words); setWords('') }}>
      <input aria-label="They type here" placeholder="Type here, and I’ll see it signed" value={words} autoComplete="off" enterKeyHint="send" onChange={(typed) => setWords(typed.target.value)} />
      <Button type="submit" disabled={!words.trim()}>Sign it</Button>
    </form>
  )
}

/* ---------- this talk, the way they want it ---------- */

type Has = [boolean, (is: boolean) => void]
function About({ talk, now: { language, isForgetting, isNaming }, isOpen, close, flat, types }: { talk: Talking; now: TalkNow; isOpen: boolean; close: () => void; flat: Has; types: Has }) {
  const client = useQueryClient(), { voice } = useWays(), { hello, how } = useTalks(), { keep } = useShape(), [picks, setPicks] = useState(false), isEnglish = baseOf(language) === ENGLISH
  const shut = () => { setPicks(false); close() }
  if (picks) return <Task title="What do they speak?" open={isOpen} close={shut}><Pick has={[language]} pick={(one) => { speaks(one); shut() }} /></Task>
  return (
    <Task title="This talk" open={isOpen} close={shut}>
      <button type="button" className="item bare" onClick={() => setPicks(true)}><span><b>They speak {languageName(language)}</b></span><ChevronRight size={20} aria-hidden /></button>
      {isEnglish && <Setting name="Your voice"><Choice name="Your voice" of={VOICES} now={voice ?? VOICES[0][0]} change={(to) => { talk.otherVoice(); void setWays(client, { voice: to }).catch(() => {}) }} /></Setting>}
      <SwitchSetting name="Say hello first" why={`“${SAY.hello}”`} on={hello} change={(to) => setTalks({ hello: to })} />
      <SwitchSetting name="Say how they said it" why="Laughing, shouting, maybe joking. The “maybe” is a guess." on={how} change={(to) => setTalks({ how: to })} />
      <SwitchSetting name="Lay it between us" why="Your words turn round to them." on={flat[0]} change={flat[1]} />
      <SwitchSetting name="They type" why="When it’s too loud, or they’d rather not talk." on={types[0]} change={types[1]} />
      <SwitchSetting name="Write nothing down" why="Every sentence goes when the next one comes." on={isForgetting} change={talk.forget} />
      {!isNaming && <p className="tip">This device is too slow to tell voices apart, so I can’t say who’s talking.</p>}
      <div className="end"><Button look="plain" onClick={() => { shut(); void keep('Emergency', { typed: true }) }}>Emergency</Button></div>
    </Task>
  )
}

/* ---------- it's over ---------- */

function Over({ now, name = 'Me', again }: { now: TalkNow; name: string | undefined; again: () => void }) {
  const { lines, isAlone } = now, all = lines.map((one) => (one.by === 'you' ? `${name}: ${one.theirs ? `${one.theirs} (${one.words})` : one.words}` : `${saidBy(now, one)?.name ?? 'They'}: ${one.words}${one.english ? ` (${one.english})` : ''}`)).join('\n')
  return (
    <div className="talk-over">
      <p>{isAlone ? 'I stopped listening, because nobody was talking.' : 'I stopped listening.'}{lines.length > 0 && ' These words are gone when you leave this page.'}</p>
      <div className="gap"><Button onClick={again}>New talk</Button>{lines.length > 0 && <Copy className="btn plain" words={all} />}</div>
    </div>
  )
}
