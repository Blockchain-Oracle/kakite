'use client'

import { Hand, X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Front, Look, Reply } from '@app/core/front/contract'
import type { FrontWords } from '@app/core/i18n/front'
import { TextButton } from '../components/button'

const firstWords = (text: string) => text.replaceAll(/\s+/g, ' ').trim().slice(0, 120)
/** Short enough to stand there as it was written. Nobody needs it told in other words. */
const SHORT = 160
/** "Sam: Can we meet?" says who's asking. */
const whoAndWhat = (text: string) => {
  const [, who, what] = text.trim().match(/^([^:\n]{1,30}):\s+(\S[\s\S]*)$/) ?? []
  return who && what ? { who, what } : { what: text.trim() }
}

type FrontStripProps = {
  front: Front
  look?: Look
  isLooking: boolean
  words: FrontWords
  /** They're signing, or their words are there. Only the first line stays. */
  isSmall?: boolean
  /** Something in their words came from this message, so there's more of it to hold beside them. */
  isCompared?: boolean
  /** What they have that day, and what's open between them. */
  known?: ReactNode
  /** The way to the whole of it. */
  all?: ReactNode
  /** It's our example. Taking it away leads to one of their own. */
  isOurs?: boolean
  onSignIt?: (text: string) => void
  onStop: () => void
  className?: string
}

/** What they're answering, in a breath, on top of their own words. */
export function FrontStrip({ front, look, isLooking, words, isSmall = false, isCompared = false, known, all, isOurs = false, onSignIt, onStop, className = 'mb-5' }: FrontStripProps) {
  const isWhole = !isSmall && !front.selected && front.text.trim().length <= SHORT
  const isLong = !isSmall && (isWhole || look !== undefined)
  const { who, what } = whoAndWhat(front.text)
  return (
    <section aria-label={words.title} className={`${className} rounded-card bg-reader-pale py-1 pr-1 pl-4`}>
      <div className="flex items-start gap-1">
        <div className="min-w-0 grow pt-2.5 pb-1.5">
          {isOurs && !isSmall && <p className="text-small text-ink-quiet">{words.ours}</p>}
          {isWhole ? (
            <>
              {who && <p lang="en" className="text-body font-semibold">{who}</p>}
              <p lang="en" className="text-reading font-medium text-pretty whitespace-pre-line">{what}</p>
            </>
          ) : look ? (
            <p lang="en" className={isSmall ? `${isCompared ? 'line-clamp-3 text-pretty' : 'line-clamp-2 text-pretty'} text-body font-medium` : 'text-reading font-semibold text-pretty max-[22.5rem]:text-body'}>
              {look.says}
            </p>
          ) : (
            <q lang="en" className="block truncate text-body">
              {firstWords(front.selected ?? front.text)}
            </q>
          )}
          {isLong && !isWhole && look?.wants && (
            <p lang="en" className="mt-0.5 text-body text-pretty">
              {look.wants}
            </p>
          )}
          {!isSmall && known}
          {isLooking && !isSmall && !isWhole && <output className="mt-0.5 block animate-pulse text-body text-ink-quiet motion-reduce:animate-none">{words.looking}</output>}
        </div>
        <Away name={words.stop} onPress={onStop} />
      </div>
      {isLong && (
        <div className="-mt-1 -ml-2 flex flex-wrap gap-x-2 pb-0.5 text-ink">
          {onSignIt && <TextButton onClick={() => onSignIt(isWhole ? what : [look?.says, look?.wants].filter(Boolean).join(' '))}>{words.signIt}</TextButton>}
          {!isOurs && !isWhole && all}
        </div>
      )}
    </section>
  )
}

const Away = ({ name, onPress }: { name: string; onPress: () => void }) => (
  <button type="button" onClick={onPress} aria-label={name} title={name} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-touch hover:bg-reader">
    <X aria-hidden className="size-4.5" />
  </button>
)

/** Some apps show nobody what's in their window. They can still sign, or draw round what they mean. */
export const ClosedStrip = ({ words, onRound, onStop, className }: { words: FrontWords; onRound: () => void; onStop: () => void; className?: string }) => (
  <div className={`${className} flex items-center gap-1 rounded-card bg-reader-pale py-1 pr-1 pl-4 text-body`}>
    <output className="grow">{words.closed}</output>
    <TextButton onClick={onRound}>{words.round}</TextButton>
    <Away name={words.stop} onPress={onStop} />
  </div>
)

type RepliesProps = { replies: readonly Reply[]; words: FrontWords; onUse: (text: string) => void; onSignIt?: (text: string) => void }

/** Yes, no, not yet. Signing your own comes first, so these stay quiet. */
export function Replies({ replies, words, onUse, onSignIt }: RepliesProps) {
  if (replies.length === 0) return null
  return (
    <section aria-label={words.replies} className="mt-4">
      <p className="text-body text-ink-quiet">{words.replies}</p>
      <ul className="mt-2 grid gap-2">
        {replies.map(({ text }) => (
          <li key={text} className="flex items-stretch rounded-card bg-blush">
            <button type="button" lang="en" onClick={() => onUse(text)} className="min-h-12 grow cursor-pointer rounded-card px-4 py-2.5 text-left text-body font-medium transition-colors duration-touch hover:bg-studio">
              {text}
            </button>
            {onSignIt && (
              <button type="button" onClick={() => onSignIt(text)} aria-label={words.signReply(text)} title={words.signIt} className="grid w-12 shrink-0 cursor-pointer place-items-center rounded-card transition-colors duration-touch hover:bg-reader">
                <Hand aria-hidden className="size-5" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
