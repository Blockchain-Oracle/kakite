'use client'

import { X } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'

type SideSheetProps = { title: ReactNode; label: string; close: string; onClose: () => void; children: ReactNode }

/** One thing from a list, opened beside it. Escape, the cross or a click outside closes it, and the keyboard goes back to where it was. */
export function SideSheet({ title, label, close, onClose, children }: SideSheetProps) {
  const sheet = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!sheet.current?.open) sheet.current?.showModal()
  }, [])
  return (
    <dialog
      ref={sheet}
      aria-label={label}
      closedby="any"
      onClose={onClose}
      className="m-0 ml-auto flex h-dvh max-h-none w-[min(28rem,100vw)] max-w-none flex-col rounded-l-picture bg-page text-ink shadow-float transition-transform duration-300 ease-step backdrop:bg-black/35 motion-safe:starting:translate-x-full"
    >
      <header className="flex items-center justify-between gap-4 px-7 pt-6">
        <div className="min-w-0">{title}</div>
        <button
          type="button"
          aria-label={close}
          title={close}
          onClick={() => sheet.current?.close()}
          className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-button hover:bg-panel"
        >
          <X aria-hidden className="size-5" />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-7 pt-5 pb-7">{children}</div>
    </dialog>
  )
}
