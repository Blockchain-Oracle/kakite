import { useEffect } from 'react'
import { asText } from '@app/core/calls/said'
import type { KeptCall } from '@app/core/calls/store'
import { askMac } from '@app/core/mac/ask'
import type { SharedCall } from '@app/core/mac/contract'
import { useKeptCalls } from './use-call-desk'

/** For an AI app, so in English whatever language the screens are in. */
const NAMES = { them: 'They', you: 'The person', gap: 'something is missing here' }

const forAi = ({ id, at, seconds, notes, said }: KeptCall): SharedCall => ({ id, at, minutes: Math.max(1, Math.round(seconds / 60)), title: notes?.title, about: notes?.about, asked: notes?.asked ?? [], said: asText(said, NAMES) })

/** While they allow it, the Mac holds a copy of their calls that an AI app can search. Whatever is deleted here goes from there. */
export function useSharedNotes(isOn: boolean) {
  const calls = useKeptCalls()
  useEffect(() => {
    if (isOn && calls) void askMac('shareNotes', calls.filter(({ isOver }) => isOver).map(forAi))
  }, [isOn, calls])
}
