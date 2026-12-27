'use client'

import { useSelector } from '@xstate/react'
import { type DragEvent, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import { FIRST_SAMPLES, isSample, LETTER_SAMPLES, MESSAGE, MESSAGE_SAMPLES, type Sample } from '@app/core/constants/samples'
import { pathTo } from '@app/core/constants/jobs'
import { LETTERS, LETTER_FILES } from '@app/core/constants/reading'
import { NEARLY_USED_S } from '@app/core/constants/signing'
import type { Front } from '@app/core/front/contract'
import type { Language } from '@app/core/i18n'
import { connectedWords } from '@app/core/i18n/connected'
import { frontWords } from '@app/core/i18n/front'
import { mineWords } from '@app/core/i18n/mine'
import { readingWords } from '@app/core/i18n/reading'
import { rewritingWords } from '@app/core/i18n/rewriting'
import { sendingWords } from '@app/core/i18n/sending'
import { signingWords } from '@app/core/i18n/signing'
import { type Command, joinText, replaceLast, withoutLast } from '@app/core/mine/commands'
import { rememberLater } from '@app/core/memory/later'
import { isFinal } from '@app/core/signing/contract'
import { leftToday } from '@app/core/signing/left'
import { letGo, outOf } from '@app/core/signing/sentence'
import type { Read } from '@app/core/signing/turn'
import { X } from 'lucide-react'
import { TextButton, textButtonLook } from '../components/button'
import { useSenders } from '../connected/use-senders'
import { useDevice } from '../frame/device'
import { useFrame } from '../frame/frame'
import { JobBar } from '../frame/job-bar'
import { AddFront } from '../front/add-front'
import { FrontStrip, Replies } from '../front/front-strip'
import { Known } from '../front/known'
import { useFront } from '../hooks/use-front'
import { mayRemember, useWorthKnowing } from '../hooks/use-memory'
import { FACTS_READ, keepNow, keptNow, PAGE, useKept } from '../hooks/use-kept'
import { useOutgoing } from '../hooks/use-outgoing'
import { usePassage } from '../hooks/use-passage'
import { type Put, useStage } from '../hooks/use-stage'
import { useRewrite } from '../hooks/use-rewrite'
import { HowItSounds } from './sentence-notes'
import { useTeller } from '../hooks/use-teller'
import { useUnread } from '../hooks/use-unread'
import { useWaiting, WAVES } from '../hooks/use-waiting'
import { saysWhy } from '../reading/read-screen'
import { Signing } from '../reading/signing'
import { RewriteSheet } from '../rewriting/rewrite-sheet'
import { SendScreen } from '../sending/send-screen'
import { isBusy, SignExtras, SignKey } from './controls'
import { DeskLayout } from './desk-layout'
import { canTryAgain, Facts, TroubleNote, UnreadNote } from './notices'
import { type Did, Paper } from './paper'
import { DropHere, PassagePanel, PassagePicture, PassageStrip } from './passage'
import { sentenceView } from './view'
import { CornerButton, You } from './you'

const FIRST_SAMPLE = 'thursday'

const MOST_UNDONE = 20

/** Answers that go with an example. With something of their own, no example would fit. */
const ANSWERS = new Map<string, readonly Sample[]>([
  [LETTERS.en, LETTER_SAMPLES],
  [MESSAGE, MESSAGE_SAMPLES],
])

const videoIn = (files: FileList | null) => [...(files ?? [])].find(({ type, name }) => type.startsWith('video/') || /\.(mov|mp4|m4v|webm|mkv)$/i.test(name))
/** A picture or a page of what they're answering. */
const readable = (files: FileList | null) => [...(files ?? [])].find(({ type }) => type.startsWith('text/') || LETTER_FILES.some((known) => known === type))

export function DeskScreen({ language }: { language: Language }) {
  const words = signingWords(language)
  const [page, setPage] = useKept('session', PAGE)
  const [factsRead, setFactsRead] = useKept('device', FACTS_READ)
  const [level, setLevel] = useKept('device', 'level')
  /** "first" stands between them and the camera. "again" is for anyone who wants to read it once more. */
  const [facts, setFacts] = useState<'first' | 'again'>()
  const [last, setLast] = useState<Put>()
  const [did, setDid] = useState<Did>()
  /** The answer they pressed. It's remembered once they copy it. */
  const [reply, setReply] = useState<{ said: string; front?: Front }>()
  /** The page as it was before each thing they signed, for the sign that means undo. */
  const [before, setBefore] = useState<string[]>([])
  const [isOver, setIsOver] = useState(false)
  const chooser = useRef<HTMLInputElement>(null)
  const lastNow = useSelector(last?.actor, (snapshot) => snapshot)
  const lastRead = lastNow && sentenceView(lastNow)
  const left = useSyncExternalStore(leftToday.subscribe, leftToday.get, () => undefined)

  const { base } = useDevice()
  const { LinkTo } = useFrame()
  const { front, english, isOurs, look, isLooking, adding, act: answering } = useFront(base)
  const { senders, couldConnect } = useSenders(front !== undefined && !isOurs)
  const known = useWorthKnowing(front)
  const frontSays = frontWords(language)
  const connected = connectedWords(language)
  const answers = english === undefined ? undefined : ANSWERS.get(english)
  const teller = useTeller(base)
  const reading = readingWords(language)

  const rewriting = useRewrite(base)
  const sending = useOutgoing(language)
  const picker = usePassage()
  const [unread, forgetUnread] = useUnread()
  const mine = mineWords(language)
  const change = (to: string) => {
    setBefore([...before, page].slice(-MOST_UNDONE))
    setPage(to)
  }
  /** "Delete that", signed. With nothing there to delete, those were just words. */
  const onCommand = (command: Command, signed: Read) => {
    const undone = before.at(-1)
    const next = { delete: withoutLast(page, last?.text), 'new-line': `${page.trimEnd()}\n`, undo: undone, send: page }[command]
    if (next === undefined || (command !== 'undo' && !page.trim())) return false
    const back = () => {
      setDid(undefined)
      setPage(page)
      setBefore(before)
    }
    if (command === 'undo') {
      setBefore(before.slice(0, -1))
      setPage(next)
    } else if (command !== 'send') change(next)
    if (command === 'delete' || command === 'undo') settle()
    setDid({
      says: mine.did[command],
      undo: command === 'send' ? undefined : back,
      write: {
        text: signed.words.text.trim(),
        now: () => {
          back()
          stage.write(signed)
        },
      },
    })
    return true
  }

  const stage = useStage({
    base,
    front: () => front,
    samples: answers,
    level: level || 'tidy',
    onLevel: setLevel,
    mayFilm: Boolean(factsRead),
    onAskFirst: () => setFacts('first'),
    isPaused: facts !== undefined || picker.now !== undefined || rewriting.view !== undefined || adding !== undefined,
    onPut: (next) => {
      answering.begin()
      letGo(last?.actor)
      setLast(next)
      setDid(undefined)
      change(joinText(page, next.text))
    },
    onCommand: (command, signed) => onCommand(command, signed),
    onAsked: ({ words: { text } }) => {
      if (!rewriting.view) return false
      rewriting.act.change({ signed: text })
      return true
    },
  })
  const { view, read, act } = stage
  const only = senders.length === 1 ? senders[0] : undefined
  const sendIt = (all: string) => {
    teller.stop()
    setDid(undefined)
    // Without a sentence of their own beside it, all of it moves onto the card. "Cancel" brings it back.
    if (!read) setPage('')
    stage.sendIt(all)
  }
  const doIt = () => {
    if (read) return act.doIt()
    teller.stop()
    setDid(undefined)
    setPage('')
    stage.askFor(page.trim())
  }

  const settle = () => {
    letGo(last?.actor)
    setLast(undefined)
  }
  /** What the sheet says now. The sentence on it can still sound another way. */
  const live = read && joinText(page, read.view.out)
  const canSound = read !== undefined && !read.view.isEdited && !read.view.shortcut?.isOpen
  const stopRewriting = () => {
    rewriting.act.close()
    teller.stop()
    if (view.phase === 'failed' || view.phase === 'cancelled') stage.close()
  }
  const useRewritten = (from: string, text: string) => {
    stopRewriting()
    settle()
    stage.drop()
    setBefore([...before, from].slice(-MOST_UNDONE))
    setPage(text)
    setDid({
      says: rewritingWords(language).did,
      undo: () => {
        setPage(from)
        setDid(undefined)
      },
    })
  }
  const copied = () => {
    stage.review.copied()
    if (reply && page.includes(reply.said)) rememberLater({ ...reply, base }, mayRemember)
    setReply(undefined)
  }
  const sendFilm = () => {
    const signed = stage.sentence?.getSnapshot().context.read
    if (!signed || !read) return
    teller.stop()
    sending.openTurn(signed, read.view.out)
  }
  /** A word they put right under the film is put right here too. */
  const backToWords = () => {
    const fixed = sending.outgoing.fixed()
    if (fixed) stage.review.edit(fixed)
    sending.outgoing.close()
  }
  const readPassage = async () => {
    setFactsRead('yes')
    const clip = await picker.cut()
    if (clip) stage.readFile(clip)
  }
  const choose = () => chooser.current?.click()
  const open = (files: FileList | null) => {
    const file = videoIn(files)
    const answered = file ? undefined : readable(files)
    if (!file && !answered) return
    setFacts(undefined)
    if (file) picker.open(file)
    else if (answered) void answering.openFile(answered)
  }
  const isFree = stage.isResting || view.phase === 'failed' || view.phase === 'cancelled'

  const [waves, setWaves] = useKept('session', WAVES)
  const waiting = useWaiting({
    isOn: waves !== '' && isFree && !facts && !adding && !picker.now && !rewriting.view && !teller.isOn && !read?.view.task && !(view.phase === 'failed' && isFinal(view.trouble)),
    onSeen: stage.act.near,
    onWave: stage.act.sign,
  })

  // The front page's links lead straight to an example or a file. Once followed, a reload starts clean.
  const onArrive = useEffectEvent(() => {
    const { hash } = location
    const [, asked] = hash.match(/^#example(?:=(\w+))?$/) ?? []
    const isExample = hash.startsWith('#example')
    if (!isExample && hash !== '#file' && hash !== '#message') return
    history.replaceState(history.state, '', location.pathname)
    if (isExample) stage.playSample(asked && isSample(asked) ? asked : FIRST_SAMPLE)
    else if (hash === '#file') picker.ask()
    else answering.openText(MESSAGE)
  })
  useEffect(() => {
    const arrive = () => onArrive()
    // Not at once: a page that is put away before it's shown must not take the one place there is to sign.
    const first = setTimeout(arrive)
    addEventListener('hashchange', arrive)
    return () => {
      clearTimeout(first)
      removeEventListener('hashchange', arrive)
    }
  }, [])

  /** What they paste while they aren't writing is what they're answering. A picture always is. */
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (!isFree || isAsking || event.defaultPrevented) return
    const picture = readable(event.clipboardData?.files ?? null)
    const isWriting = event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable]') !== null
    const text = isWriting ? '' : (event.clipboardData?.getData('text') ?? '')
    if (!picture && !text.trim()) return
    event.preventDefault()
    if (picture) void answering.openFile(picture)
    else answering.openText(text)
  })
  useEffect(() => {
    const listen = (event: ClipboardEvent) => onPaste(event)
    addEventListener('paste', listen)
    return () => removeEventListener('paste', listen)
  }, [])

  // On a phone an example is picked further down the page, and whoever signs has to be seen whole.
  const isBegun = isBusy(view)
  const isShowing = isBegun || teller.isOn
  const makeWay = useEffectEvent(() => teller.stop())
  useEffect(() => {
    if (isBegun) makeWay()
  }, [isBegun])
  useEffect(() => {
    if (isShowing && scrollY > 0) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }, [isShowing])

  const drop = {
    onDragOver: (event: DragEvent) => {
      if (!isFree || !event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      setIsOver(true)
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOver(false)
    },
    onDrop: (event: DragEvent) => {
      setIsOver(false)
      if (!isFree) return
      event.preventDefault()
      open(event.dataTransfer.files)
    },
  }

  const picked = picker.now?.step === 'pick' || picker.now?.step === 'cutting' ? picker.now : undefined
  const trouble = view.phase === 'failed' ? view.trouble : undefined
  const isAnswer = read !== undefined || trouble !== undefined || picker.now !== undefined || rewriting.view !== undefined || adding !== undefined
  const size = facts ? (teller.isOn ? 'small' : 'none') : isFree && (isAnswer || front) ? (isAnswer || teller.isOn ? 'small' : 'aside') : 'full'
  const panel = facts ? (
    <Facts
      words={words}
      teller={teller}
      onNo={() => setFacts(undefined)}
      onYes={
        facts === 'first'
          ? () => {
              setFactsRead('yes')
              setFacts(undefined)
              if (rewriting.view) stage.signBeside({ mayNow: true })
              else stage.signNow()
            }
          : undefined
      }
    />
  ) : picker.now ? (
    <PassagePanel picker={picker} words={words} hasReadFacts={Boolean(factsRead)} onChoose={choose} onRead={() => void readPassage()} />
  ) : rewriting.view ? (
    <RewriteSheet
      view={live && !rewriting.view.isChanged ? { ...rewriting.view, from: live, text: live } : rewriting.view}
      stage={view}
      language={language}
      words={words}
      act={{
        change: (way) => rewriting.act.change(way, live),
        sign: () => {
          teller.stop()
          if (live && !rewriting.view?.isChanged) rewriting.act.open(live)
          stage.signBeside()
        },
        back: rewriting.act.back,
        leave: stopRewriting,
        use: () => rewriting.view && useRewritten(rewriting.view.from, rewriting.view.text),
        signIt: read?.view.written ? undefined : () => rewriting.view && teller.tell(rewriting.view.text),
      }}
      sounds={
        canSound
          ? {
              pick: (
                <HowItSounds
                  view={read.view}
                  words={words.sentence}
                  onPick={(which) => {
                    // It starts again from here, so what's shown is what was picked.
                    if (live) rewriting.act.open(live)
                    stage.review.show(which)
                  }}
                />
              ),
              says: { waiting: words.sentence.tidying, polishing: words.sentence.polishing, failed: words.sentence.notTidied, done: '' }[read.view.tidying ?? 'done'],
            }
          : undefined
      }
      trouble={trouble && <TroubleNote key={trouble} trouble={trouble} canRetry={view.canRetry} language={language} words={words} onRetry={act.retry} onTakeOver={() => stage.signBeside({ takeOver: true })} />}
    />
  ) : adding && !isBegun ? (
    <AddFront {...adding} language={language} words={frontSays} onText={answering.openText} onFile={(file) => void answering.openFile(file)} onCancel={answering.stopAdding} />
  ) : unread && stage.isResting && !read ? (
    <UnreadNote
      unread={unread}
      words={words}
      onRead={() => {
        stage.readFile(unread.clip, unread.mirrored)
        forgetUnread()
      }}
      onDrop={forgetUnread}
    />
  ) : undefined

  if (sending.now.film) return <SendScreen sending={sending} language={language} onBack={backToWords} onSent={copied} />

  // The sheet has its own keys now.
  const isAsking = panel !== undefined && !isBusy(view)

  return (
    <div {...drop}>
      <DeskLayout
        picture={
          <div className="relative">
            <You view={view} read={read} words={words} size={size} waiting={waiting && { ...waiting, onOff: () => setWaves('') }}>
              {picked && <PassagePicture picked={picked} words={words} />}
            </You>
            {teller.isOn && (
              <div className="absolute inset-0 animate-arrive">
                <Signing
                  film={teller.view.film}
                  take={teller.view.take}
                  isPlaying={teller.view.phase === 'signing'}
                  label={reading.signer}
                  says={saysWhy(teller.view, language, reading)}
                  onEnded={teller.ended}
                  className="size-full"
                >
                  {!facts && (
                    <CornerButton onClick={teller.stop} name={reading.stop}>
                      <X aria-hidden className="size-5" />
                    </CornerButton>
                  )}
                </Signing>
              </div>
            )}
          </div>
        }
        bar={
          !isAsking && (
            <JobBar at="sign" isBusy={isBusy(view)}>
              <SignKey view={view} read={read?.view} words={words} act={act} isQuiet={panel !== undefined || canTryAgain(trouble, view.canRetry) || (page.trim() !== '' && !isBusy(view))} />
            </JobBar>
          )
        }
        extras={
          picked ? (
            <PassageStrip key={picked.file.name} picked={picked} words={words} onMove={picker.move} />
          ) : (
            !isAsking && <SignExtras view={view} read={read?.view} words={words} act={act} onFile={choose} onWaves={waves ? undefined : () => setWaves('on')} send={{ name: sendingWords(language).send, open: sendFilm }} />
          )
        }
        notes={
          !picked && (
            <>
              {view.phase === 'cancelled' && (
                <span className="words-and-links">
                  <output>{words.cancelled}</output>
                  {view.by !== 'sample' && view.canRetry && <TextButton onClick={act.undo}>{words.undo}</TextButton>}
                </span>
              )}
              {left !== undefined && left > 0 && left < NEARLY_USED_S && <output>{words.leftToday(Math.round(left))}</output>}
              {isFree && !facts && !picker.now && (
                <TextButton onClick={() => setFacts('again')} className="-ml-2 text-small">
                  {words.facts.title}
                </TextButton>
              )}
            </>
          )
        }
        paper={
          <Paper
            view={view}
            text={page}
            onText={(text) => {
              setDid(undefined)
              setBefore([])
              setPage(text)
            }}
            read={read}
            act={{
              ...stage.review,
              signIt: teller.tell,
              copied,
              done: (what) => {
                // It's with them now, so it doesn't stay on the sheet to be sent once more.
                if (read?.view.task?.isSending) setPage('')
                stage.review.done(what)
              },
            }}
            onDoIt={doIt}
            send={senders.length > 0 ? { name: connected.send.it, ...(only && { app: only, with: connected.send.with(only.name) }), go: sendIt } : undefined}
            offer={
              couldConnect && (
                <>
                  <span>{connected.send.next}</span>
                  <LinkTo href={pathTo(language, 'apps')} className={`${textButtonLook} text-ink`}>
                    {connected.send.connect}
                  </LinkTo>
                </>
              )
            }
            about={
              front && {
                empty: frontSays.empty,
                isOurs,
                strip: (
                  <FrontStrip
                    front={front}
                    look={look}
                    isLooking={isLooking}
                    words={frontSays}
                    known={<Known lines={known} language={language} />}
                    isSmall={isBegun || read !== undefined || page.trim() !== ''}
                    isCompared={(read?.view.borrowed.length ?? 0) > 0}
                    all={
                      <LinkTo href={pathTo(language, 'read')} className="inline-flex min-h-11 items-center px-2 text-body font-semibold underline decoration-1 underline-offset-4 hover:text-accent">
                        {frontSays.all}
                      </LinkTo>
                    }
                    isOurs={isOurs}
                    onSignIt={teller.tell}
                    onStop={() => {
                      teller.stop()
                      answering.letGo()
                    }}
                  />
                ),
                replies: look && (
                  <Replies
                    replies={look.replies}
                    words={frontSays}
                    onSignIt={teller.tell}
                    onUse={(said) => {
                      teller.stop()
                      setDid(undefined)
                      change(said)
                      setReply({ said, front })
                    }}
                  />
                ),
              }
            }
            addAbout={isFree ? { name: frontSays.open, open: answering.add } : undefined}
            samples={front === undefined ? FIRST_SAMPLES : (answers ?? [])}
            later={
              last && lastRead?.readings
                ? {
                    second: lastRead.readings.secondText,
                    use: () => {
                      const { readings, written } = lastRead
                      last.actor.send({ type: 'pick-second' })
                      setLast(undefined)
                      if (!readings) return
                      if (!written) return setPage(replaceLast(page, last.text, readings.secondText))
                      // It has to be put into their language again first, and they may go on typing meanwhile.
                      void outOf(last.actor).then((text) => keepNow('session', PAGE, replaceLast(keptNow('session', PAGE), last.text, text)))
                    },
                    keep: () => {
                      last.actor.send({ type: 'keep-first' })
                      settle()
                    },
                  }
                : undefined
            }
            language={language}
            words={words}
            sights={stage.sights}
            onSample={stage.playSample}
            onNear={() => {
              if (isFree) stage.connectAhead()
            }}
            did={did}
            onRewrite={(all) => {
              setDid(undefined)
              teller.stop()
              rewriting.act.open(all)
            }}
            onClear={() => {
              const all = read?.view.by === 'sample' ? page : joinText(page, read?.view.out ?? '')
              settle()
              stage.drop()
              setPage('')
              setBefore([])
              setDid({
                says: words.page.cleared,
                undo: () => {
                  setPage(all)
                  setDid(undefined)
                },
              })
            }}
            trouble={
              trouble && (
                <TroubleNote key={trouble} trouble={trouble} canRetry={view.canRetry} language={language} words={words} onRetry={act.retry} onTakeOver={act.signHere} />
              )
            }
          >
            {panel}
          </Paper>
        }
      />
      <input ref={chooser} type="file" accept="video/*,.mov,.mkv" aria-label={words.file.choose} tabIndex={-1} className="sr-only" onChange={(event) => (open(event.target.files), (event.target.value = ''))} />
      {isOver && <DropHere name={frontSays.drop} />}
    </div>
  )
}
