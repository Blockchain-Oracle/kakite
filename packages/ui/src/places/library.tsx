import { gapsIn, isOver, saidToGap } from '@kakite/core/cards'
import { didOf, isOpen, type Job } from '@kakite/core/jobs'
import { changeOf, nextOf, type Body, type Change } from '@kakite/core/things'
import { shownOf, whatIs } from '@kakite/core/files'
import { Pencil, Send, StickyNote, Trash2 } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { asFault } from '@kakite/core/faults'
import { ENGLISH, languageName } from '@kakite/core/languages'
import { useWays } from '../data/me.ts'
import { hasShare } from '../data/give-out.ts'
import { cannotSay } from '../data/answering.ts'
import { theLast } from '../data/last.ts'
import { asDraft, isDraft } from '../data/making.ts'
import { useShared } from '../data/links.ts'
import { asChange, isKind, useSave, useThings, type Of } from '../data/things.ts'
import { writeIt } from '../data/writing.ts'
import { CardOpen, titleOf } from '../frame/card.tsx'
import { useNote } from '../frame/note.tsx'
import { AsksGap, saysOpen, WithGaps } from '../frame/gaps.tsx'
import { PageHead } from '../frame/page-head.tsx'
import { howItWent, toWhom, useCanPutIn, useSendOut } from '../frame/send-out.tsx'
import { sendsVoice, Voiced } from '../frame/voiced.tsx'
import { useFinds, useInFront, useSaysHow, useWords } from '../frame/shape-context.ts'
import { Own, SignIt } from '../frame/signer.tsx'
import { useWhere } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { typeHere } from '../parts/focus.ts'
import { JobOpen } from '../frame/job.tsx'
import { MadeLine } from '../parts/made.tsx'
import { CardLine, JobLine, TalkLine, ThingLine, whatIsWrong } from '../parts/thing.tsx'
import { dayOf, timeOf } from '../parts/when.ts'
import { Back, type From } from './back.tsx'
import { MadeOpen } from './made.tsx'
import { KeptTalkOpen } from './kept-talk.tsx'
import { SharedLine, SharedOpen } from './shared.tsx'

export function Library() {
  const { inside: [id, shows] } = useWhere()
  const { cards, jobOf, files, things } = useThings(), talk = things.filter(isKind('talk')).find((one) => one.id === id), file = files.find((one) => one.id === id), card = cards.find((one) => one.id === id), job = jobOf(id)
  const link = useShared().find((one) => one.id === id)
  if (talk) return <KeptTalkOpen key={talk.id} thing={talk} from="library" />
  if (link) return <SharedOpen key={link.id} shared={link} />
  if (file) return <MadeOpen key={file.id} file={file} shows={shows} from="library" />
  if (job) return <JobOpen key={job.id} job={job} from="library" />
  if (card) return <CardOpen key={card.id} card={card} from="library" />
  return id ? <One key={id} id={id} from="library" /> : <All />
}

/** Every word you typed has to be in it, in any order. */
const finds = (typed: string) => {
  const words = typed.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return (...said: (string | undefined)[]) => { const all = said.join(' ').toLocaleLowerCase(); return words.every((word) => all.includes(word)) }
}

/** What it made stands in the list by itself. */
const onlyMade = (job: Job) => { const did = didOf(job); return did.length > 0 && did.every(({ files }) => files?.length) }

function All() {
  const typed = useWords()
  const { things: all, cards, jobs, files, loading, fault } = useThings(), links = useShared()
  useFinds('What are you looking for?')
  // What you wrote, and what went out for you. Each on its own day, the newest first.
  const things = all.filter(isKind('note')), talks = all.filter(isKind('talk')), sent = cards.filter(isOver), asked = jobs.filter((job) => !isOpen(job) && !onlyMade(job)), made = shownOf(files), going = typed.trim() ? [] : jobs.filter((job) => isOpen(job)), isIt = finds(typed)
  const found = [
    ...things.filter(({ words, body: { to } }) => isIt(words, to)).map((thing) => ({ at: thing.madeAt, line: <ThingLine key={thing.id} thing={thing} /> })),
    ...talks.filter(({ words, body: { lines, agreed, app } }) => isIt(words, app, agreed?.short, ...lines.flatMap((one) => [one.words, one.english]))).map((thing) => ({ at: thing.madeAt, line: <TalkLine key={thing.id} thing={thing} /> })),
    ...sent.filter((card) => isIt(card.words, titleOf(card), card.about, card.app)).map((card) => ({ at: card.stoodAt, line: <CardLine key={card.id} card={card} in="library" /> })),
    ...made.filter((file) => isIt(file.name, file.asked, whatIs(file.kind), 'Kakite')).map((file) => ({ at: file.madeAt, line: <MadeLine key={file.id} file={file} all={files} /> })),
    ...asked.filter((job) => isIt(job.asked, job.says, ...(job.talked ?? []).flatMap(({ asked: also, says }) => [also, says]), ...didOf(job).flatMap(({ says, app }) => [says, app]))).map((job) => ({ at: job.stoodAt, line: <JobLine key={job.id} job={job} in="library" /> })),
    ...links.filter(({ words }) => isIt(words, 'Signed link')).map((link) => ({ at: link.madeAt, line: <SharedLine key={link.id} shared={link} /> })),
  ].toSorted((a, b) => b.at.localeCompare(a.at))
  const days = Map.groupBy(found, ({ at }) => dayOf(at)), isEmpty = !things.length && !talks.length && !sent.length && !asked.length && !made.length && !links.length && !jobs.some(isOpen)
  return (
    <>
      <PageHead place="library" name="Library" />
      {loading && !fault && <Loading />}
      {fault && isEmpty && <Empty title={<Own>{fault.says}</Own>} />}
      {!loading && isEmpty && <Empty title="What you sign shows up here." />}
      {!isEmpty && !found.length && !going.length && <Empty title="I didn’t find that." />}
      {going.length > 0 && <section><h2 className="part first">Going on</h2><div className="list">{going.map((job) => <JobLine key={job.id} job={job} in="library" />)}</div></section>}
      {[...days].map(([day, theirs], i) => (
        <section key={day}>
          <h2 className={i || going.length ? 'part' : 'part first'}>{day}</h2>
          <div className="list">{theirs.map(({ line }) => line)}</div>
        </section>
      ))}
    </>
  )
}

