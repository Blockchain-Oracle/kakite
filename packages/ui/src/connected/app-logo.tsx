'use client'

import { useState } from 'react'
import { logoAt } from '@app/core/connected/api'
import { useDevice } from '../frame/device'

/** The app's own logo. Until it's there, and if it has none, its first letter. */
export function AppLogo({ slug, name, className = 'size-11' }: { slug: string; name: string; className?: string }) {
  const { base } = useDevice()
  const [isMissing, setIsMissing] = useState(false)
  return (
    <span aria-hidden className={`app-logo ${className}`}>
      {isMissing ? <span className="text-card font-semibold text-ink-quiet">{name.slice(0, 1).toUpperCase()}</span> : <img src={logoAt(slug, base)} alt="" loading="lazy" decoding="async" onError={() => setIsMissing(true)} />}
    </span>
  )
}
