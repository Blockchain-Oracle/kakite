// A call in another app is over. What's kept of it, they say here.
import { asFault } from '@kakite/core/faults'
import { agreedToSign, toDoIn } from '@kakite/core/kept/talk'
import type { Talk } from '@kakite/core/talk/talk'
import { timeOf } from '@kakite/core/when'
import type { After } from '@kakite/ui/engine/kept/talks'
import { Line } from '@kakite/ui/moments/line'
import { notEvery, NOTHING_AGREED } from '@kakite/ui/places/kept-talk'
import { useNote } from '@kakite/ui/use/note'
import { useEngine } from '@kakite/ui/use/provider'
import { SignsContext } from '@kakite/ui/use/signer'
import { useAfters } from '@kakite/ui/use/talks'
import { use, useState } from 'react'

/** What was said with somebody here is asked about on its own page. */
const isCall = ({ its }: After) => its.where === 'call',
  isToSee = (one: After) => isCall(one) && (one.is === 'asked' || one.is === 'kept')
export const useAfterCall = () => useAfters().find(isToSee)

/** The call is over. It stays until they answer, because without a yes the words are gone. Nothing of them stands here until they ask for it: others may still see this screen. */
export function AfterCall({ open }: { open: (path: string) => void }) {
  const engine = useEngine(),
    tell = useNote(),
    one = useAfterCall(),
    /** Two calls in a row, and it has to say which one it means. */ isOneOfSome =
      useAfters().filter((its) => isCall(its) && its.is === 'asked').length > 1,
    { signTo, close: stopSigning } = use(SignsContext),
    [reading, setReading] = useState<Talk>(),
    [wrong, setWrong] = useState<{ of: Talk; says: string }>()
  if (!one) return null
  const { talk, is, id, its, unsafe } = one,
    { app, agreed } = its,
    at = isOneOfSome ? `${timeOf(one.its.ended)}. ` : ''
  /** What came out of it, also when they won't keep a word. It's signed, because that's what they asked for. */
  const agree = async () => {
    const signs = (it: typeof its) => void signTo(agreedToSign(it) || NOTHING_AGREED, { isPressed: true, whole: true })
    if (agreed) return signs(its)
    setReading(talk)
    setWrong(undefined)
    try {
      const found = await engine.talks.whatWeAgreed(its)
      void engine.talks.putAfter(talk, (now) => ({ ...now, agreed: found }))
      signs({ ...its, agreed: found })
    } catch (error) {
      setWrong({ of: talk, says: asFault(error).says })
    }
    setReading(undefined)
  }
  if (is === 'kept' && unsafe)
    return (
      <Line
        key={`${id} not`}
        says={unsafe.says}
        acts={[{ says: 'Try again', does: () => void engine.talks.keepAgain(one) }]}
        stays="waits"
        gone={() => engine.talks.lookedAt(talk)}
      />
    )
  if (is === 'kept')
    return (
      <Line
        key={id}
        says="It’s in your Library."
        acts={[
          {
            says: 'Open it',
            does: () => {
              engine.talks.lookedAt(talk)
              open(`/library/${id}`)
            },
          },
        ]}
        stays="long"
        gone={() => engine.talks.lookedAt(talk)}
      />
    )
  const toDo = toDoIn(its),
    found = agreed && [agreed.short || (toDo.length ? '' : NOTHING_AGREED), ...toDo].filter(Boolean).join(' ')
  return (
    <Line
      isQuiet
      says={`Keep the words of ${app ? `your call in ${app}` : 'this call'}?`}
      small={`${at}${
        reading === talk
          ? 'Reading what was said.'
          : wrong?.of === talk
            ? wrong.says
            : (found ?? 'If you don’t, they’re gone.')
      }`}
      acts={[
        { says: 'Keep them', does: () => void engine.talks.keepIt(one), isMain: true },
        {
          says: agreed ? 'Sign it' : 'What did we agree?',
          does: () => {
            if (reading !== talk) void agree()
          },
        },
        ...(agreed
          ? []
          : [
              {
                says: 'Every time',
                does: () => void engine.talks.keepIt(one, (why) => tell(notEvery(why, open))),
              },
            ]),
        {
          says: 'Throw them away',
          does: () => {
            stopSigning()
            engine.talks.throwAway(one)
          },
        },
      ]}
    />
  )
}
