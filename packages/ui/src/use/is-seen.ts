import { useAudience } from '../look/audience.ts'
import { useFacts } from './now.ts'

/** Somebody else sees this screen, or may, so none of their words come up on it by themselves. */
export function useIsSeen() {
  const { quiet } = useAudience(),
    { shared } = useFacts()
  return shared === 'unknown' ? quiet : shared
}
