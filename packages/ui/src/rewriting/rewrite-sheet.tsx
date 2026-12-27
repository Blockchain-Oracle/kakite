'use client'

import { Hand } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import type { Language } from '@app/core/i18n'
import { doingWords } from '@app/core/i18n/doing'
import { type RewritingWords, rewritingWords } from '@app/core/i18n/rewriting'
import type { SigningWords } from '@app/core/i18n/signing'
import { isSurelyEnglish } from '@app/core/reading/english'
import { WAYS_TO_REWRITE, type WayToRewrite } from '@app/core/rewriting/contract'
import { factsMoved, type Part, partsOf } from '@app/core/rewriting/parts'
import type { Failure } from '@app/core/signing/contract'
import { Button, TextButton } from '../components/button'
import type { RewriteView } from '../hooks/use-rewrite'
import { isBusy } from '../signing/controls'
import type { StageView } from '../signing/view'

export type RewriteAct = {
  change: (way: WayToRewrite) => void
  /** Signs what should change, instead of picking a way. */
  sign: () => void
  back: () => void
  leave: () => void
  use: () => void
  /** Not there for a text that isn't in English. */
  signIt?: () => void
}

const CHIP = 'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-blush px-4 text-body font-semibold transition-colors duration-touch hover:bg-studio disabled:cursor-default disabled:opacity-50 aria-pressed:bg-studio aria-pressed:shadow-[inset_0_0_0_2px_var(--color-ink)]'
const LONG = 180

const troubleOf = (failure: Failure, { trouble }: RewritingWords) => (failure === 'offline' ? trouble.offline : failure === 'too-long' ? trouble.tooLong : failure === 'your-day-used' || failure === 'day-used' ? trouble.used : trouble.failed)

/** As it's written in the text, because "friday" with a small letter would look like our mistake. */
const asWritten = (facts: string[], text: string) => facts.map((fact) => `“${text.match(new RegExp(`(?<![\\p{L}\\p{N}])${fact}(?![\\p{L}\\p{N}])`, 'iu'))?.[0] ?? fact}”`).join(', ')

type WaysProps = {
  view: RewriteView
  /** Whether they're signing what should change. */
  stage: StageView
  language: Language
  words: SigningWords
  act: RewriteAct
  /** Their signing couldn't be read. */
  trouble?: ReactNode
  /** The key that ends their signing, where there isn't one beside the picture. */
  stop?: ReactNode
  /** How a sentence signed just now sounds: as signed, tidy or polished. What's going on with that is said with the rest. */
  sounds?: { pick: ReactNode; says?: string }
}

/** How it can change: signed, or with one press. What's going on is said right under it. */
export function RewriteWays({ view, stage, language, words, act, trouble, stop, sounds }: WaysProps) {
  const { working } = view
  const mine = rewritingWords(language)
  const isSigning = isBusy(stage)
  const isOff = isSigning || working !== undefined
  const says = working ? mine.working : stage.phase === 'signing' ? mine.hint : stage.phase === 'reading' ? words.reading : stage.phase === 'recording' ? words.recording : trouble ? '' : view.trouble ? troubleOf(view.trouble, mine) : view.isSame ? mine.same : (sounds?.says ?? '')
  /** The one that made this text is marked. */
  const isHow = (way: WayToRewrite | 'signed') => view.isChanged && (typeof view.how === 'object' ? way === 'signed' : view.how === way)
  return (
    <>
      {sounds && <div className="mt-4">{sounds.pick}</div>}
      <div role="group" aria-label={mine.title} className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={act.sign} disabled={isOff} aria-pressed={isHow('signed')} className={CHIP}>
          <Hand aria-hidden className="size-4.5 text-accent" />
          {mine.sign}
        </button>
        {WAYS_TO_REWRITE.map((way) => (
          <button key={way} type="button" onClick={() => act.change(way)} disabled={isOff} aria-busy={working === way} aria-pressed={isHow(way)} className={CHIP}>
            {mine.ways[way]}
          </button>
        ))}
      </div>
      <output className={`mt-3 block text-body text-pretty text-ink-quiet empty:hidden ${working || stage.phase === 'reading' || stage.phase === 'recording' ? 'animate-pulse motion-reduce:animate-none' : ''}`}>{says}</output>
      {trouble && <div className="mt-4">{trouble}</div>}
      {stop && <div className="mt-3 flex items-center gap-2">{stop}</div>}
    </>
  )
}

