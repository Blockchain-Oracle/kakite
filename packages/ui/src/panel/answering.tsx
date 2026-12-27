'use client'

import type { ReactNode } from 'react'
import type { Front, Look } from '@app/core/front/contract'
import type { FrontWords } from '@app/core/i18n/front'
import { TextButton } from '../components/button'
import { ClosedStrip, FrontStrip, Replies } from '../front/front-strip'

type AnsweringProps = {
  /** "closed" when this app shows nobody what's in its window. */
  front?: Front | 'closed'
  look?: Look
  isLooking: boolean
  /** What they have that day, and what's open between them. */
  known?: ReactNode
  words: FrontWords
  /** Their words are there, so what they're answering is one line above them. */
  isRead: boolean
  /** While they sign there's only them and what they're answering. */
  hasReplies: boolean
  onSignIt: (text: string) => void
  onAll: () => void
  onUse: (text: string) => void
  onRound: () => void
  onStop: () => void
  /** The pointer came to it, or left. Reaching for an answer also shows a hand to the camera, and it mustn't go away for that. */
  onReach: (isHere: boolean) => void
  children: ReactNode
}

/** You on the left, what they want on the right, and under it the ways to answer. Nothing moves while you sign. */
export function Answering({ front, look, isLooking, known, words, isRead, hasReplies, onSignIt, onAll, onUse, onRound, onStop, onReach, children }: AnsweringProps) {
  if (!front) return children
  if (front === 'closed')
    return (
      <>
        {!isRead && <ClosedStrip words={words} onRound={onRound} onStop={onStop} className="mx-4 my-3.5" />}
        {children}
      </>
    )
  return (
    <div className="cam-answer" data-read={isRead} onPointerEnter={() => onReach(true)} onPointerLeave={() => onReach(false)}>
      <div className="cam-answer-what">
        <FrontStrip front={front} look={look} isLooking={isLooking} words={words} known={known} isSmall={isRead} onSignIt={onSignIt} onStop={onStop} all={<TextButton onClick={onAll}>{words.all}</TextButton>} className="" />
        {hasReplies && look && <Replies replies={look.replies} words={words} onUse={onUse} onSignIt={onSignIt} />}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  )
}
