'use client'

import { AudioLines, Captions, Laptop, MessagesSquare, Mic } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { CallNow, CallTrouble } from '@app/core/calls/desk'
import type { Way } from '@app/core/constants/calls'
import { CALL_HELP } from '@app/core/help/fixes'
import type { Language } from '@app/core/i18n'
import type { CallWords } from '@app/core/i18n/calls'
import type { SigningWords } from '@app/core/i18n/signing'
import { Button, TextButton } from '../components/button'
import { HelpLink } from '../components/help-link'
import { PolicyLinks } from '../components/policy-links'
import { useDevice } from '../frame/device'
import type { Teller } from '../hooks/use-teller'
import { FactRows } from '../signing/fact-rows'

const ICON: Record<Way, typeof Mic> = { share: Laptop, mic: Mic, mac: AudioLines, watch: Captions, example: MessagesSquare }
const DAY_IS_USED = new Set<CallTrouble>(['hearing-used', 'your-day-used', 'day-used'])
const nextDay = (language: Language) => new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(new Date().setUTCHours(24, 0, 0, 0))

/** What went wrong, in one place, above whatever can be done next. */
export function CallTroubleNote({ trouble, language, words, children }: { trouble: CallTrouble; language: Language; words: CallWords; children?: ReactNode }) {
  const [again] = useState(() => nextDay(language))
  const { what, fix } = words.trouble[trouble]
  // On the Mac there's a button to the right settings instead.
  const isMac = Boolean(useDevice().base)
  const help = isMac ? undefined : CALL_HELP[trouble]
  return (
    <div role="alert" className="mb-6 rounded-card bg-blush px-5 py-4">
      <p className="text-reading font-semibold text-balance">{what}</p>
      <p className="mt-0.5 text-body text-pretty text-ink-quiet">
        {DAY_IS_USED.has(trouble) && `${words.startsAgain.replace('{time}', again)} `}
        {fix}
      </p>
      {children}
      {help && (
        <HelpLink fix={help} language={language}>
          {words.howToFix}
        </HelpLink>
      )}
    </div>
  )
}

type CallStartProps = { ways: readonly Way[]; isShort: boolean; trouble?: CallTrouble; fix?: ReactNode; language: Language; words: CallWords; onListen: (way: Way) => void; onFacts: () => void }

/** What to listen to. One press, and the words start. Short for anyone who's been here before, so their calls are in sight. */
export function CallStart({ ways, isShort, trouble, fix, language, words, onListen, onFacts }: CallStartProps) {
  const { start } = words
  const [first = 'mic'] = ways
  return (
    <>
      {trouble && (
        <CallTroubleNote key={trouble} trouble={trouble} language={language} words={words}>
          {fix}
        </CallTroubleNote>
      )}
      <h1 className="text-title font-semibold text-balance">{start.title}</h1>
      {!isShort && (
        // On the smallest phones the ways to start say it, and our example has to be in sight.
        <p className="mt-2 text-reading text-pretty text-ink-quiet max-lg:[@media(height<42rem)]:hidden">
          {start.body} <span className="lg:hidden">{start.from[first].body}</span>
        </p>
      )}
      <ul className={`grid gap-2.5 ${isShort ? 'mt-5' : 'mt-6'}`}>
        {ways.map((from) => {
          const Icon = ICON[from]
          const { name, body } = start.from[from]
          return (
            // On a phone the big key under the thumb does this one.
            <li key={from} className={from === first ? 'max-lg:hidden' : ''}>
              <button type="button" onClick={() => onListen(from)} className="call-from" data-leads={from === first || undefined}>
                <Icon aria-hidden />
                <span className="text-reading font-semibold">{name}</span>
                {!isShort && <span className="text-body text-pretty text-ink-quiet">{body}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="-mx-2 mt-4 flex flex-wrap gap-x-3">
        <TellOthers words={words} />
        <TextButton onClick={onFacts}>{words.facts.title}</TextButton>
      </div>
    </>
  )
}

const COPIED_FOR_MS = 2_500

/** One sentence for the chat, so nobody is surprised. */
function TellOthers({ words: { start, notes } }: { words: CallWords }) {
  const device = useDevice()
  const [isCopied, setIsCopied] = useState(false)
  const copy = async () => {
    await device.copy(start.tellText)
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), COPIED_FOR_MS)
  }
  return (
    <>
      <TextButton onClick={() => void copy()} title={start.tellText}>
        <span aria-live="polite">{isCopied ? notes.copied : start.tell}</span>
      </TextButton>
      {isCopied && (
        <p lang="en" className="order-last basis-full px-2 text-small text-pretty text-ink-quiet">
          “{start.tellText}”
        </p>
      )}
    </>
  )
}

const focusNow = (key: HTMLButtonElement | null) => key?.focus({ preventScroll: true })

/** Shown before the first time, and to anyone who asks. */
type CallFactsProps = { words: CallWords; isVideo?: boolean; signing: SigningWords; /** Whoever signs in the big picture beside this. */ teller?: Teller; onYes?: () => void; onNo: () => void }
export const CallFacts = ({ words, isVideo = false, words: { facts }, signing: { close, stop, facts: { all, more, toMe }, you }, teller, onYes, onNo }: CallFactsProps) => (
  <>
    <h2 className="mb-4 text-title font-semibold text-balance">{onYes ? facts.before : facts.title}</h2>
    <FactRows which={isVideo ? 'video' : 'sound'} list={facts.list} others={facts.others} teller={teller} words={{ toMe, stop, signer: you.signer }} />
    {!isVideo && (
      <div className="-mx-2 flex flex-wrap gap-x-3">
        <TellOthers words={words} />
      </div>
    )}
    <PolicyLinks words={{ all, more }} />
    <div className="mt-auto flex flex-wrap items-center gap-3 pt-6 max-lg:keys-at-foot max-lg:pt-3">
      {onYes && (
        <Button look="primary" ref={focusNow} onClick={onYes} className="min-h-14">
          {facts.yes}
        </Button>
      )}
      {onYes ? (
        <TextButton onClick={onNo}>{facts.no}</TextButton>
      ) : (
        <Button look="quiet" ref={focusNow} onClick={onNo}>
          {close}
        </Button>
      )}
    </div>
  </>
)

/** From the press until the first words can come. */
export function CallOpening({ now: { step, from = 'mic', queue }, words, onCancel }: { now: Pick<CallNow, 'step' | 'from' | 'queue'>; words: CallWords; onCancel: () => void }) {
  const isWaiting = step === 'queue'
  return (
    <div className="grid grow content-center justify-items-start gap-2">
      <output className="text-title font-semibold text-balance">{isWaiting ? words.queue(queue ?? null) : step === 'asking' ? words.asking[from] : words.opening}</output>
      {isWaiting && <p className="text-reading text-ink-quiet">{words.queueNote}</p>}
      <TextButton onClick={onCancel} className="mt-2 -ml-2">
        {words.cancel}
      </TextButton>
    </div>
  )
}
