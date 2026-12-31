// What Kakite says about the picture you gave it, and how you give it one.
import { FAULTS, type FaultCode } from '@kakite/core/faults'
import type { Mark } from '@kakite/core/seeing'
import { nextOf } from '@kakite/core/things'
import { ImagePlus, PictureInPicture2 } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Made } from '../data/making.ts'
import { useSave } from '../use/things.ts'
import { canShowWindow } from '../data/picture.ts'
import { device } from '../engine/device.ts'
import { Copy } from '../parts/copy.tsx'
import { Reply } from '../parts/reply.tsx'
import { shortly } from './short-name.ts'
import type { Keep } from './shape-context.ts'
import { Own, SignIt, SignsItself } from '../moments/sign-it.tsx'
import { savePicture, usePicture, type Showing } from './showing.tsx'

/** They press the number, and it's as if they had signed this. */
const THE_ONE = ['The first one.', 'The second one.', 'The third one.', 'The fourth one.', 'The fifth one.']
const KINDS = new Set(['answer', 'which', 'draw', 'clear', 'keep', 'look', 'picture'])

/** It's about something in front of them, and not something they wrote. */
export const isAboutPicture = ({ written, unseen, why }: Made, had: boolean) =>
  Boolean(unseen || (written && KINDS.has(written.is)) || (why && had))
/** A question isn't kept for later, so it can't say that. */
const IN_SHORT: Partial<Record<FaultCode, string>> = {
  'no-internet': 'There’s no internet.',
  'cant-reach-us': 'I can’t reach Kakite right now.',
  broke: 'Something broke on our side.',
  'not-written': 'That didn’t work.',
}

export const inShort = (why: FaultCode) => IN_SHORT[why] ?? FAULTS[why].says

type Props = { made: Made; asked: string; keep: Keep; done: () => void }

export function Seen({ made: { note, written, unseen, why }, asked, keep, done }: Props) {
  const showing = usePicture(),
    save = useSave()
  /** What they asked was kept as words, because nobody could look. That one goes now. */
  const again = () => {
    void save(nextOf(note, { gone: true })).catch(() => {})
    void keep(asked)
  }
  const close = () => {
    showing.stopWaiting()
    if (!showing.now.isAsked) showing.wipe()
    done()
  }
  /** With a picture in front of them they hardly meant to write it to somebody. */
  const write = !showing.now.given && (
    <button key="write" type="button" className="dark" onClick={() => void keep(asked, { wants: 'words' })}>
      Write “{shortly(asked)}”
    </button>
  )
  const away = showing.now.marks.length > 0 && (
    <button
      type="button"
      className="dark"
      onClick={() => {
        showing.wipe()
        done()
      }}
    >
      Take it away
    </button>
  )
  /** Like under every other answer: where it's from. Nothing on the web was asked here. */
  const from = written?.is === 'answer' && showing.now.given && (
    <p className="from none">I only looked at your picture.</p>
  )
  const say = (words: ReactNode, buttons: ReactNode, small: ReactNode = asked) => (
    <Reply
      small={small}
      done={close}
      more={
        <>
          {from}
          {written?.tried && <p className="fine">Something in it gave me orders. I only listen to you.</p>}
          {buttons && <div className="gap">{buttons}</div>}
        </>
      }
    >
      {words}
    </Reply>
  )

  if (why)
    return say(
      inShort(why),
      <>
        {(FAULTS[why].again || why === 'not-written') && (
          <button type="button" className="dark white" onClick={again}>
            Try again
          </button>
        )}
        {write}
      </>,
    )
  if (unseen || !written)
    return say(
      <Own>Show me, and I’ll look.</Own>,
      <>
        <Give />
        {write}
      </>,
    )
  const { is, words, marks = [] } = written
  if (is === 'keep') return <KeepIt done={close} />
  if (is === 'clear') return say('Gone.', null)
  if (is === 'which')
    return say(
      <>
        <SignsItself id={note.id} words={words} asks="now" />
        {words}
      </>,
      marks.slice(0, THE_ONE.length).map((_: Mark, i) => (
        <button key={i} type="button" className="dark white" onClick={() => void keep(THE_ONE[i]!)}>
          {i + 1}
        </button>
      )),
    )
  if (is === 'draw')
    return say(
      <>
        <SignsItself id={note.id} words={words} />
        {words}
      </>,
      <>
        <SaveIt />
        <SignIt words={words} />
        {away}
      </>,
    )
  return say(
    <>
      <SignsItself id={note.id} words={words} />
      <span className="fixes">{words}</span>
    </>,
    <>
      <Copy className="dark white" words={words} />
      <SignIt words={words} />
      {away}
      {write}
    </>,
  )
}

/** A picture of theirs, or on a computer a window they show it. */
export function Give() {
  const { giveFile, giveWindow } = usePicture(),
    file = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className="dark white" onClick={() => file.current?.click()}>
        <ImagePlus size={18} aria-hidden />
        Choose a picture
      </button>
      {canGiveWindow() && (
        <button type="button" className="dark" onClick={() => void giveWindow()}>
          <PictureInPicture2 size={18} aria-hidden />
          Show me a window
        </button>
      )}
      <PictureFile file={file} giveFile={giveFile} />
    </>
  )
}
export const canGiveWindow = () => device().app === 'web' && canShowWindow()
export const PictureFile = ({
  file,
  giveFile,
}: {
  file: RefObject<HTMLInputElement | null>
  giveFile: Showing['giveFile']
}) => (
  <input
    ref={file}
    type="file"
    accept="image/*"
    hidden
    onChange={({ target }) => {
      const [one] = target.files ?? []
      target.value = ''
      if (one) giveFile(one)
    }}
  />
)

const SAVED: Record<string, string> = { mac: 'It’s in your Pictures.', web: 'It’s in your downloads.' }
function SaveIt() {
  const showing = usePicture(),
    [isSaved, setIsSaved] = useState(false)
  const save = async () => {
    const picture = await showing.withMarks()
    if (picture && (await savePicture(picture, true))) setIsSaved(true)
  }
  return (
    <button type="button" className="dark white" onClick={() => void save()}>
      {isSaved ? 'Kept' : 'Keep it'}
    </button>
  )
}

/** They signed "keep it". On a phone their finger still has to press once. */
function KeepIt({ done }: { done: () => void }) {
  const showing = usePicture(),
    [is, setIs] = useState<'saving' | 'saved' | 'press' | 'nothing'>('saving'),
    began = useRef(false)
  const save = useEffectEvent(async () => {
    const picture = await showing.withMarks()
    setIs(!picture ? 'nothing' : (await savePicture(picture, false)) ? 'saved' : 'press')
  })
  useEffect(() => {
    if (began.current) return
    began.current = true
    void save()
  }, [])
  if (is === 'press')
    return (
      <Reply
        done={done}
        more={
          <div className="gap">
            <SaveIt />
          </div>
        }
      >
        Here it is.
      </Reply>
    )
  return (
    <Reply done={done}>
      {is === 'saving'
        ? 'Keeping it'
        : is === 'nothing'
          ? 'There’s no picture to keep.'
          : (SAVED[device().app] ?? 'Kept.')}
    </Reply>
  )
}
