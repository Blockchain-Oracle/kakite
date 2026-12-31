import type { ComponentProps } from 'react'

type Look = 'main' | 'plain' | 'bad' | 'gone' | 'round'
const CLASS: Record<Look, string> = {
  main: 'btn',
  plain: 'btn plain',
  bad: 'btn plain bad',
  /** It can't be brought back. Only in the window that asks once more. */ gone: 'btn gone',
  round: 'btn plain round',
}

/** `busy` keeps its size and can't be pressed twice. */
export const Button = ({
  look = 'main',
  busy = false,
  big = false,
  type = 'button',
  disabled,
  children,
  ...rest
}: Omit<ComponentProps<'button'>, 'className'> & { look?: Look; busy?: boolean; big?: boolean }) => (
  <button
    {...rest}
    type={type}
    className={big ? `${CLASS[look]} big` : CLASS[look]}
    disabled={disabled || busy}
    aria-busy={busy || undefined}
  >
    {children}
    {busy && <span className="spinner" aria-hidden />}
  </button>
)
