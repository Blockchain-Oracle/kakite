// An app's own picture: from the computer for an app, by its id or by its name, and one of ours for a page in a browser.
import { useQuery } from '@tanstack/react-query'
import { device } from '../engine/device.ts'
import { AppMark } from '../parts/app-mark.tsx'

export function AppIcon({ id, name, logo }: { id: string; name: string; logo?: string | undefined }) {
  const { iconOf } = device()
  const { data } = useQuery({
    queryKey: ['icon', id],
    queryFn: () => iconOf!(id),
    enabled: !logo && Boolean(iconOf),
    staleTime: Infinity,
  })
  if (logo) return <AppMark app={logo} name={name} small />
  return data ? <img className="app-icon" src={data} alt="" /> : null
}
/** Before a sentence of Kakite's that names it. */
export const logoOf = (name: string) => (name ? <AppIcon id={name} name={name} /> : undefined)
