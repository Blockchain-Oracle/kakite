'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import './guest.css'

export function GuestFoot({ from, children }: { from?: string; children?: ReactNode }) {
  return (
    <footer className="guest-foot">
      {children}
      {from && (
        <span>
          Answer <bdi>{from}</bdi> in the chat.
        </span>
      )}
      <Link href="/" prefetch={false}>
        <img width={24} height={24} alt="" src="/icon.svg" />
        Kakite turns signing into words, and words into signing.
      </Link>
    </footer>
  )
}

export function GuestHeadline({ children }: { children: ReactNode }) {
  const headline = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    headline.current?.focus({ preventScroll: true })
  }, [])
  return (
    <h1 ref={headline} tabIndex={-1}>
      {children}
    </h1>
  )
}

export function GuestNotice({ title, why, children }: { title: string; why?: string; children?: ReactNode }) {
  return (
    <main className="kakite-desk guest-page">
      <section className="guest-unavailable">
        <GuestHeadline>{title}</GuestHeadline>
        {why && <p>{why}</p>}
        {children && <div className="guest-choices">{children}</div>}
      </section>
      <GuestFoot />
    </main>
  )
}
