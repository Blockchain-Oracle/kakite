import { useQuery } from '@tanstack/react-query'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'

/** Known before somebody signs, so nobody is told after. A guest who isn't there yet has a whole day. */
export function useSecondsLeft() {
  const { signing } = useEngine(),
    person = useMe().data?.person?.id
  const { data } = useQuery({ ...signing.left(person), enabled: Boolean(person) })
  return data
}
