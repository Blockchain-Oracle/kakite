import type { ComponentProps } from 'react'

type Look = 'main' | 'plain' | 'bad' | 'round'
const CLASS: Record<Look, string> = { main: 'btn', plain: 'btn plain', bad: 'btn plain bad', round: 'btn plain round' }

/** `busy` keeps its size and can't be pressed twice. */
export const Button = ({ look = 'main', busy = false, type = 'button', disabled, children, ...rest }: ComponentProps<'button'> & { look?: Look; busy?: boolean }) => (
  <button {...rest} type={type} className={CLASS[look]} disabled={disabled || busy} aria-busy={busy || undefined}>
    {children}
    {busy && <span className="spinner" aria-hidden />}
  </button>
)
