import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

/** Which camera is yours, whether you said yes to it, and the hand you sign with. */
export const useCamera = () => useStore(useEngine().camera)
