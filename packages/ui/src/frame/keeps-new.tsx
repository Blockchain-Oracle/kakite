// One line at the top of Home, when there's a newer Kakite, when it has just become new, or when there's an app for this Mac.
import { GET_IT, MAC_NEWS } from '@kakite/core/mac-app'
import { useQuery } from '@tanstack/react-query'
import { Hand, Sparkles, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { device } from '../data/this-device.ts'
import { lookCloser, whichFrom } from '../data/which.ts'
import { Button } from '../parts/button.tsx'
import { useWhere } from './where.tsx'

export function KeepsNew() {
  if (device().app === 'web') return <GetTheApp />
  return device().keepsNew ? <NewKakite {...device().keepsNew!} /> : null
}

const Line = ({ icon, children, does, away }: { icon: ReactNode; children: ReactNode; does: ReactNode; away?: () => void }) => (
  <div className="fresh"><span className="mark">{icon}</span><p>{children}</p>{does}{away && <Button look="round" aria-label="Not now" onClick={away}><X size={20} aria-hidden /></Button>}</div>
)

function NewKakite({ waiting, hear, startAgain, news, knows }: NonNullable<ReturnType<typeof device>['keepsNew']>) {
  const { go } = useWhere()
  const [version, setVersion] = useState<string | null>(null)
  const [isNew, setIsNew] = useState<{ says: string; to: string } | null>(null)
  useEffect(() => { void waiting().then(setVersion); void news().then(setIsNew); return hear(setVersion) }, [waiting, news, hear])
  const seen = () => { void knows(); setIsNew(null) }
  if (version) return <Line icon={<Sparkles size={21} aria-hidden />} does={<Button onClick={() => void startAgain()}>Start it</Button>}>A newer Kakite is here. It goes in when I start again.</Line>
  if (isNew) return <Line icon={<Sparkles size={21} aria-hidden />} does={<Button look="plain" onClick={() => { seen(); go(isNew.to) }}>Show me</Button>} away={seen}>{isNew.says}</Line>
  return null
}

const NOT_NOW = 'kakite-no-app'
const saidNotNow = () => { try { return localStorage.getItem(NOT_NOW) !== null } catch { return false } }
const isMac = () => whichFrom(navigator.userAgent) === 'mac'
/** On this very Mac, and there's really something to download. */
const canHaveIt = async () => (await lookCloser(whichFrom(navigator.userAgent))) === 'mac' && (await fetch(MAC_NEWS)).ok

function GetTheApp() {
  const [isAway, setIsAway] = useState(saidNotNow)
  const wants = !isAway && isMac()
  const { data: isThere } = useQuery({ queryKey: ['mac-app'], enabled: wants, staleTime: Infinity, retry: false, queryFn: canHaveIt })
  if (!wants || !isThere) return null
  const away = () => { setIsAway(true); try { localStorage.setItem(NOT_NOW, '1') } catch { /* a private window: it comes back next time */ } }
  return <Line icon={<Hand size={21} aria-hidden />} does={<a className="btn plain" href={GET_IT}>Get Kakite</a>} away={away}>On this Mac I can write in all your apps.</Line>
}
