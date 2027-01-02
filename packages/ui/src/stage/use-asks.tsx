// A question only for Kakite in the middle of a talk, and where its answer stands: in the black, beside whoever signs, and never in what was said.
// First the talk itself knows some ("What did I miss?"), then a plain rule, and only then whoever thinks, because nothing before it understood the question.
import { asFault } from '@kakite/core/faults'
import { inDanger } from '@kakite/core/help/danger'
import { lastSaid, saidPhrase } from '@kakite/core/kept/phrase'
import { newNote } from '@kakite/core/kept/thing'
import { NO_SECRETS } from '@kakite/core/memory/never'
import { refusesMemory } from '@kakite/core/memory/told'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { make } from '../data/making.ts'
import { begin } from '../engine/jobs.ts'
import type { Around, Shows } from '../engine/say.ts'
import type { Answer } from '../engine/stage.ts'
import { I_REMEMBER, type ToldBack } from '../engine/told-here.ts'
import { WhomToCall } from '../moments/answer.tsx'
import { JobIn } from '../moments/job.tsx'
import { useEngine } from '../use/provider.tsx'
import { useSave } from '../use/things.ts'
import type { OnStage } from './on-stage.ts'

/** How everything else is shown that's more than a sentence: an inbox, a day, several files. */
export type ShowsCards = (
  words: string,
  to: { /** It hangs in the black. */ put: (card: ReactNode) => void; says: (answer: Answer) => void },
) => Shows

export function useAsks({ talk, signer }: OnStage, { around, cards }: { around: Around; cards: ShowsCards }) {
  const engine = useEngine(),
    save = useSave(),
    [card, setCard] = useState<ReactNode>(null)

  /** It stands there, and whoever signs to you signs it too, unless they only want to read. */
  function says(answer: Answer) {
    engine.stage.answers(answer)
    if (answer.isCard || answer.isYours || !signer || engine.me.ways().answers === 'words') return
    talk.tells([answer.says, ...(answer.more ?? [])].join(' '))
  }
  const put = (node: ReactNode) => {
      setCard(node)
      engine.stage.answers(node ? { says: '', isCard: true } : undefined)
    },
    close = () => put(null)
  const showsHere = (words: string): Shows => ({
    ...cards(words, { put, says }),
    did: (done, undo, more) => says({ says: done, undo, ...(more && { acts: [more] }) }),
    asks: (question, choices) =>
      says({ says: question, acts: choices.map((one) => ({ ...one, does: () => (close(), one.does()) })) }),
    tells: (words_, way) => says({ says: words_, ...(way && { acts: [way] }) }),
  })

  async function ask(signed: string) {
    // "Keep that as a phrase": what they've just said here.
    const kept = saidPhrase(signed) === '' && lastSaid(talk.now.lines),
      words = kept ? `Keep this as a phrase: ${kept}` : signed
    engine.stage.answers(undefined)
    setCard(null)
    const danger = inDanger(words)
    if (danger) return put(<WhomToCall danger={danger} done={close} />)
    if (refusesMemory(words)) return says({ says: NO_SECRETS })
    if (talk.asked(words)) return
    const { isTaken } = await engine.say.say(words, around, showsHere(words))
    if (isTaken) return
    const made = await make({
      engine,
      save,
      note: newNote(words),
      signed: words,
      how: { isReading: true },
      commandOnly: true,
      begin: (said, more) => begin(engine, said, more),
    })
    if (made.told) return says(rememberedAs(made.told, (changes) => void Promise.all(changes.map((one) => save(one)))))
    if (made.job) return put(<JobIn key={made.job} id={made.job} done={close} />)
    if (made.why || !made.written) return says({ says: asFault(made.why ?? 'not-written').says })
    const { is, words: written } = made.written
    return says(
      is === 'answer' || is === 'saved'
        ? { says: written }
        : { says: written || words, small: 'I wrote it down', isYours: true },
    )
  }
  const asked = useEffectEvent(ask)
  useEffect(() => engine.whoGets.asksIn((words) => asked(words)), [engine])
  return card
}

/** "I'll remember", and the line in your own letters. */
const rememberedAs = (
  { says, line, undo }: ToldBack,
  saves: (changes: NonNullable<ToldBack['undo']>) => void,
): Answer =>
  line === undefined
    ? { says }
    : { says: line, small: says || I_REMEMBER, isYours: true, undo: undo && (() => saves(undo)) }
