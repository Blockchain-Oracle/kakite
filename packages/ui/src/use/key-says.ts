// The key that starts Kakite in any app, as it's written on a button. Nothing where no app can hear a key.
import { useEffect, useState } from 'react'
import { device } from '../engine/device.ts'

export function useKeySays() {
  const [says, setSays] = useState('')
  useEffect(() => {
    const { key } = device()
    void key?.now().then((its) => setSays(its.says.join(' ')))
    return key?.hear((its) => setSays(its.says.join(' ')))
  }, [])
  return says
}
