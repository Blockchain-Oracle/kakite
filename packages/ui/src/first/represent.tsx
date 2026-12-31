import { newSigner } from '@kakite/core/signing/signer'
import { partsOf } from '@kakite/core/signing/to-sign'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { isUsedUp, lineServer, useLeft } from '../data/signing.ts'
import { people, type Representative } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'
import { Film } from '../parts/local-film.tsx'

type Choice = { who: Representative; back: () => void; next: () => void }

export function PreviewChoice({ who, back, next }: Choice) {
  const person = people.find((p) => p.id === who)!
  return (
    <Stage
      words="Look, up there."
      ownsCamera
      back={back}
      top={
        <div className="first-camera representative">
          <span className="fm-fig">
            <Film {...person} play ended={next} failed={next} />
          </span>
          <b>Signs for you</b>
        </div>
      }
    >
      <p className="fm-yours">{person.example}</p>
      <Actions>
        <button className="fm-go" onClick={next}>
          Type my own words
        </button>
      </Actions>
    </Stage>
  )
}

/** This path is only entered on an explicit request to sign typed words.
 * Never pass the selection to the ordinary assistant's signer preference. */
export function Represent({ who, words, back, next }: Choice & { words: string }) {
  const client = useQueryClient()
  const [message, tell] = useState('Getting your words ready…')
  const finished = useEffectEvent(next)
  const target = useRef<HTMLDivElement>(null)
  const limited = isUsedUp(useLeft())
  useEffect(() => {
    if (limited) return
    let live = true
    let release: (() => void) | undefined
    queueMicrotask(() => {
      const parts = partsOf(words)
      if (!live || !parts.length) return
      const server = lineServer(client)
      const signer = newSigner({
        signer: who,
        line: server,
        parts,
        kept: new Map(),
        film: (part, gone) => server.film(parts[part]!.signs, who, gone),
      })
      target.current?.replaceChildren(signer.canvas)
      const update = () => {
        if (!live) return
        const { phase, fault, isThere } = signer.now
        if (phase === 'done') finished()
        else if (phase === 'words') tell(fault?.says ?? 'Signing is unavailable. Your words are still here.')
        else if (isThere) tell('Signs for you')
      }
      const off = signer.listen(update)
      release = () => {
        off()
        signer.close(0)
      }
      update()
    })
    return () => {
      live = false
      release?.()
    }
  }, [client, limited, who, words])

  return (
    <Stage
      words={words}
      mine
      back={back}
      top={
        <div className="first-camera representative">
          <div ref={target} />
          <b role="status">{limited ? 'No more signing for now.' : message}</b>
        </div>
      }
    >
      <Actions>
        <button className="fm-or" onClick={next}>
          Continue with text
        </button>
      </Actions>
    </Stage>
  )
}
