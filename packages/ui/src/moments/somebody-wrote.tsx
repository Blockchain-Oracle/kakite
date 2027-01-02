// “Your landlord wrote.” They asked to be told. Pressed, somebody comes up and signs the letter, and what they sign next is their answer to it.
import { asChange } from '@kakite/core/kept/kept'
import { asDone, saysWrote } from '@kakite/core/kept/lookout'
import type { Thread } from '@kakite/core/inbox/thread'
import { useState } from 'react'
import type { Looks } from '../engine/looks.ts'
import { useShape } from '../frame/shape-context.ts'
import { useKeepsDue } from '../use/due.ts'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { useSomebodyWrote, type Wrote } from '../use/wrote.ts'
import { Wrong } from './inbox-wrong.tsx'
import { JobIn } from './job.tsx'
import { Line } from './line.tsx'
import { Looking } from './looking.tsx'
import { TheirLetter } from './their-letter.tsx'
import { ToldCard } from './told-card.tsx'

const /** Afterwards it lies in Library, and nobody is told a second time. */ TOLD_MS = 20_000,
  GONE_MS = 6_000

/** It has no place of its own: it comes where Kakite answers, once nothing else stands there. */
export function SomebodyWrote({ isBusy, close }: { isBusy: boolean; close: () => void }) {
  const { say } = useShape()
  useSomebodyWrote(isBusy, (news) => say(<TheyWrote {...news} close={close} />))
  return null
}

export function TheyWrote({
  one,
  came,
  close,
  isOpen: wasOpen = false,
}: Wrote & { close: () => void; isOpen?: boolean }) {
  const { inbox } = useEngine(),
    // It's fetched while they read who it is, so nobody waits for it afterwards.
    [its] = useState(() => inbox.open(came.at, came.thread)),
    [isOpen, setIsOpen] = useState(wasOpen),
    keep = useKeepsDue(),
    /** Only once it's there. Without internet it would be gone, and nobody had seen it. */
    read = (thread: Thread) => {
      inbox.wasRead(thread)
      keep(asDone(asChange(one)))
    }
  return isOpen ? (
    <Its its={its} name={one.words} read={read} close={close} />
  ) : (
    <Told name={one.words} opens={() => setIsOpen(true)} close={close} />
  )
}

function Told({ name, opens, close }: { name: string; opens: () => void; close: () => void }) {
  usePasses(TOLD_MS, close)
  return (
    <ToldCard
      title={saysWrote(name)}
      close={close}
      answers={[
        { says: 'Sign it to me', does: opens, isMain: true },
        { says: 'Later', does: close },
      ]}
    />
  )
}

function Its({
  its,
  name,
  read,
  close,
}: {
  its: Looks<Thread>
  name: string
  read: (thread: Thread) => void
  close: () => void
}) {
  const { say } = useShape(),
    { places, found } = useStore(its.now),
    [thread] = found,
    [place] = places
  if (thread)
    return (
      <TheirLetter
        // They pressed for it once, in the question that stood here.
        signs="wrote"
        thread={thread}
        others={found}
        pick={() => {}}
        back={undefined}
        wasRead={read}
        begun={undefined}
        look={(job) => say(<JobIn key={job} id={job} done={close} />)}
        done={close}
      />
    )
  if (place?.is === 'looks') return <Looking words={saysWrote(name)} places={places} done={close} />
  if (place && place.is !== 'there' && place.is !== 'partly')
    return <Wrong place={place} again={its.again} gone={close} />
  // They threw it away meanwhile, or that app isn't connected any more.
  return <Line says="It isn’t there any more." lasts={GONE_MS} gone={close} />
}
