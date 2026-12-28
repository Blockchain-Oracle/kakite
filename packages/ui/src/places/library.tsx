import { changeOf, nextOf, type Body, type Change } from '@kakite/core/things'
import { ChevronLeft, Pencil, StickyNote, Trash2 } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { asFault } from '@kakite/core/faults'
import { useWays } from '../data/me.ts'
import { useSave, useThings, type Mine } from '../data/things.ts'
import { writeIt } from '../data/writing.ts'
import { useNote } from '../frame/note.tsx'
import { useAsk, useWords } from '../frame/shape.tsx'
import { Go, useWhere } from '../frame/where.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { typeHere } from '../parts/focus.ts'
import { ThingLine, whatHappened } from '../parts/thing.tsx'
import { dayOf, timeOf } from '../parts/when.ts'

export function Library() {
  const { inside: [id] } = useWhere()
  return id ? <One key={id} id={id} /> : <All />
}

/** Every word you typed has to be in it, in any order. */
const finds = (typed: string) => {
  const words = typed.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return ({ words: said }: Mine) => words.every((word) => said.toLocaleLowerCase().includes(word))
}

function All() {
  const typed = useWords()
  const { things, loading, fault } = useThings()
  useAsk({ says: 'What are you looking for?' })
  const found = things.filter(finds(typed))
  const days = Map.groupBy(found, (thing) => dayOf(thing.madeAt))
  return (
    <>
      <header className="head"><h1>Library</h1></header>
      {loading && !fault && <Loading />}
      {fault && !things.length && <Empty title={fault.says} />}
      {!loading && !things.length && <Empty title="What you make shows up here."><Go className="link" to={['home']}>Type something on Home</Go></Empty>}
      {things.length > 0 && !found.length && <Empty title="I didn’t find that.">I looked in everything you kept.</Empty>}
      {[...days].map(([day, theirs], i) => (
        <section key={day}>
          <h2 className={i ? 'part' : 'part first'}>{day}</h2>
          <div className="list">{theirs.map((thing) => <ThingLine key={thing.id} thing={thing} />)}</div>
        </section>
      ))}
    </>
  )
}

const Back = () => <header className="head"><Go className="back" to={['library']}><ChevronLeft size={20} aria-hidden />Library</Go></header>

function One({ id }: { id: string }) {
  const { things, loading } = useThings()
  const { go } = useWhere()
  const note = useNote()
  const save = useSave()
  const client = useQueryClient()
  const { tidy } = useWays()
  const [tidying, setTidying] = useState(false)
  const [changing, setChanging] = useState<{ words: string; saw: string[] }>()
  useAsk({ says: 'Sign or type anything' })
  const thing = things.find((one) => one.id === id)
  if (!thing) return <><Back />{loading ? <Loading /> : <Empty title="This one isn’t here any more.">It was deleted, or it’s in another account.</Empty>}</>

  const { kind, words, body, madeAt, saw } = thing
  /** Kept here either way. A note only when it isn't on the server yet. */
  const send = (change: Change) => save(change).catch((error) => note({ words: asFault(error).says }))
  const remove = () => {
    const gone = changeOf({ id, saw, kind, words: '', body, madeAt, gone: true })
    void send(gone)
    go('/library')
    note({ words: 'Deleted', undo: () => void send(nextOf(gone, { words, body, gone: false })) })
  }
  const { signed } = body as Body<'note'>
  /** Other words, and what they came from. One press brings the last ones back. */
  const swap = (to: string, from: Body<'note'>, says: string) => {
    const now = changeOf({ id, saw, kind, words: to, body: from, madeAt, gone: false })
    void send(now)
    note({ words: says, undo: () => void send(nextOf(now, { words, body })) })
  }
  const tidyIt = async () => {
    setTidying(true)
    try {
      const written = await writeIt(client, words, tidy === 'nothing' ? 'little' : tidy)
      if (written.words === words) note({ words: 'There’s nothing to tidy' })
      else swap(written.words, { signed: words }, 'Tidied')
    } catch (error) {
      note({ words: asFault(error).says })
    }
    setTidying(false)
  }
  const keep = () => {
    const now = changing?.words.trim()
    // What was there when they began. If it changed on another device meanwhile, both are kept.
    if (now && now !== words) void send(changeOf({ id, saw: changing?.saw ?? saw, kind, words: now, body, madeAt, gone: false }))
    setChanging(undefined)
  }

  return (
    <>
      <Back />
      <article className="one">
        <div className="who">
          <span className="mark"><StickyNote size={21} aria-hidden /></span>
          <span><b>{whatHappened(thing)}</b><small>{dayOf(madeAt)} at {timeOf(madeAt)}</small></span>
        </div>
        {changing === undefined
          ? <h1 className="words">{words}</h1>
          : <textarea className="words" aria-label="Change it" value={changing.words} ref={typeHere} onChange={(typed) => setChanging({ ...changing, words: typed.target.value })} onKeyDown={(press) => { if (press.key === 'Escape') setChanging(undefined); if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) keep() }} />}
        <div className="gap">
          {changing === undefined
            ? <><Button onClick={() => setChanging({ words, saw })}><Pencil size={19} aria-hidden />Change it</Button><Copy className="btn plain" words={words} />{!signed && <Button look="plain" busy={tidying} onClick={() => void tidyIt()}>Tidy it</Button>}<Button look="round" aria-label="Delete" onClick={remove}><Trash2 size={20} aria-hidden /></Button></>
            : <><Button onClick={keep}>Keep this</Button><Button look="plain" onClick={() => setChanging(undefined)}>Leave it as it was</Button></>}
        </div>
        {signed && changing === undefined && (
          <div className="first-said">
            <h2>What you first said</h2>
            <p>{signed}</p>
            <Button look="plain" onClick={() => swap(signed, {}, 'Back to what you first said')}>Go back to this</Button>
          </div>
        )}
      </article>
    </>
  )
}
