'use client'

import type { ComponentProps } from 'react'
import { LETTERS } from '@app/core/constants/reading'
import type { Language } from '@app/core/i18n'
import { readingWords } from '@app/core/i18n/reading'
import { linesOf } from '@app/core/reading/sentences'
import type { Failure } from '@app/core/signing/contract'
import { JobBar } from '@app/ui/frame/job-bar'
import { LetterSheet } from '@app/ui/reading/letter-sheet'
import { ReadExtras, ReadKey, ReadNote, roomFor, saysWhy } from '@app/ui/reading/read-screen'
import { Signing } from '@app/ui/reading/signing'
import { troubleLine } from '@app/ui/reading/trouble-line'
import { DeskLayout } from '@app/ui/signing/desk-layout'

type Sheet = ComponentProps<typeof LetterSheet>
type OpenLetter = NonNullable<Sheet['letter']>
type Opening = Sheet['opening']
type ReaderView = Sheet['view']
type ReaderPhase = ReaderView['phase']

type State = { phase?: ReaderPhase; at?: number; letter?: OpenLetter; opening?: Opening; photo?: string; typed?: string; trouble?: Failure; stoppedBy?: Failure; cannotPaste?: boolean; word?: ReaderView['word'] }

const nothing = () => {}
const water: OpenLetter = { english: LETTERS.en }
export const TENANT = 'Dear tenant,\n\nPlease vacate the premises by Friday, January 15. Failure to do so may result in forfeiture of your deposit of $900. A reimbursement for the damaged washing machine is still pending.\n\nRegards,\nThe office'
const tenant: OpenLetter = { english: TENANT }
const spanish: OpenLetter = { english: LETTERS.en, original: LETTERS.es, language: 'es' }

export const READ_STATES: Record<string, State> = {
  'read-empty': {},
  'read-typed': { typed: 'Your parcel is at the post office. Bring your ID.' },
  'read-no-paste': { cannotPaste: true },
  'read-opening': { opening: 'letter', typed: LETTERS.es },
  'read-photo': { opening: 'picture', photo: '/signers/reader.webp' },
  'read-ready': { letter: water, phase: 'ready' },
  'read-waiting': { letter: water, phase: 'waiting' },
  'read-signing': { letter: water, phase: 'signing', at: 3 },
  'read-paused': { letter: water, phase: 'paused', at: 3 },
  'read-done': { letter: water, phase: 'done', at: 6 },
  'read-spanish': { letter: spanish, phase: 'signing', at: 0 },
  'read-asking': { letter: water, phase: 'paused', at: 1, opening: 'short' },
  'read-short': { letter: { ...water, short: 'Marta says there will be no water on Tuesday, January 12, from 9 to 1. Be home at 2, or write to her before Friday.' }, phase: 'signing', at: 0 },
  'read-short-first': { letter: tenant, phase: 'ready', opening: 'short' },
  'read-hard': { letter: tenant, phase: 'ready' },
  'read-word-asked': { letter: tenant, phase: 'paused', at: 2, word: { text: 'premises' } },
  'read-word': { letter: tenant, phase: 'paused', at: 2, word: { text: 'premises', meaning: 'The building, and the land around it.' } },
  'read-word-low': { letter: tenant, phase: 'paused', at: 4, word: { text: 'reimbursement', meaning: 'Money they give back to you because you paid for something.' } },
  'read-word-lost': { letter: tenant, phase: 'paused', at: 2, word: { text: 'premises', trouble: 'offline' } },
  'read-stopped': { letter: water, phase: 'stopped', at: 2, stoppedBy: 'busy' },
  'read-used': { letter: water, phase: 'stopped', at: 0, stoppedBy: 'your-day-used' },
  'read-offline': { typed: LETTERS.es, trouble: 'offline' },
  'read-unreadable': { trouble: 'bad-video' },
}

/** The reading page in any state, without paying for a film. */
export function ReadShot({ state, language }: { state: string; language: Language }) {
  const { phase = 'empty', at = 0, letter, opening, photo = '', typed = '', trouble, stoppedBy, cannotPaste = false, word } = READ_STATES[state] ?? {}
  const words = readingWords(language)
  const lines = letter ? [...linesOf(letter.short ?? ''), ...linesOf(letter.english)] : []
  const view: ReaderView = { phase, lines, at, take: 1, film: phase === 'signing' || phase === 'paused' ? `/samples/letter/${at}.mp4` : undefined, trouble: stoppedBy, word }
  return (
    <DeskLayout
      isFixed
      picture={<Signing film={view.film} take={1} isPlaying={phase === 'signing'} label={words.signer} says={saysWhy(view, language, words)} onEnded={nothing} className={roomFor(view)} />}
      bar={
        <JobBar at="read">
          <ReadKey view={view} hasSomething={typed !== ''} isOpening={opening !== undefined} answerHref="#" words={words} act={{ paste: nothing, photo: nothing, start: nothing, pause: nothing, goOn: nothing, answer: nothing }} />
        </JobBar>
      }
      extras={<ReadExtras view={view} onFile={opening ? undefined : nothing} onPaste={opening || typed ? undefined : nothing} isSlow={false} onSlow={nothing} onAgain={nothing} answerHref="#" onAnswer={nothing} words={words} />}
      notes={<ReadNote words={words} lines={lines} cannotPaste={cannotPaste} isEmpty={!typed} />}
      paper={<LetterSheet view={view} letter={letter} opening={opening} photo={photo} notice={trouble && troubleLine(trouble, language, words)} language={language} words={words} typed={typed} onTyped={nothing} onOpen={nothing} onGo={nothing} onWord={nothing} onDropWord={nothing} onShort={nothing} onClose={nothing} />}
    />
  )
}
