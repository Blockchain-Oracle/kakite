// A form that's being filled in: what Kakite is at, how many boxes are theirs, and the one button at the end, which waits for their yes.
import { saysYours } from '@kakite/core/forms/form'
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import { newStore } from '@kakite/core/store'
import { useEffect, useEffectEvent, useState } from 'react'
import type { FormNow } from '../engine/form.ts'
import { useInFront, useShape } from '../frame/shape-context.ts'
import { useMayTell } from '../use/may-tell.ts'
import { useCard } from '../use/now.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { Line, undoes, type Act } from './line.tsx'
import { AtIt } from './their-letter.tsx'
import { ToldCard } from './told-card.tsx'

const PRESSED_MS = 5_000,
  ALL_IN = 'It’s all filled in.'

/** It waits for them in front of them: not while they're in another window. */
const waits = (its: FormNow | undefined) => its?.is === 'ready' || (its?.is === 'yours' && !its.isAway)

/** They sign their birthday into its box, and what stood here made room for that. Once there's something new to say, it's here again. */
export function FormWaits({ isBusy, close }: { isBusy: boolean; close: () => void }) {
  const { form } = useEngine(),
    { say } = useShape(),
    its = useStore(form.now),
    [toldNow] = useState(() => newStore('')),
    news = its && waits(its) ? `${its.id} ${its.is === 'yours' ? its.left : its.is}` : '',
    wasTold = useStore(toldNow) === news,
    mayTell = useMayTell(isBusy),
    stands = useCard(news && !wasTold && mayTell ? { id: `form:${news}`, why: 'goes on' } : undefined)
  const told = useEffectEvent(() => say(<InForm done={close} />))
  // Whatever stands here by now has been seen. Coming back to that window is something new.
  useEffect(() => {
    if (!news || isBusy) toldNow.set(news)
  }, [news, isBusy, toldNow])
  useEffect(() => {
    if (stands === 'has') told()
  }, [stands])
  return null
}

/** `instead`: it was meant as words after all. */
export function InForm({ instead = [], done }: { instead?: Act[]; done: () => void }) {
  const { form } = useEngine(),
    its = useStore(form.now),
    isOver = !its || (its.is === 'yours' && its.isAway),
    leaves = useEffectEvent(done)
  useEffect(() => {
    if (isOver) leaves()
  }, [isOver])
  if (!its || isOver) return null
  const stop = () => {
    form.over()
    done()
  }
  if (its.is === 'looks' || its.is === 'fills') return <Filling says={its.is} stop={stop} />
  if (its.is === 'ready' || its.is === 'presses')
    return (
      <ToldCard
        title={`Press “${its.button}”?`}
        isBusy={its.is === 'presses'}
        answers={[{ says: its.button, does: () => void form.press(), isMain: true, isFinal: true }]}
        bin="Not now"
        close={stop}
      />
    )
  const undo = its.undo ? [undoes(its.undo)] : []
  if (its.is === 'yours') return <Line key={its.left} says={saysYours(its.left)} done={undo.length > 0} acts={undo} />
  if (its.is === 'full')
    return (
      <Line
        says={ALL_IN}
        small={its.button && `“${its.button}” is yours to press.`}
        done={undo.length > 0}
        acts={undo}
        stays="long"
        gone={stop}
      />
    )
  return its.is === 'says' ? (
    <Line says={its.says} lasts={PRESSED_MS} gone={stop} />
  ) : (
    <Line says={its.why} stays="long" done={undo.length > 0} acts={its.noForm ? instead : undo} gone={stop} />
  )
}

const SAYS = { looks: 'Looking at the form', fills: 'Filling in what I know' }
function Filling({ says, stop }: { says: keyof typeof SAYS; stop: () => void }) {
  useInFront({
    said: () => undefined,
    heard: (said) => (leavesLetter(said) === 'close' ? (stop(), '') : undefined),
  })
  return (
    <div className="reply job does fills-in">
      <AtIt app={undefined} says={SAYS[says]} stop={stop} />
    </div>
  )
}