type TextProps = {
  view: RewriteView
  language: Language
  act: RewriteAct
  /** They're signing, so nothing here can be used yet. */
  isSigning: boolean
  /** What the main key says, when it does more than use it here. */
  use?: ReactNode
  /** How it's left unchanged, where it isn't "as it was" any more. */
  leave?: string
  /** In the Mac's panel only the text scrolls, so what went missing and the keys are always in sight. */
  isInPanel?: boolean
}

/** What it says now, big. What went missing is said under it, and what it was stays below. */
export function RewriteText({ view, language, act, isSigning, use, leave, isInPanel = false }: TextProps) {
  const now = useRef<HTMLDivElement>(null)
  const { from, text, working, isChanged } = view
  const mine = rewritingWords(language)
  const { before, after, isAllNew } = partsOf(from, text)
  const { lost, added } = factsMoved(from, text, view.asked)
  const lang = isSurelyEnglish(text) ? 'en' : undefined
  const size = isInPanel ? 'text-reading' : from.length > LONG ? 'text-card' : 'text-title'

  // It landed by itself, so someone using a screen reader has to be told where.
  useEffect(() => {
    if (isChanged && text) now.current?.focus({ preventScroll: true })
  }, [isChanged, text])

  const was = isChanged && (
    <section className={`text-ink-quiet ${isInPanel ? 'mt-5 pb-2' : 'mt-7'}`}>
      <h3 className="text-small font-semibold">{mine.before}</h3>
      <p lang={lang} className="mt-1 text-body text-pretty whitespace-pre-line [overflow-wrap:anywhere]">
        {isAllNew ? from : <Gone parts={before} />}
      </p>
    </section>
  )
  return (
    <>
      <div className={isInPanel ? '-mx-2 min-h-0 grow overflow-y-auto px-2 [scrollbar-width:thin]' : 'mt-6'}>
        <div ref={now} tabIndex={-1} className="outline-none">
          {isChanged && <h3 className="sr-only">{mine.now}</h3>}
          <p lang={lang} className={`font-medium text-pretty whitespace-pre-line transition-opacity duration-settle [overflow-wrap:anywhere] ${size} ${working ? 'opacity-45' : ''}`}>
            {isChanged && !isAllNew ? <New parts={after} /> : text}
          </p>
        </div>
        {isInPanel && was}
      </div>
      {isChanged && (view.signed || lost.length + added.length > 0) && (
        <div className="mt-3 grid gap-1 text-body">
          {view.signed && (
            <p className="text-ink-quiet">
              {mine.signed} <q lang="en">{view.signed}</q>
            </p>
          )}
          {lost.length > 0 && <p className="font-medium text-accent">{mine.lost(asWritten(lost, from))}</p>}
          {added.length > 0 && <p className="font-medium text-accent">{mine.added(asWritten(added, text))}</p>}
        </div>
      )}
      <div className={`flex flex-wrap items-center gap-2 ${isInPanel ? 'mt-3' : 'mt-6'}`}>
        {isChanged && (
          <Button look="primary" onClick={act.use} disabled={working !== undefined || isSigning} className={isInPanel ? 'min-h-11 px-5' : 'mr-1'}>
            {use ?? mine.use}
          </Button>
        )}
        {isChanged && act.signIt && (
          <TextButton onClick={act.signIt} disabled={isSigning}>
            {doingWords(language).toMe}
          </TextButton>
        )}
        {!isSigning && (
          <TextButton onClick={isChanged ? act.back : act.leave} className={!isChanged ? '-ml-2' : ''}>
            {isChanged ? mine.back : (leave ?? mine.leave)}
          </TextButton>
        )}
      </div>
      {!isInPanel && was}
    </>
  )
}

/** Both, in the place of the writing. */
export const RewriteSheet = (props: WaysProps) => (
  <>
    <h2 className="text-title font-semibold text-balance">{rewritingWords(props.language).title}</h2>
    <RewriteWays {...props} />
    <RewriteText view={props.view} language={props.language} act={props.act} isSigning={isBusy(props.stage)} leave={props.sounds && props.words.close} />
  </>
)

const New = ({ parts }: { parts: Part[] }) =>
  parts.map(({ text, isChanged }, i) =>
    isChanged ? (
      <mark key={i} className="is-new">
        {text}
      </mark>
    ) : (
      <span key={i}>{text}</span>
    ),
  )
const Gone = ({ parts }: { parts: Part[] }) => parts.map(({ text, isChanged }, i) => (isChanged ? <del key={i}>{text}</del> : <span key={i}>{text}</span>))
