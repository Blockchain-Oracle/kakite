// Whether answers may come by themselves to what somebody wrote. On a Mac that's kept with what Kakite may look at, in a browser it's their yes to suggestions.
import { useEffect, useState } from 'react'
import { device } from '../engine/device.ts'
import { useSaidYesToOffers } from './offers.ts'

export function useOffersAnswers() {
  const { sees } = device(),
    saidYes = useSaidYesToOffers(),
    [onMac, setOnMac] = useState(false)
  useEffect(() => void sees?.now().then(({ offers }) => setOnMac(offers === true)), [sees])
  return sees ? onMac : saidYes
}
