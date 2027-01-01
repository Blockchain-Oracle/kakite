// What Kakite found in a talk that is over, and what was said in it.
import { nameIn, saidOf, YOU, type KeptLine, type KeptTalk } from '@kakite/core/kept/talk'
import { ArrowRight } from 'lucide-react'
import { memo } from 'react'
import { HOW } from '../../frame/talk-people.tsx'
import { LOST, Unsure } from '../../frame/talk-words.tsx'
import { Button } from '../../parts/button.tsx'
import { Copy } from '../../parts/copy.tsx'
import { Setting } from '../../parts/switch.tsx'
import { timeOf } from '../../parts/when.ts'
import { idOf } from '../kept-talk.tsx'
import { Whom } from '../kept-who.tsx'

export const Takes = ({
  name,
  why,
  words,
  send,
}: {
  name: string
  why: string
  words: string
  send?: ((words: string) => void) | undefined
}) => (
  <Setting name={name} why={why}>
    <span className="gap">
      {send && <Button onClick={() => send(words)}>Send</Button>}
      <Copy className="btn plain" words={words} />
    </span>
  </Setting>
)

/** One thing that came out of it. A press shows where it was said. */
export function Found({
  one: { words, from, unsure },
  who,
  talk,
  show,
}: {
  one: NonNullable<KeptTalk['agreed']>['agreed'][number]
  who?: number | undefined
  talk: KeptTalk
  show: (from: readonly string[]) => void
}) {
  // What it isn't sure of is never said without the sentence itself.
  const original = unsure && talk.lines.find(({ id }) => from.includes(id))
  return (
    <li>
      <button type="button" title="Where it was said" onClick={() => show(from)}>
        {who !== undefined && <Whom talk={talk} who={who} />}
        <span dir="auto">
          {words}
          {original && (
            <small>
              Look at this one again. {nameIn(talk, original.who)} said: “{saidOf(original)}”
            </small>
          )}
        </span>
        <ArrowRight size={19} aria-hidden />
      </button>
    </li>
  )
}
export const Said = memo(function Said({
  line,
  talk,
  goesOn,
  isLit,
  ask,
}: {
  line: KeptLine
  talk: KeptTalk
  goesOn: boolean
  isLit: boolean
  ask: ((line: KeptLine) => void) | undefined
}) {
  const { id, who, words, english, theirs, how, unsure, lost, cut, at } = line,
    name = nameIn(talk, who),
    /** Stopped in another language, so the English says more than they heard. */ isHalf = Boolean(cut && theirs)
  return (
    <li id={idOf(id)} data-on={goesOn ? '' : undefined} data-lit={isLit ? '' : undefined}>
      {!goesOn ? (
        <Whom talk={talk} who={who} />
      ) : ask ? (
        <button
          type="button"
          className="goes-on"
          aria-label={`${name} said this one too. Put it right`}
          title="Put it right"
          onClick={() => ask(line)}
        />
      ) : (
        <i aria-hidden />
      )}
      <div>
        {goesOn ? (
          <span className="sr">{name}: </span>
        ) : (
          <span className="said-by">
            {!ask || (who === YOU && !talk.people.length) ? (
              <b>{name}</b>
            ) : (
              <button type="button" title="Put it right" onClick={() => ask(line)}>
                {name}
              </button>
            )}
            {how && <i>{HOW[how]}</i>}
          </span>
        )}
        <p dir="auto">
          <Unsure words={isHalf ? theirs! : words} unsure={(unsure ?? []).map((word) => ({ word }))} />
        </p>
        {!isHalf && (english ?? theirs) && (
          <p className="soft" dir="auto">
            {english ?? theirs}
          </p>
        )}
        {lost && <p className="soft">{LOST[lost]}</p>}
        {cut && (
          <p className="soft">It was stopped here, so nobody heard the rest.{isHalf && ` You wrote: “${words}”`}</p>
        )}
      </div>
      <time dateTime={new Date(at).toISOString()}>{timeOf(new Date(at).toISOString())}</time>
    </li>
  )
})