/** A sentence stands big. A whole letter has to fit. */
const BIG_UNTIL = 90
const isLong = (words: string) => words.length > BIG_UNTIL || words.includes('\n')

/** One of them, from the Library, or a letter that waits on Home. */
export function One({ id, from }: { id: string; from: From }) {
  const { things, loading } = useThings(), thing = things.filter(isKind('note')).find((one) => one.id === id)
  return thing ? <Opened thing={thing} from={from} /> : <><Back to={from} />{loading ? <Loading /> : <Empty title="This one isn’t here any more." />}</>
}

function Opened({ thing, from }: { thing: Of<'note'>; from: From }) {
  const { go } = useWhere()
  const note = useNote()
  const save = useSave()
  const client = useQueryClient()
  const { tidy } = useWays()
  const [tidying, setTidying] = useState(false)
  const [changing, setChanging] = useState<{ words: string; saw: string[] }>()
  const { id, kind, words, body, madeAt, saw } = thing, { went } = body, draft = isDraft(thing)
  /** Kept here either way. A note only when it isn't on the server yet. */
  const send = (change: Change) => save(change).catch((error) => note({ words: asFault(error).says }))
  const remove = () => {
    const gone = changeOf({ id, saw, kind, words: '', body, madeAt, gone: true })
    void send(gone)
    go(`/${from}`)
    note({ words: 'Deleted', undo: () => void send(nextOf(gone, { words, body, gone: false })) })
  }
  const { signed, language, english } = body, out = useSendOut(asChange(thing), (next) => void send(next)), canPutIn = useCanPutIn(), isStill = changing === undefined
  // "Shorter" is about this one now, also when it's from last week.
  useEffect(() => { if (draft) theLast.is(id) }, [draft, id])
  /** What nobody told Kakite is open in it. In another language it's asked in English, and written there anew. */
  const gaps = draft && isStill ? gapsIn({ words: english ?? words }) : [], [gap] = gaps, [isVoice, setIsVoice] = useState(false), showsVoice = isVoice && draft && isStill && !gap, [isFilling, setIsFilling] = useState(false)
  const fill = async (to: string, says: string) => {
    if (!language) return swap(to, body, says)
    setIsFilling(true)
    try { const written = await writeIt(client, to, { tidy: 'little', language }); swap(written.words, { ...body, english: written.english ?? to }, says) } catch (error) { note({ words: asFault(error).says }) }
    setIsFilling(false)
  }
  useSaysHow(draft && isStill && !gap)
  useInFront(draft && isStill ? { said(what) { if (what === 'hold') return undefined; if (what === 'send' && gap) return saysOpen(gap); if (what === 'send' && !sendsVoice(id)) void out.send(); if (what === 'drop') remove(); return what === 'back' ? 'Nothing went out. It waits on Home.' : '' }, ...(gap && { heard: (said: string) => { const to = saidToGap(english ?? words, gap, said); if (!to?.words) return to?.says; void fill(to.words, to.says); return '' } }) } : undefined)
  /** Other words, and what they came from. One press brings the last ones back. */
  const swap = (to: string, its: Body<'note'>, says: string) => {
    const now = changeOf({ id, saw, kind, words: to, body: its, madeAt, gone: false })
    void send(now)
    note({ words: says, undo: () => void send(nextOf(now, { words, body })) })
  }
  const tidyIt = async () => {
    setTidying(true)
    try {
      const written = await writeIt(client, words, { tidy: tidy === 'nothing' ? 'little' : tidy, language: ENGLISH })
      if (written.words === words) note({ words: 'There’s nothing to tidy' })
      else swap(written.words, { signed: words }, 'Tidied')
    } catch (error) {
      note({ words: asFault(error).says })
    }
    setTidying(false)
  }
  const keep = () => {
    const now = changing?.words.trim()
    // What was there when they began. If it changed on another device meanwhile, both are kept. The English belonged to the old words, so it isn't what these say.
    if (now && now !== words) { const { went: _, english: __, ...rest } = body; void send(changeOf({ id, saw: changing?.saw ?? saw, kind, words: now, body: rest, madeAt, gone: false })) }
    setChanging(undefined)
  }

  return (
    <>
      <Back to={from} />
      <article className={draft ? 'one letter' : 'one'} data-lit={draft && isStill ? '' : undefined}>
        <div className="who">
          <span className="mark">{body.to === undefined ? <StickyNote size={21} aria-hidden /> : <Send size={20} aria-hidden />}</span>
          <span><b>{toWhom(body) ?? 'A note to yourself'}</b><small>{whatIsWrong(thing) ?? (went ? howItWent(went) : draft ? `Not sent yet. Written ${dayOf(madeAt).toLowerCase()} at ${timeOf(madeAt)}` : `${dayOf(madeAt)} at ${timeOf(madeAt)}`)}</small></span>
        </div>
        {changing === undefined
          ? <h1 className="words" data-long={isLong(words) ? '' : undefined} lang={language} dir="auto"><WithGaps words={words} gaps={draft ? gapsIn({ words }) : []} /></h1>
          : <textarea className="words" data-long={isLong(words) ? '' : undefined} aria-label="Change it" value={changing.words} ref={typeHere} onChange={(typed) => setChanging({ ...changing, words: typed.target.value })} onKeyDown={(press) => { if (press.key === 'Escape') setChanging(undefined); if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) keep() }} />}
        {gap && <AsksGap words={english ?? words} gaps={gaps} busy={isFilling} put={(to, says) => void fill(to, says)} />}
        {showsVoice && !out.asks && <div className="says-so voiced"><Voiced note={asChange(thing)} out={out} words={() => { setIsVoice(false); if (cannotSay(thing)) void out.send() }} /></div>}
        {!showsVoice && out.is === 'press' && <p className="soft asks-you">Press Send, and pick the app. That needs your finger.</p>}
        {out.is === 'not in' && <p className="soft asks-you">It didn’t go in. It’s still here.</p>}
        {went?.how === 'given' && isStill && <p className="soft asks-you">Press Send in that app, if you haven’t yet.</p>}
        {out.asks && isStill ? <><p className="soft asks-you">{out.asks.says}</p><div className="gap"><Button onClick={out.asks.yes}>Yes</Button><Button look="plain" onClick={out.notYet}>Not yet</Button></div></> : !showsVoice && <div className="gap">
          {changing === undefined
            ? <>{canPutIn && draft && !gap && <Button onClick={() => void out.putIn()}>Put it in the box</Button>}{draft && !gap && <Button look={canPutIn ? 'plain' : 'main'} onClick={() => void out.send()}><Send size={19} aria-hidden />{hasShare() ? 'Send' : 'Email it'}</Button>}<SignIt words={english ?? words} isOnPage />{draft && !gap && <Button look="plain" onClick={() => setIsVoice(true)}>As a voice message</Button>}<Button look={draft ? 'plain' : 'main'} onClick={() => setChanging({ words, saw })}><Pencil size={19} aria-hidden />Change it</Button>{went && body.to !== undefined && <Button look="plain" onClick={() => void send(asDraft(asChange(thing)))}>It still waits</Button>}{!draft && !went && hasShare() && <Button look="plain" onClick={() => void out.send()}>Send</Button>}{!gap && <Copy className="btn plain" words={words} {...(draft && { did: () => out.went('copied') })} />}{!signed && !language && !body.offered && <Button look="plain" busy={tidying} onClick={() => void tidyIt()}>Tidy it</Button>}<Button look="round" aria-label="Delete" onClick={remove}><Trash2 size={20} aria-hidden /></Button></>
            : <><Button onClick={keep}>Keep this</Button><Button look="plain" onClick={() => setChanging(undefined)}>Cancel</Button></>}
        </div>}
        {english !== undefined && changing === undefined && (
          <div className="first-said">
            <h2 className="part">In English, before I wrote it in {languageName(language ?? ENGLISH)}</h2>
            <p>{english}</p>
          </div>
        )}
        {signed && signed !== english && changing === undefined && (
          <div className="first-said">
            <h2 className="part">Your own words</h2>
            <p>{signed}</p>
            <Button look="plain" onClick={() => swap(signed, {}, 'Back to your own words')}>Go back to this</Button>
          </div>
        )}
      </article>
    </>
  )
}
