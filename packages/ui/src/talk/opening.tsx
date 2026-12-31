// Before anybody has said a word. It listens already, and the line shows it. Say hello first, or just begin.
import { helloOf } from '@kakite/core/talk/steer'
import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { useRef, useState } from 'react'
import { Button } from '../parts/button.tsx'
import { RoomLine } from '../parts/moving-line.tsx'
import type { Trouble } from './trouble.ts'
import { Note } from './note.tsx'
import { useWays } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'

export const Listening = ({ talk, trouble }: { talk: Talk; trouble: Trouble | undefined }) => (
  <div className="opening">
    {trouble?.isDeaf ? (
      <Note talk={talk} it={trouble} />
    ) : (
      <>
        <h1>I’m listening.</h1>
        <RoomLine talk={talk} className="" />
      </>
    )}
  </div>
)

/** What the voice says before you do. It's yours, so it can be changed. */
export function Hello({
  talk,
  now,
  signs,
}: {
  talk: Talk
  now: TalkNow
  /** They can be seen signing. Otherwise the voice doesn't say that they sign. */ signs: boolean
}) {
  const engine = useEngine()
  const { keeps } = useWays(),
    words = useRef<HTMLQuoteElement>(null),
    // Once they've written their own, it stays theirs.
    [before, setBefore] = useState<string>(),
    usual = before ?? helloOf({ signs, keeps: keeps === 'always' })
  const says = () => talk.hello(words.current?.textContent?.trim() || usual)
  return (
    <div className="hello">
      <small id="they-hear-this">They hear this</small>
      <q
        ref={words}
        role="textbox"
        tabIndex={0}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        spellCheck={false}
        aria-labelledby="they-hear-this"
        onInput={() => setBefore(usual)}
        onKeyDown={(press) => {
          if (press.key !== 'Enter') return
          press.preventDefault()
          says()
        }}
      >
        {usual}
      </q>
      <div>
        <Button onClick={says} disabled={now.deaf?.code === 'no-internet'}>
          Say hello
        </Button>
        <Button look="plain" onClick={() => engine.table.asksForNames(talk, signs)}>
          We’re several people
        </Button>
      </div>
    </div>
  )
}
