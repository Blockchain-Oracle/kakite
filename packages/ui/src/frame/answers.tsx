// Up to three answers to the message in front of them. A press, or "the second one", and it's a letter of theirs. Or they sign their own.
import { WHAT_TO_SAY, type Answers, type Offered } from '@kakite/core/asking/answers'
import { gapsIn } from '@kakite/core/cards/card'
import { languageName } from '@kakite/core/languages'
import { useState } from 'react'
import { useThings } from '../use/things.ts'
import { toldOnce } from '../data/told.ts'
import { Reply } from '../parts/reply.tsx'
import { WithGaps } from '../moments/gaps.tsx'
import { Own, SignIt, SignsItself } from '../moments/sign-it.tsx'
import { useWays } from '../use/me.ts'

const EVERYBODY = 'Everybody there will read it.',
  ORDERS = 'Something there gave me orders. I only listen to you.'
type Props = {
  got: Answers
  pick: (one: Offered) => void
  /** Who it's to, when it was written to more than one. */ to: (name: string) => void
  done?: () => void
  /** They have one already, so nobody has to be told again that they can sign their own. */ isAgain?: boolean
  /** Nobody asked for them, so nobody begins to sign either. */ isByItself?: boolean
  /** Looks in their own apps for what the answer needs. "Yes, Friday at three" leaves nothing open, and they may be somewhere else then. */ lookUp?:
    | (() => void)
    | undefined
}
export function ToPick({
  got: { is, wants, offered, isGroup, learned, to: choices, tried },
  pick,
  to,
  done,
  isAgain = false,
  isByItself = false,
  lookUp,
}: Props) {
  const { apps } = useThings()
  const { learns } = useWays(),
    [isPlain] = useState(() => is === 'message' && learns && !learned.all && toldOnce('answers-are-plain'))
  const warned = tried && <p className="fine">{ORDERS}</p>,
    language = offered[0]?.language
  if (is === 'nothing')
    return (
      <Reply done={done} more={warned}>
        <Own>Nothing here waits for an answer from you.</Own>
      </Reply>
    )
  // All of what they have to know before they pick: who reads it, and what there is.
  const all = [
    tried && ORDERS,
    wants,
    ...(is === 'choose' ? ['Who is it to?', ...choices] : [isGroup && EVERYBODY, ...offered.map(({ says }) => says)]),
  ]
    .filter((one) => one !== false && one !== undefined)
    .map((one, i, { length }) =>
      i > length - 1 - (is === 'choose' ? choices : offered).length ? `${one.replace(/[.!]$/, '')}.` : one,
    )
    .join('\n')
  const signs = !isAgain && !isByItself && <SignsItself id="wants" words={all} asks="now" isExact />
  if (is === 'choose')
    return (
      <Reply
        small={wants}
        done={done}
        more={
          <>
            {signs}
            {warned}
            <div className="gap">
              {choices.map((name) => (
                <button key={name} type="button" className="dark white" onClick={() => to(name)}>
                  {name}
                </button>
              ))}
            </div>
          </>
        }
      >
        Who is it to?
      </Reply>
    )
  return (
    <Reply
      small={language && `It goes out in ${languageName(language)}`}
      done={done}
      more={
        <>
          <ol className="rows answers">
            {offered.map((one, i) => {
              const its = one.english ?? one.words
              return (
                <li key={one.says}>
                  <button type="button" onClick={() => pick(one)}>
                    <span className="mark">{i + 1}</span>
                    <span>
                      <b>{one.says}</b>
                      <small>
                        <WithGaps words={its} gaps={gapsIn({ words: its })} />
                      </small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          {signs}
          <div className="gap">
            {lookUp && apps.length > 0 && (
              <button type="button" className="dark" onClick={lookUp}>
                Look in my apps
              </button>
            )}
            <SignIt words={all} isExact />
          </div>
          {warned}
          {(!isAgain || isGroup || isPlain) && (
            <p className="fine">
              {[
                !isAgain && 'Or sign your own.',
                isGroup && EVERYBODY,
                isPlain && 'I don’t know yet how you write, so these are plain.',
              ]
                .filter(Boolean)
                .join(' ')}
            </p>
          )}
        </>
      }
    >
      {wants}
    </Reply>
  )
}

/** Under what they selected, or a message in front of them. */
export const WhatToSay = ({ press }: { press: () => void }) => (
  <div className="asks">
    <button type="button" className="dark" onClick={press}>
      {WHAT_TO_SAY}
    </button>
  </div>
)
/** Their names, small, while they sign which one. */
export const Names = ({ of }: { of: string[] }) => (
  <span className="names">
    {of.map((name, i) => (
      <span key={name}>
        <b>{i + 1}</b> {name.replace(/[.!]$/, '')}
      </span>
    ))}
  </span>
)
export const namesOf = ({ is, offered, to }: Answers) => (is === 'choose' ? to : offered.map(({ says }) => says))
