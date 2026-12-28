import { useRef } from 'react'

/** For a field that opens because you pressed something: you can type straight away, after what's already there. */
export function typeHere(field: HTMLInputElement | HTMLTextAreaElement | null) {
  field?.focus()
  field?.setSelectionRange(field.value.length, field.value.length)
}

type Dialogs = { onOpenAutoFocus: (event: Event) => void; onCloseAutoFocus: (event: Event) => void }

/** Something opens over the page and closes again: you're back on what you pressed, or on the page if that's gone. */
export function useComeBack(): Dialogs {
  const before = useRef<Element>(null)
  return {
    onOpenAutoFocus: () => { before.current = document.activeElement },
    onCloseAutoFocus: (event) => {
      event.preventDefault()
      const back = before.current !== document.body && before.current?.isConnected ? before.current : document.querySelector('main')
      if (back instanceof HTMLElement) back.focus()
    },
  }
}
