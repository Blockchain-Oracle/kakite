import { useEffect, useEffectEvent } from 'react'

export function deskPage(path: string) {
  // Settings that own a preview and a shared conversation have their own
  // consent and lifetime. Never move a private stream into either one.
  return (
    /^\/(?:$|home(?:\/|$)|apps(?:\/|$)|library(?:\/|$)|you(?:\/|$))/.test(path) && !/^\/you\/camera(?:\/|$)/.test(path)
  )
}

/** A password or a code. Nobody signs into one, and nothing that's signed while it's open goes anywhere. */
export function isSecret(field: EventTarget | null) {
  return (
    field instanceof HTMLInputElement &&
    (field.type === 'password' || ['current-password', 'new-password', 'one-time-code'].includes(field.autocomplete))
  )
}

export function useDeskCamera(enabled: boolean, open: boolean, start: () => void, close: () => void) {
  const stop = useEffectEvent(close)
  const toggle = useEffectEvent((event: KeyboardEvent) => {
    const key = navigator.userAgent.includes('Windows') ? 'KeyK' : 'Space'
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      !event.altKey ||
      event.code !== key ||
      document.hidden ||
      isSecret(event.target)
    )
      return
    if (!open && document.querySelector('dialog[open], [role="dialog"]')) return
    event.preventDefault()
    if (open) close()
    else start()
  })
  useEffect(() => {
    if (!enabled) return
    const pressed = (event: KeyboardEvent) => toggle(event)
    window.addEventListener('keydown', pressed)
    return () => window.removeEventListener('keydown', pressed)
  }, [enabled])
  useEffect(() => {
    if (!open) return
    const away = () => stop()
    const check = () => {
      if (document.hidden || isSecret(document.activeElement)) away()
    }
    window.addEventListener('pagehide', away)
    document.addEventListener('visibilitychange', check)
    document.addEventListener('focusin', check, true)
    check()
    return () => {
      window.removeEventListener('pagehide', away)
      document.removeEventListener('visibilitychange', check)
      document.removeEventListener('focusin', check, true)
    }
  }, [open])
}
