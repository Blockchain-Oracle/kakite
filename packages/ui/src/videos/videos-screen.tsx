'use client'

import { ChevronLeft, FileDown, FolderOpen, Video as VideoIcon } from 'lucide-react'
import { type DragEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { EXAMPLE_VIDEO } from '@app/core/constants/videos'
import type { Language } from '@app/core/i18n'
import { signingWords } from '@app/core/i18n/signing'
import { type VideoWords, videoWords } from '@app/core/i18n/videos'
import { takeShared } from '@app/core/shared/box'
import { leftToday } from '@app/core/signing/left'
import { type Passage, movePassage } from '@app/core/signing/passage'
import type { DeskNow } from '@app/core/videos/desk'
import { type Line, lineAt } from '@app/core/videos/lines'
import type { Video } from '@app/core/videos/store'
import { Button, TextButton } from '../components/button'
import { Notice } from '../components/notice'
import { Sheet } from '../components/sheet'
import { useDevice } from '../frame/device'
import { JobBar } from '../frame/job-bar'
import { useArrival } from '../hooks/use-arrival'
import { type FilmingNow, useFilming } from '../hooks/use-filming'
import { FACTS_READ, useKept } from '../hooks/use-kept'
import { useStay } from '../hooks/use-stay'
import { type CaptionKind, type Saver, canSend, sendsFirst, useSaver } from '../hooks/use-saver'
import { useKeptVideos, useVideoDesk } from '../hooks/use-video-desk'
import { KEY } from '../signing/controls'
import { DeskLayout } from '../signing/desk-layout'
import { FactList } from '../signing/notices'
import { DropHere } from '../signing/passage'
import { CameraRoom, FilmCard, ShownFilm, TimeLeft } from './film-card'
import { FilmStrip } from './film-strip'
import { type LineAct, LineList } from './line-list'
import { MyVideos } from './my-videos'
import { createPlayer, type Player } from './player'
import { PickSheet, Progress, isDone } from './video-sheet'

const unknown = () => undefined

/** The line at the place where the film stands. Changes only when the line does. */
function useLineNow(player: Player, lines: readonly Line[] | undefined) {
  const [id, setId] = useState<string>()
  useEffect(() => (lines ? player.listen((at) => setId(lineAt(lines, at)?.id)) : undefined), [player, lines])
  return lines?.find((line) => line.id === id)
}

type VideosScreenProps = { language: Language; /** Where a Mac says something else than a browser. */ words?: VideoWords; camera?: string }

/** A signed video, back with its English under the picture. */
export function VideosScreen({ language, words = videoWords(language), camera }: VideosScreenProps) {
  const { base } = useDevice()
  const [now, desk] = useVideoDesk(base)
  const kept = useKeptVideos()
  const left = useSyncExternalStore(leftToday.subscribe, leftToday.get, unknown)
  const [picked, setPicked] = useState<Passage>()
  const [factsRead, setFactsRead] = useKept('device', FACTS_READ)
  const [isDropping, setIsDropping] = useState(false)
  const [notice, setNotice] = useState<keyof VideoWords['shared']>()
  const chooser = useRef<HTMLInputElement>(null)
  const saver = useSaver(now.video, now.film, words.save.suffix)

  const open = (film: Blob, name: string) => {
    setPicked(undefined)
    setNotice(undefined)
    void desk.open(film, name)
  }
  // Shared from another app: it opens, and waits to be read until they press.
  const takeIn = async () => {
    const shared = await takeShared()
    if (shared?.file) open(shared.file, shared.file.name)
    if (!shared?.file || shared.isFirst) setNotice(shared?.file ? 'first' : 'lost')
  }
  const tryExample = () => void fetch(EXAMPLE_VIDEO).then(async (answer) => open(await answer.blob(), words.start.exampleName))
  useArrival({ shared: () => void takeIn(), example: () => tryExample() })
  const filming = useFilming((clip) => open(clip, words.filming.name(new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(Date.now()))), camera)
  const { video } = now
  // A video that's kept can be left at any moment and goes on later. These can't.
  useStay(filming.now.step === 'filming' || filming.now.step === 'finishing' || (now.isGoing && !now.isKept))
  // Today's allowance decides how much is picked at first. They can still move it.
  const seconds = video?.film.seconds ?? 0
  const range = picked ?? { from: 0, to: left === undefined ? seconds : Math.min(seconds, Math.max(1, left)) }

  const drop = {
    onDragOver: (event: DragEvent) => {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      setIsDropping(true)
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDropping(false)
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      setIsDropping(false)
      const [file] = event.dataTransfer.files
      if (file) open(file, file.name)
    },
  }
  const act: VideosAct = {
    choose: () => chooser.current?.click(),
    example: tryExample,
    openKept: (id) => void desk.goBackTo(id),
    read: () => {
      setFactsRead('yes')
      void desk.start(range)
    },
    move: (end, at) => setPicked(movePassage(range, end, at, seconds, seconds)),
    goOn: desk.goOn,
    stop: desk.stop,
    close: desk.close,
    lines: desk.changeLines,
    readAgain: desk.readAgain,
    readLine: desk.readLine,
    takeOther: desk.takeOther,
    film: () => filming.ask(factsRead !== ''),
    allowFilming: () => {
      setFactsRead('yes')
      filming.open()
    },
  }
  return (
    <div {...drop}>
      <input
        ref={chooser}
        type="file"
        accept="video/*,.mov,.mp4,.m4v,.webm,.mkv"
        aria-label={words.start.choose}
        hidden
        onChange={({ currentTarget }) => {
          const [file] = currentTarget.files ?? []
          if (file) open(file, file.name)
          currentTarget.value = ''
        }}
      />
      <VideosView now={now} kept={kept} left={left} range={range} hasReadFacts={factsRead !== ''} filming={filming} saver={saver} notice={notice} language={language} words={words} act={act} />
      {isDropping && <DropHere name={signingWords(language).file.drop} />}
    </div>
  )
}

export type VideosAct = LineAct & {
  choose: () => void
  example: () => void
  openKept: (id: string) => void
  read: () => void
  move: (end: keyof Passage, at: number) => void
  goOn: () => void
  stop: () => void
  close: () => void
  film: () => void
  allowFilming: () => void
}
type VideosViewProps = {
  now: DeskNow
  kept?: Video[]
  left?: number
  range: Passage
  hasReadFacts: boolean
  filming: FilmingNow
  saver: Saver
  /** Something to know about what was shared to the app. */
  notice?: keyof VideoWords['shared']
  language: Language
  words: VideoWords
  act: VideosAct
}

export function VideosView({ now, kept, left, range, hasReadFacts, filming, saver, notice, language, words, act }: VideosViewProps) {
  const signing = signingWords(language)
  const [player] = useState(createPlayer)
  const { video, film, step } = now
  const lineNow = useLineNow(player, video?.lines)
  const isFilming = filming.now.step !== 'off'
  const isPicking = video !== undefined && !video.isStarted
  const hasNothing = isDone(now) && video?.parts.length === 0
  const firstAt = video?.isStarted ? video.lines[0]?.from : undefined

  // Their English is what they came for, so it opens on the first line and never on an empty strip.
  useEffect(() => (film && firstAt !== undefined ? player.startAt(firstAt + 0.01) : undefined), [player, film, firstAt])

  const picture = () => {
    if (filming.now.step === 'ready' || filming.now.step === 'filming') return <CameraRoom stream={filming.now.stream} label={words.filming.camera}>{filming.now.endsAt !== undefined && <TimeLeft endsAt={filming.now.endsAt} words={words} />}</CameraRoom>
    // Nothing to see yet. On a phone the words get the room.
    if (isFilming) return <div className="max-lg:hidden"><CameraRoom label={words.filming.camera} /></div>
    if (video && film)
      return (
        <>
          <FilmCard film={film} shape={video.film} player={player} text={lineNow?.text} isEmpty={video.lines.length === 0} words={words} />
          <FilmStrip film={film} video={video} player={player} nowId={lineNow?.id} words={words} picking={isPicking ? { range, onMove: act.move } : undefined} />
        </>
      )
    return <ShownFilm words={words} />
  }
  const sheet = () => {
    if (filming.now.step === 'facts')
      return (
        <>
          <h1 className="mb-6 text-title font-semibold text-balance">{signing.facts.before}</h1>
          <FactList words={signing} />
        </>
      )
    if (filming.now.step === 'trouble') return <Said what={signing.trouble[filming.now.trouble].what} fix={words.filming.fix[filming.now.trouble]} />
    if (filming.now.step !== 'off') return <output className="my-auto block text-title font-semibold text-balance">{SAYS[filming.now.step](words)}</output>
    if (step === 'opening') return <output className="my-auto animate-pulse text-title font-semibold motion-reduce:animate-none">{words.opening}</output>
    if (now.refused) return <Said {...words.refused[now.refused]} />
    if (!video || !film) return <Start kept={kept} language={language} words={words} act={act} />
    if (isPicking) return <PickSheet name={video.name} range={range} left={left !== undefined && left < video.film.seconds ? left : undefined} hasReadFacts={hasReadFacts} words={words} signing={signing} />
    const back = (
      <div className="-mt-2 mb-1 flex flex-wrap items-center justify-between">
        <button type="button" onClick={act.close} className="-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full pr-3 pl-1 text-body font-semibold hover:bg-blush max-[22.5rem]:text-small">
          <ChevronLeft aria-hidden className="size-5" /> {words.all}
        </button>
        {!now.isGoing && video.lines.length > 0 && <CaptionsMenu words={words} onPick={saver.captions} />}
      </div>
    )
    if (hasNothing) return <>{back}<Said {...words.nothing} /></>
    return (
      <>
        {back}
        <h1 className="sr-only">{words.lines.title}</h1>
        <Progress
          now={now}
          language={language}
          words={words}
          onShow={({ from }) => {
            player.goTo(from + 0.01)
            player.play()
          }}
        />
        <LineList film={film} video={video} player={player} nowId={lineNow?.id} again={now.again} canAdd={!now.isGoing || video.lines.length > 0} words={words} act={act} />
      </>
    )
  }
  return (
    <DeskLayout
      isFixed
      picture={picture()}
      bar={
        <JobBar at="videos" isBusy={filming.now.step === 'filming'}>
          <VideosKey now={now} filming={filming} saver={saver} language={language} words={words} act={act} />
        </JobBar>
      }
      extras={<VideosExtras now={now} filming={filming} saver={saver} language={language} words={words} act={act} />}
      paper={
        <Sheet name={words.title} className="video-sheet">
          {notice && (!video || isPicking) && !isFilming && <Notice>{words.shared[notice]}</Notice>}
          {sheet()}
        </Sheet>
      }
    />
  )
}

const SAYS = {
  opening: ({ filming }: VideoWords) => filming.asking,
  ready: ({ filming }: VideoWords) => filming.ready,
  filming: ({ filming }: VideoWords) => filming.going,
  finishing: ({ opening }: VideoWords) => opening,
}

/** There's more to read, and nothing in the way. */
const canGoOn = (now: DeskNow) => !now.isGoing && !isDone(now) && (!now.held || now.held === 'other-tab')

type KeyProps = { now: DeskNow; filming: FilmingNow; saver: Saver; language: Language; words: VideoWords; act: VideosAct }

/** The next thing anyone would want, always in the same place. */
function VideosKey({ now, filming, saver, language, words, act }: KeyProps) {
  const { video, isGoing } = now
  const [look, name, press]: ['primary' | 'quiet', string, (() => void)?] = (() => {
    const { step } = filming.now
    if (step === 'facts') return ['primary', signingWords(language).facts.yes, act.allowFilming]
    if (step === 'ready') return ['primary', words.filming.start, filming.start]
    if (step === 'filming' || step === 'finishing') return ['primary', words.filming.done, step === 'filming' ? filming.finish : undefined]
    if (step === 'trouble') return ['primary', signingWords(language).tryAgain, filming.open]
    if (step !== 'off') return ['quiet', words.filming.cancel, filming.cancel]
    if (!video) return ['primary', words.start.choose, now.step === 'opening' ? undefined : act.choose]
    if (!video.isStarted) return ['primary', words.pick.read, act.read]
    if (isGoing) return ['quiet', words.going.stop, act.stop]
    if (canGoOn(now)) return ['primary', words.going.goOn, act.goOn]
    if (saver.now.step === 'making') return ['quiet', words.save.making(saver.now.part), undefined]
    if (saver.now.step === 'made') return sendsFirst(saver.now.file) ? ['primary', words.save.send, saver.send] : ['primary', words.save.again, saver.keep]
    if (isDone(now) && video.parts.length === 0) return ['primary', words.pick.another, act.choose]
    return ['primary', words.save.video, video.lines.length > 0 ? saver.make : undefined]
  })()
  return (
    <Button look={look} onClick={press} disabled={!press} className={`${KEY} tabular-nums`}>
      {press === act.choose && <FolderOpen aria-hidden className="size-5 max-lg:hidden" />}
      {name}
    </Button>
  )
}

const KINDS: CaptionKind[] = ['srt', 'vtt', 'txt']

function VideosExtras({ now, filming, saver, language, words, act }: KeyProps) {
  const { video } = now
  const { saved } = useDevice()
  const isSaved = saver.now.step === 'made' && saver.now.isSaved
  const { step } = filming.now
  if (step === 'facts') return <TextButton onClick={filming.cancel}>{signingWords(language).facts.no}</TextButton>
  if (step === 'ready' || step === 'filming' || step === 'trouble') return <TextButton onClick={filming.cancel}>{words.filming.cancel}</TextButton>
  if (step !== 'off' || now.step === 'opening') return null
  if (!video)
    return (
      <Button look="quiet" onClick={act.film} className="min-h-14 max-lg:min-h-12">
        <VideoIcon aria-hidden className="size-5" /> {words.start.film}
      </Button>
    )
  if (!video.isStarted) return <TextButton onClick={act.close}>{words.pick.another}</TextButton>
  if (saver.now.step === 'making') return <TextButton onClick={saver.cancel}>{words.save.cancel}</TextButton>
  const says = saver.now.step === 'failed' ? words.save.failed : isSaved ? words.save.saved : ''
  const canSave = canGoOn(now) && video.lines.length > 0
  if (!says && !canSave) return null
  return (
    <>
      {canSave && <TextButton onClick={saver.make}>{words.save.video}</TextButton>}
      <output className="text-body text-ink-quiet empty:hidden">{says}</output>
      {isSaved && !saved && saver.now.step === 'made' && canSend(saver.now.file) && <TextButton onClick={saver.send}>{words.save.send}</TextButton>}
      {isSaved && saved && (
        <span className="-ml-2 flex">
          <TextButton onClick={saved.share}>{saved.shareName}</TextButton>
          <TextButton onClick={saved.show}>{saved.showName}</TextButton>
        </span>
      )}
    </>
  )
}

function Start({ kept, language, words, act }: { kept?: Video[]; language: Language; words: VideoWords; act: VideosAct }) {
  return (
    <>
      <h1 className="text-title font-semibold text-balance">{words.start.title}</h1>
      <p className="mt-2 text-reading text-pretty text-ink-quiet">{words.start.body}</p>
      <button type="button" onClick={act.example} className="mt-5 flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-card bg-blush px-4 py-2.5 text-left text-body font-medium transition-colors duration-touch hover:bg-studio">
        {words.start.example}
      </button>
      {kept && <MyVideos videos={kept} language={language} words={words} onOpen={act.openKept} />}
    </>
  )
}

/** Only the words, for someone who puts them under the video themselves. */
function CaptionsMenu({ words: { save }, onPick }: { words: VideoWords; onPick: (kind: CaptionKind) => void }) {
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const elsewhere = new AbortController()
    const leave = ({ target }: Event) => menu.current?.contains(target as Node) || menu.current?.removeAttribute('open')
    for (const name of ['pointerdown', 'focusin']) document.addEventListener(name, leave, { signal: elsewhere.signal })
    document.addEventListener('keydown', ({ key }) => key === 'Escape' && menu.current?.removeAttribute('open'), { signal: elsewhere.signal })
    return () => elsewhere.abort()
  }, [])
  return (
    <details ref={menu} className="relative -mr-2">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full px-2 text-body font-semibold hover:bg-blush max-[22.5rem]:text-small [&::-webkit-details-marker]:hidden">
        <FileDown aria-hidden className="size-5 max-sm:hidden" /> {save.captions}
      </summary>
      <div className="absolute top-full right-0 z-20 grid w-max rounded-card bg-white p-1.5 shadow-float">
        {KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => {
              onPick(kind)
              menu.current?.removeAttribute('open')
            }}
            className="min-h-11 cursor-pointer rounded-field px-4 text-left text-body font-semibold hover:bg-blush"
          >
            {save.kinds[kind]}
          </button>
        ))}
      </div>
    </details>
  )
}

const Said = ({ what, fix }: { what: string; fix: string }) => (
  <div role="alert" className="my-auto grid gap-3">
    <h1 className="text-title font-semibold text-balance">{what}</h1>
    <p className="text-lead text-pretty text-ink-quiet">{fix}</p>
  </div>
)
