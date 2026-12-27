import type { ComponentProps } from 'react'

const TINTS = {
  lilac: 'bg-tag-lilac',
  orange: 'bg-tag-orange',
  pink: 'bg-tag-pink',
  coral: 'bg-tag-coral',
} as const

export type Tint = keyof typeof TINTS

export function Tag({ tint, className = '', ...rest }: ComponentProps<'span'> & { tint: Tint }) {
  return (
    <span
      className={`inline-block rounded-full px-3.5 py-2 text-small leading-none font-semibold whitespace-nowrap text-black ${TINTS[tint]} ${className}`}
      {...rest}
    />
  )
}
