import { useState } from 'react'

/** An app's real logo, on white as its makers drew it. It comes from our own server, so that app doesn't hear who looks at it. Without one, its first letter. */
export function AppMark({ app, name, small }: { app?: string | undefined; name: string; /** In a line of words. */ small?: boolean }) {
  const [isGone, setIsGone] = useState(false), size = small ? 18 : 28
  if (small) return app && !isGone ? <img className="app-small" src={`/api/apps/logo/${app}`} alt="" width={size} height={size} onError={() => setIsGone(true)} /> : null
  return <span className="mark app" aria-hidden>{app && !isGone ? <img src={`/api/apps/logo/${app}`} alt="" width={size} height={size} onError={() => setIsGone(true)} /> : name.slice(0, 1).toUpperCase()}</span>
}
