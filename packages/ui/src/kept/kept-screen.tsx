'use client'

import { ArrowRight, Hand, Search, X } from 'lucide-react'
import { type FormEvent, useDeferredValue, useState } from 'react'
import { removeAllCalls } from '@app/core/calls/store'
import { pathTo } from '@app/core/constants/jobs'
import type { Language } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'
import { memoryWords } from '@app/core/i18n/memory'
import { type KeptTurn, keepTurn, removeAllTurns, removeTurn } from '@app/core/kept/store'
import type { Line } from '@app/core/memory/contract'
import { forgetEverything, forgetLines, keepLines } from '@app/core/memory/store'
import { NOTHING_YET } from '@app/core/mine/contract'
import { removeAllVideos } from '@app/core/videos/store'
import { Button, buttonLook, TextButton } from '../components/button'
import { Confirm } from '../components/confirm'
import { PickOne } from '../components/pick-one'
import { Switch } from '../components/switch'
import { useDevice } from '../frame/device'
import { JobBar } from '../frame/job-bar'
import { useFrame } from '../frame/frame'
import { useAsk, useFound } from '../hooks/use-ask'
import { KEEPING, PAGE, useKept } from '../hooks/use-kept'
import { useKeptCalls } from '../hooks/use-call-desk'
import { useLines, useNeverFrom, useRemembers } from '../hooks/use-memory'
import { LETTERS_SEEN, useWaitingNow } from '../hooks/use-morning'
import { keepMine, useMine } from '../hooks/use-mine'
import { useKeptTurns } from '../hooks/use-kept-turns'
import { useTeller } from '../hooks/use-teller'
import { useKeptVideos } from '../hooks/use-video-desk'
import { MorningCard } from '../waiting/morning-card'
import { AskedCard } from './asked'
import { KnowsView } from './knows-view'
import { SaveAll } from './save-all'
import { SignedView } from './signed-view'

const VIEW = 'kept-view'
/** On the page a message stays until it's answered in Mail itself. */
const NONE: ReadonlySet<string> = new Set()
const WEEK_MS = 7 * 86_400_000
/** One or two sentences are nothing to count. */
const WORTH_COUNTING = 3
const wordsIn = (turns: readonly KeptTurn[]) => turns.reduce((all, { text }) => all + (text.match(/\S+/g)?.length ?? 0), 0)

function ofThisWeek(turns: readonly KeptTurn[]) {
  const from = Date.now() - WEEK_MS
  return turns.filter(({ at }) => at > from)
}

/** What was just taken away, and how it comes back. */
type Gone = { says: string; undo: () => void }

