// An app's own picture: from the Mac for an app, by its id or by its name, and one of ours for a page in a browser.
import { AppMark } from '@kakite/ui/parts/app-mark'
import { useQuery } from '@tanstack/react-query'
import { mac } from '../bridge.ts'

export function AppIcon({ id, name, logo }: { id: string; name: string; logo?: string | undefined }) {
  const { data } = useQuery({
    queryKey: ['icon', id],
    queryFn: () => mac.ask('iconOf', id),
    enabled: !logo,
    staleTime: Infinity,
  })
  if (logo) return <AppMark app={logo} name={name} small />
  return data ? <img className="app-icon" src={data} alt="" /> : null
}
/** Before a sentence of Kakite's that names it. */
export const logoOf = (name: string) => (name ? <AppIcon id={name} name={name} /> : undefined)
