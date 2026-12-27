import type { ComponentProps } from 'react'

const SHAPE =
  'relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-3 rounded-full px-6 text-body font-semibold whitespace-nowrap transition-[background-color,color,translate,box-shadow] duration-touch disabled:cursor-default disabled:opacity-50 forced-colors:border-2 max-[22.5rem]:max-w-full max-[22.5rem]:text-balance max-[22.5rem]:whitespace-normal'

/** Buttons are keys: they stand up from the page and go down when pressed. One dark button leads; anything beside it is pale. */
export const buttonLook = {
  primary: `${SHAPE} bg-ink text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_4px_0_#7d4a66,0_10px_18px_-6px_rgb(92_18_52/0.4)] enabled:hover:bg-[#372334] [a&]:hover:bg-[#372334] active:translate-y-[3px] active:shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_0_#7d4a66,0_3px_6px_-2px_rgb(92_18_52/0.4)] disabled:active:translate-y-0`,
  quiet: `${SHAPE} bg-white text-ink shadow-[inset_0_0_0_1.5px_#d9bccb,0_4px_0_#d9bccb,0_10px_18px_-8px_rgb(92_18_52/0.25)] hover:bg-blush active:translate-y-[3px] active:shadow-[inset_0_0_0_1.5px_#d9bccb,0_1px_0_#d9bccb,0_3px_6px_-2px_rgb(92_18_52/0.25)] disabled:active:translate-y-0`,
}

type ButtonProps = ComponentProps<'button'> & { look: keyof typeof buttonLook }

export function Button({ look, className = '', ...rest }: ButtonProps) {
  return <button type="button" className={`${buttonLook[look]} ${className}`} {...rest} />
}

export const textButtonLook =
  'inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-2 text-left text-body font-semibold underline decoration-1 underline-offset-4 hover:text-accent disabled:cursor-default disabled:no-underline disabled:opacity-45 disabled:hover:text-inherit'

/** For smaller choices beside a main button. Underlined, so it never passes for plain words. */
export function TextButton({ className = '', ...rest }: ComponentProps<'button'>) {
  return <button type="button" className={`${textButtonLook} ${className}`} {...rest} />
}
