// Something Kakite made, on a page of its own. What they say here is about this one: "make it blue", "the second one".
import { addressOf, choicesOf, fileNameOf, saidWhich, type MadeFile } from '@kakite/core/kept/file'
import { asFault } from '@kakite/core/faults'
import { ArrowRight, Bookmark, Download, FileText, Hand, Printer, RotateCcw, Send, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { useItsNow, useSayIfItsTheirs, useToFiles } from '../use/files.ts'
import { giveFile, goesAs, openFile, opensHere, printFile, prints } from '../engine/files.ts'
import { begin } from '../engine/jobs.ts'
import { useThings } from '../use/things.ts'
import { useNote } from '../use/note.ts'
import { useHint, useInFront } from '../frame/shape-context.ts'
import { Go, useWhere } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { fromWhere, Look } from '../parts/made.tsx'
import { comesOn } from '@kakite/core/when'
import { Back } from './back.tsx'
import { useEngine } from '../use/provider.tsx'

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'],
  inWords = (many: number) => COUNT[many] ?? String(many)

/** Several of the same thing stand beside each other until they've picked. After that they can still look at the others. */
export function MadeOpen({
  file,
  shows,
  from,
}: {
  file: MadeFile
  shows?: string | undefined
  from: 'home' | 'library'
}) {
  const { files } = useThings(),
    choices = choicesOf(file, files)
  return choices.length > 1 && (shows === 'all' || !choices.some(({ picked }) => picked)) ? (
    <Which file={file} choices={choices} from={from} />
  ) : (
    <Alone file={file} others={choices.length - 1} from={from} />
  )
}

/** One thing at a time, and what went wrong is said at the bottom. */
function useActs() {
  const tell = useNote(),
    [busy, setBusy] = useState<string>()
  const act = async (name: string, does: () => Promise<unknown>) => {
    if (busy) return
    setBusy(name)
    try {
      await does()
    } catch (error) {
      tell({ words: asFault(error).says })
    } finally {
      setBusy(undefined)
    }
  }
  return { tell, busy, act }
}

function Alone({ file, others, from }: { file: MadeFile; others: number; from: 'home' | 'library' }) {
  const { id, name, asked, open, before, outOf, until } = file,
    { tell, busy, act } = useActs(),
    toFiles = useToFiles(),
    { go } = useWhere(),
    { files } = useThings()
  const had = files.find((one) => one.id === before),
    canSend = goesAs(file) !== undefined
  const send = () =>
    act('send', async () => {
      if ((await giveFile(file)) === 'press')
        tell({ words: 'It’s ready to go.', act: { says: 'Send it', does: () => void send() } })
    })
  const print = () =>
      act('print', async () => {
        if ((await printFile(file)) === 'opened') tell({ words: 'You changed it, so print it from there.' })
      }),
    now = useItsNow(file),
    sayIfItsTheirs = useSayIfItsTheirs()
  const openIt = () =>
    act('open', async () => {
      if ((await openFile(file)) === 'shown')
        tell({
          words: 'This kind does something by itself when it’s opened. So here’s where it lies, and you open it.',
        })
    })
  const remove = () =>
    act('drop', async () => {
      await toFiles({ do: 'drop', id })
      go(`/${from}`)
      tell({ words: 'Deleted', undo: () => void act('back', () => toFiles({ do: 'bring back', id })) })
    })
  const asItWas = () =>
    act('before', async () => {
      await toFiles({ do: 'as before', id })
      if (before) await sayIfItsTheirs(before, false)
      go(`/library/${before}`)
      tell({
        words: 'As it was',
        undo: () =>
          void act('back', async () => {
            await toFiles({ do: 'bring back', id })
            go(`/library/${id}`)
          }),
      })
    })
  const keep = () =>
    act('keep', async () => {
      await toFiles({ do: 'keep', id })
      tell({ words: 'It’s in Library' })
    })
  useHint(outOf ? 'Ask me about this' : 'Say what to change')
  // "Send it" opens this device's own list. Nothing leaves by that alone.
  useInFront({
    file: { id, asked, name },
    said(what) {
      if (what !== 'send') return undefined
      if (!canSend) return 'This browser can’t give it to another app. Save it, and put it in your email.'
      void send()
      return ''
    },
    ...(until && { heard: (words: string) => (KEEP.test(words.trim()) ? (void keep(), '') : undefined) }),
  })
  return (
    <>
      <Back to={from} />
      <article className="work">
        <div className="big-look">
          <Look file={file} says={`How “${name}” looks`} />
        </div>
        <div>
          <h1>
            <bdi>{name}</bdi>
          </h1>
          <p className="made-by">
            {outOf ? <FileText size={20} aria-hidden /> : <Hand size={20} aria-hidden />}
            {fromWhere(file)}
          </p>
          {until && (
            <p className="soft for-now">It’s only here until {comesOn(until)}. Keep it, and it stays in Library.</p>
          )}
          {now === 'changed' && <p className="soft for-now">You changed it since, so I’ll use yours.</p>}
          {now === 'other' && (
            <div className="for-now">
              <p className="soft">
                Something else lies in its place now, under the same name. Is that still this one, changed by you?
              </p>
              <div className="gap">
                <Button
                  look="plain"
                  busy={busy === 'theirs'}
                  onClick={() => void act('theirs', () => sayIfItsTheirs(id, true))}
                >
                  Yes, use that one
                </Button>
                <Button
                  look="plain"
                  busy={busy === 'ours'}
                  onClick={() => void act('ours', () => sayIfItsTheirs(id, false))}
                >
                  No, use yours
                </Button>
              </div>
            </div>
          )}
          {now === 'gone' && (
            <p className="soft for-now">I can’t get to the one you opened, so this is the one I made.</p>
          )}
          {open.length > 0 && (
            <p className="soft still-open">
              You didn’t say {open.length > 1 ? 'these, so they’re' : 'this, so it’s'} left open in there:{' '}
              <b>{open.join(', ')}</b>. Tell me, and I put {open.length > 1 ? 'them' : 'it'} in.
            </p>
          )}
          <div className="gap">
            {opensHere() ? (
              <Button busy={busy === 'open'} onClick={() => void openIt()}>
                <ArrowRight size={19} aria-hidden />
                Open it
              </Button>
            ) : (
              <a className="btn" href={addressOf(id)} download={fileNameOf(file)}>
                <Download size={19} aria-hidden />
                Save it
              </a>
            )}
            {until && (
              <Button look="plain" busy={busy === 'keep'} onClick={() => void keep()}>
                <Bookmark size={19} aria-hidden />
                Keep it
              </Button>
            )}
            {prints(file) && (
              <Button look="plain" busy={busy === 'print'} onClick={() => void print()}>
                <Printer size={19} aria-hidden />
                Print it
              </Button>
            )}
            {canSend && (
              <Button look="plain" busy={busy === 'send'} onClick={() => void send()}>
                <Send size={19} aria-hidden />
                Send it
              </Button>
            )}
            {had && (
              <Button look="plain" onClick={() => void asItWas()}>
                <Undo2 size={19} aria-hidden />
                As it was
              </Button>
            )}
            {others > 0 && (
              <Go className="btn plain" to={['library', id, 'all']}>
                The other {others > 1 ? inWords(others).toLowerCase() : 'one'}
              </Go>
            )}
            <Button look="round" aria-label="Delete" onClick={() => void remove()}>
              <Trash2 size={20} aria-hidden />
            </Button>
          </div>
          <div className="first-said">
            <h2 className="part">What you asked for</h2>
            <p dir="auto">{asked}</p>
          </div>
        </div>
      </article>
    </>
  )
}

/** Exactly this. Anything longer is something else they want. */
const KEEP = /^(?:please )?(?:keep|save) (?:it|this|that)(?: please)?[.!]?$/i

const ASKS: Record<number, string> = { 2: 'One or two?', 3: 'One, two or three?' }

function Which({ file, choices, from }: { file: MadeFile; choices: MadeFile[]; from: 'home' | 'library' }) {
  const engine = useEngine(),
    { act, busy } = useActs(),
    toFiles = useToFiles(),
    { go } = useWhere(),
    { id, name, asked } = file,
    others = `${inWords(choices.length)} others`
  const pick = (one: MadeFile) =>
    act('pick', async () => {
      await toFiles({ do: 'pick', id: one.id })
      go(`/library/${one.id}`)
    })
  useHint(ASKS[choices.length] ?? 'Which number?')
  useInFront({
    file: { id, asked, name },
    said: () => undefined,
    heard(words) {
      const at = saidWhich(words, choices.length),
        one = at && choices[at - 1]
      if (!one) return undefined
      void pick(one)
      return ''
    },
  })
  return (
    <>
      <Back to={from} />
      <article className="which">
        <h1>Which one?</h1>
        <div className="run">
          <p className="made-by">
            <Hand size={20} aria-hidden />
            <span>
              <bdi>{name}</bdi>, made by Kakite
            </span>
          </p>
          <Button
            look="plain"
            busy={busy === 'others'}
            onClick={() => void act('others', () => begin(engine, `Show me ${others.toLowerCase()}`, { file: id }))}
          >
            <RotateCcw size={19} aria-hidden />
            {others}
          </Button>
        </div>
        <ol>
          {choices.map((one) => (
            <li key={one.id}>
              <button
                type="button"
                aria-label={`Number ${one.number}`}
                aria-pressed={Boolean(one.picked)}
                disabled={Boolean(busy)}
                onClick={() => void pick(one)}
              >
                <Look file={one} />
                <b>{one.number}</b>
              </button>
            </li>
          ))}
        </ol>
      </article>
    </>
  )
}
