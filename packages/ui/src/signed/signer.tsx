'use client'

import { useEffect, useRef } from 'react'
import { type Cutout, createCutout } from './cutout'

type SignerProps = { still: string; label: string; eager?: boolean; className?: string; onReady: (cutout: Cutout | null | undefined) => void }

/** Someone standing in the page. A still picture first, the moving one in its place as soon as it can be drawn. Null means it never can. */
export function Signer({ still, label, eager = false, className = '', onReady }: SignerProps) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const cutout = host.current ? createCutout(host.current) : undefined
    onReady(cutout ?? null)
    return () => {
      onReady(undefined)
      cutout?.destroy()
    }
  }, [onReady])

  return (
    <div className={`relative aspect-[700/720] ${className}`}>
      <div
        ref={host}
        className="group absolute inset-0 *:[canvas]:absolute *:[canvas]:inset-0 *:[canvas]:size-full *:[canvas]:opacity-0 data-moving:*:[canvas]:opacity-100 *:[div]:pointer-events-none *:[div]:absolute *:[div]:size-px *:[div]:overflow-hidden *:[div]:opacity-0"
      >
        <img src={still} alt={label} width={700} height={720} fetchPriority={eager ? 'high' : 'auto'} loading={eager ? 'eager' : 'lazy'} className="absolute inset-0 size-full group-data-moving:opacity-0" />
      </div>
    </div>
  )
}
