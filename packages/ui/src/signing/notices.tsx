'use client'

import { useState } from 'react'
import { SIGNING_HELP } from '@app/core/help/fixes'
import type { Language } from '@app/core/i18n'
import type { SigningWords } from '@app/core/i18n/signing'
import type { Unread } from '@app/core/kept/unread'
import type { Trouble } from '@app/core/signing/turn'
import { BlobFilm } from '../components/blob-film'
import { Button, TextButton } from '../components/button'
import { HelpLink } from '../components/help-link'
import { PolicyLinks } from '../components/policy-links'
import type { Teller } from '../hooks/use-teller'
import { FactRows } from './fact-rows'


export const FactList = ({ words: { facts, stop, you }, teller }: { words: SigningWords; teller?: Teller }) => (
  <>
    <FactRows which="camera" list={facts.list} teller={teller} words={{ toMe: facts.toMe, stop, signer: you.signer }} />
    <PolicyLinks words={facts} />
  </>
)

/** Its first button gets the keyboard, because the one that was pressed is gone. */
const focusFirst = (button: HTMLButtonElement | null) => button?.focus({ preventScroll: true })

type FactsProps = { words: SigningWords; /** Whoever signs in the big picture beside this. */ teller?: Teller; onYes?: () => void; onNo: () => void }

/** Shown once before the camera first goes on, and again to anyone who asks. Facts only, no promise we can't keep. */
export function Facts({ words, teller, onYes, onNo }: FactsProps) {
  const { facts, close } = words
  return (
    <>
      <h2 className="mb-4 text-title font-semibold text-balance">{onYes ? facts.before : facts.title}</h2>
      <FactList words={words} teller={teller} />
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-3 pt-4 max-lg:keys-at-foot max-lg:pt-3">
        {onYes && (
          <Button look="primary" ref={focusFirst} onClick={onYes} className="min-h-14">
            {facts.yes}
          </Button>
        )}
        {onYes ? (
          <TextButton onClick={onNo}>{facts.no}</TextButton>
        ) : (
          <Button look="quiet" ref={focusFirst} onClick={onNo}>
            {close}
          </Button>
        )}
      </div>
    </>
  )
}

/** Trying the same clip again can't help with these. */
const NEEDS_NEW_CLIP = new Set<Trouble>(['nothing-seen', 'bad-video', 'too-long', 'clip-gone', 'your-day-used', 'day-used', 'no-credit', 'not-allowed'])
const DAY_IS_USED = new Set<Trouble>(['your-day-used', 'day-used'])

const nextDay = (language: Language) => new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(new Date().setUTCHours(24, 0, 0, 0))

type TroubleProps = { trouble: Trouble; canRetry: boolean; language: Language; words: SigningWords; onRetry: () => void; onTakeOver: () => void }

/** What went wrong, and the one thing to do about it. */
export function TroubleNote({ trouble, canRetry, language, words, onRetry, onTakeOver }: TroubleProps) {
  const [again] = useState(() => nextDay(language))
  const { what, fix } = words.trouble[trouble]
  const help = SIGNING_HELP[trouble]
  return (
    <div role="alert" className="grid grow content-center justify-items-start gap-3">
      <h2 className="text-title font-semibold text-balance">{what}</h2>
      <p className="text-lead text-pretty text-ink-quiet">
        {DAY_IS_USED.has(trouble) && `${words.startsAgain(again)} `}
        {fix}
      </p>
      {trouble === 'other-tab' && (
        <Button look="primary" onClick={onTakeOver} className="mt-3">
          {words.signHere}
        </Button>
      )}
      {canRetry && !NEEDS_NEW_CLIP.has(trouble) && (
        <Button look="primary" onClick={onRetry} className="mt-3">
          {words.tryAgain}
        </Button>
      )}
      {help && (
        <HelpLink fix={help} language={language}>
          {words.howToFix}
        </HelpLink>
      )}
    </div>
  )
}

export const canTryAgain = (trouble: Trouble | undefined, canRetry: boolean) => trouble === 'other-tab' || (canRetry && trouble !== undefined && !NEEDS_NEW_CLIP.has(trouble))

type UnreadNoteProps = { unread: Unread; words: SigningWords; onRead: () => void; onDrop: () => void }

/** We stopped before we'd read it, so it's offered back instead of asking them to sign it again. */
export const UnreadNote = ({ unread, words, onRead, onDrop }: UnreadNoteProps) => (
  <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
    <BlobFilm clip={unread.clip} label={words.unread.clip} className={`h-32 w-auto rounded-card ${unread.mirrored ? '-scale-x-100' : ''}`} />
    <div className="grid justify-items-start gap-3">
      <h2 className="text-card font-semibold text-balance">{words.unread.title}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Button look="primary" onClick={onRead}>
          {words.unread.read}
        </Button>
        <TextButton onClick={onDrop}>{words.unread.drop}</TextButton>
      </div>
    </div>
  </div>
)
