import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

export const useStands = () => {
  const engine = useEngine()
  return useStore(engine.signs.stands)
}
