'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import Link from 'next/link'

export function GuestFoot({ from }: { from?: string }) {
  return <footer className="guest-foot">
    {from && <span>Answer <bdi>{from}</bdi> in the chat.</span>}
    <Link href="/" prefetch={false}>
      <img width={24} height={24} alt="" src="/icon.svg" />
      Kakite turns signing into words, and words into signing.
    </Link>
  </footer>
}

export function GuestHeadline({ children }: { children: ReactNode }) {
  const headline = useRef<HTMLHeadingElement>(null)
  useEffect(() => { headline.current?.focus({ preventScroll: true }) }, [])
  return <h1 ref={headline} tabIndex={-1}>{children}</h1>
}