/** Everything on this device only: what you signed, and what it knows from it. One box finds in both, and answers. */
export function KeptScreen({ language }: { language: Language }) {
  const { kept: words } = frameWords(language)
  const says = memoryWords(language)
  const { LinkTo } = useFrame()
  const { base, apps } = useDevice()
  const turns = useKeptTurns()
  const lines = useLines()
  // They live on their own pages. Here they only count for "Delete everything".
  const others = (useKeptVideos()?.length ?? 0) + (useKeptCalls()?.length ?? 0) + (useMine() === NOTHING_YET ? 0 : 1)
  const [remembers, setRemembers] = useRemembers()
  const never = useNeverFrom()
  const [keeping, setKeeping] = useKept('device', KEEPING)
  const [view, setView] = useKept('session', VIEW)
  const [, setPage] = useKept('session', PAGE)
  const [wanted, setWanted] = useState('')
  const [openId, setOpenId] = useState<string>()
  const [gone, setGone] = useState<Gone>()
  const [isSure, setIsSure] = useState<'all' | 'knows'>()
  const { asked, ask, answer, lookOnTheWeb, close } = useAsk(base)
  const teller = useTeller(base)
  const waiting = useWaitingNow()
  const [, setLettersSeen] = useKept('device', LETTERS_SEEN)

  const looking = useDeferredValue(wanted.trim())
  const found = useFound(looking.length > 1 ? looking : '')
  const isFinding = found !== undefined && asked?.question !== looking
  const ids = new Set(found?.flatMap(({ id, from }) => [id, from]))
  const has = (text: string) => text.toLocaleLowerCase().includes(looking.toLocaleLowerCase())
  const shownTurns = isFinding ? (turns ?? []).filter(({ id, text }) => ids.has(id) || has(text)) : (turns ?? [])
  const shownLines = isFinding ? (lines ?? []).filter(({ id, text }) => ids.has(id) || has(text)) : (lines ?? [])

  const isEmpty = turns?.length === 0 && lines?.length === 0
  // Until they pick one, it opens on the one that has something in it.
  const isKnows = view ? view === 'knows' : turns?.length === 0 && (lines?.length ?? 0) > 0
  const week = turns ? ofThisWeek(turns) : []

  const closeAnswer = () => {
    teller.stop()
    close()
  }
  const askNow = (event?: FormEvent) => {
    event?.preventDefault()
    if (!wanted.trim() || !remembers) return
    teller.stop()
    ask(wanted.trim())
  }
  const remove = (turn: KeptTurn) => {
    setOpenId(undefined)
    void removeTurn(turn.id).then((its) => setGone({ says: words.removed, undo: () => void keepTurn(turn).then(() => keepLines(its)) }))
  }
  const forget = (line: Line) => {
    setGone({ says: says.forgotten, undo: () => void keepLines([line]) })
    void forgetLines([line.id])
  }
  const removeAll = () => {
    setIsSure(undefined)
    setGone(undefined)
    closeAnswer()
    setPage('')
    void removeAllTurns()
    void removeAllVideos()
    void removeAllCalls()
    void forgetEverything()
    setLettersSeen('')
    keepMine(NOTHING_YET)
  }
  const see = (id: string) => {
    setWanted('')
    setView('signed')
    setOpenId(id)
  }

  const signedList = <SignedView turns={shownTurns} language={language} words={words} openId={openId} onOpen={setOpenId} onRemove={remove} />
  const knowsList = (
    <KnowsView
      lines={shownLines}
      isFinding={isFinding}
      language={language}
      words={says}
      act={{ change: (line) => void keepLines([line]), forget, skip: never.skip }}
      seeFrom={({ from }) => (turns?.some(({ id }) => id === from) ? () => see(from) : undefined)}
    />
  )

  return (
    <div className="max-lg:flex max-lg:min-h-[calc(100dvh-5rem-var(--above))] max-lg:flex-col">
      <div className="mx-auto w-full max-w-[56rem] pt-4 pb-10 lg:pt-8">
        <h1 className={isEmpty ? 'text-title font-semibold' : 'sr-only'}>{words.title}</h1>
        {isEmpty && (
          <>
            <p className="mt-1 text-body text-ink-quiet">{words.noneBody}</p>
            <LinkTo href={pathTo(language, 'sign')} className={`${buttonLook.primary} mt-6 min-h-14`}>
              {words.sign}
            </LinkTo>
          </>
        )}
        {turns && lines && !isEmpty && (
          <>
            <form role="search" onSubmit={askNow} className="flex items-center gap-1 rounded-full bg-blush p-1.5 pl-5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus">
              <Search aria-hidden className="size-5 shrink-0 text-ink-quiet" />
              <input
                type="search"
                enterKeyHint="search"
                aria-label={remembers ? says.box : words.find}
                value={wanted}
                placeholder={remembers ? says.box : words.find}
                onChange={(event) => setWanted(event.target.value)}
                className="min-h-12 min-w-0 grow bg-transparent px-2.5 text-reading outline-none [&::-webkit-search-cancel-button]:brightness-0 placeholder:text-ink-quiet placeholder:opacity-100"
              />
              {remembers && !wanted.trim() && (
                <LinkTo href={pathTo(language, 'sign')} aria-label={says.signIt} className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-touch hover:bg-studio">
                  <Hand aria-hidden className="size-5.5" />
                </LinkTo>
              )}
              {remembers && wanted.trim() && (
                <Button look="primary" type="submit" aria-label={says.ask} className="px-5 max-sm:size-12 max-sm:px-0">
                  <span className="max-sm:hidden">{says.ask}</span>
                  <ArrowRight aria-hidden className="size-5 sm:hidden" />
                </Button>
              )}
            </form>
            {asked && <AskedCard asked={asked} language={language} words={says} teller={teller} onAgain={() => ask(asked.question)} onAnswer={answer} onWeb={lookOnTheWeb} onClose={closeAnswer} />}
            {!isFinding && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <PickOne
                  label={says.views}
                  options={[
                    { id: 'signed', name: says.signed },
                    { id: 'knows', name: says.title },
                  ]}
                  value={isKnows ? 'knows' : 'signed'}
                  onPick={setView}
                />
                <p className="text-body text-ink-quiet">{words.where}</p>
              </div>
            )}
          </>
        )}

        <output className="block min-h-4">
          {gone && (
            <span className="mt-4 flex items-center gap-1 text-body">
              {gone.says}
              <TextButton
                onClick={() => {
                  gone.undo()
                  setGone(undefined)
                }}
              >
                {words.undo}
              </TextButton>
            </span>
          )}
        </output>

        {isFinding ? (
          <>
            {knowsList}
            {signedList}
            {shownTurns.length + shownLines.length === 0 && <p className="mt-4 text-reading">{words.notFound}</p>}
          </>
        ) : isKnows ? (
          lines && (
            <>
              {!remembers && <p className="mt-4 rounded-card bg-blush px-5 py-4 text-body">{says.off}</p>}
              {lines.length > 0 ? knowsList : remembers && !isEmpty && <Nothing title={says.noneTitle} body={says.none} />}
            </>
          )
        ) : (
          <>
            {waiting && (waiting.letters ?? waiting.planned.length + waiting.promises.length > 0) && (
              <MorningCard
                morning={waiting}
                language={language}
                answered={NONE}
                onAnswer={async (letter) => (await apps?.answer(letter)) ?? false}
                onOpen={async (letter) => (await apps?.open(letter)) ?? false}
                canLook
                className="mb-6 rounded-card bg-blush px-5 pt-4 pb-1"
              />
            )}
            {week.length >= WORTH_COUNTING && <p className="mt-1 text-reading font-medium text-pretty">{words.week(week.length, wordsIn(week))}</p>}
            {signedList}
            {turns?.length === 0 && !isEmpty && <Nothing title={words.none} body={words.noneBody} />}
          </>
        )}

        <div className="mt-10 grid justify-items-start gap-2 border-t border-line pt-5">
          {isKnows && !isEmpty ? (
            <>
              <Switch isOn={remembers} onChange={setRemembers}>
                {says.on}
              </Switch>
              <p className="max-w-[38rem] text-body text-pretty text-ink-quiet">{says.onSays}</p>
              {never.apps.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-body">
                  {says.skipped}
                  {never.apps.map((app) => (
                    <button key={app} type="button" onClick={() => never.allow(app)} aria-label={says.allowAgain(app)} title={says.allowAgain(app)} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-blush px-4 font-semibold transition-colors duration-touch hover:bg-studio">
                      {app} <X aria-hidden className="size-4" />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <Switch isOn={keeping !== 'no'} onChange={(isOn) => setKeeping(isOn ? 'yes' : 'no')}>
              {words.keep}
            </Switch>
          )}
          {turns && lines && turns.length + lines.length + others > 0 && !isSure && (
            <div className="-mx-2 flex flex-wrap gap-x-4">
              <SaveAll language={language} words={words} />
              {isKnows && lines.length > 0 && <TextButton onClick={() => setIsSure('knows')}>{says.forgetAll}</TextButton>}
              {(!isKnows || isEmpty) && <TextButton onClick={() => setIsSure('all')}>{words.removeAll}</TextButton>}
            </div>
          )}
          {isSure && (
            <Confirm
              yes={isSure === 'all' ? words.yes : says.forget}
              no={words.no}
              onNo={() => setIsSure(undefined)}
              onYes={
                isSure === 'all'
                  ? removeAll
                  : () => {
                      setIsSure(undefined)
                      setGone(undefined)
                      closeAnswer()
                      void forgetEverything()
                    }
              }
            >
              {isSure === 'all' ? words.removeAllAsk : says.forgetAllAsk}
            </Confirm>
          )}
        </div>
      </div>
      <div className="thumb-rest z-20 lg:hidden">
        <JobBar />
      </div>
    </div>
  )
}

const Nothing = ({ title, body }: { title: string; body: string }) => (
  <div className="mt-8">
    <p className="text-card font-semibold">{title}</p>
    <p className="mt-1 max-w-[34rem] text-body text-pretty text-ink-quiet">{body}</p>
  </div>
)
