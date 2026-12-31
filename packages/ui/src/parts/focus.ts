import { useRef } from 'react'

/** For a field that opens because you pressed something: you can type straight away, after what's already there. */
export function typeHere(field: HTMLInputElement | HTMLTextAreaElement | null) {
  field?.focus()
  field?.setSelectionRange(field.value.length, field.value.length)
}

/** Something opens over the page and closes again: you're back on what you pressed, or on the page if that's gone. `first` says what has the keyboard meanwhile. */
export function useComeBack(first?: () => HTMLElement | null) {
  const before = useRef<Element>(null)
  return {
    initialFocus: () => {
      before.current = document.activeElement
      return first ? first() : true
    },
    finalFocus: () => {
      const back =
        before.current !== document.body && before.current?.isConnected
          ? before.current
          : document.querySelector('main')
      return back instanceof HTMLElement ? back : true
    },
  }
}
