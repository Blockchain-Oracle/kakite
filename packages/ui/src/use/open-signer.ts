import type { OpenSigner } from '@kakite/core/signing/signer'
import { useSyncExternalStore } from 'react'

const never = () => () => {}
/** What one signer is doing, as often as it changes. */
export const useOpenSigner = (signer: OpenSigner | undefined) =>
  useSyncExternalStore(
    signer?.listen ?? never,
    () => signer?.now,
    () => undefined,
  )
