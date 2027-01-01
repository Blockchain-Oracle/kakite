import type { Detail } from '@kakite/core/cards/card'

/** Everything else that goes along, so nothing leaves that they haven't seen. */
export const More = ({ more }: { more: Detail[] }) => (
  <span className="more">
    {more.map(({ name, is }) => (
      <span key={name}>
        <small>{name}</small> <span dir="auto">{is}</span>
      </span>
    ))}
  </span>
)
/** The same as words. */
export const detailOf = ({ name, is }: Detail) => `${name}: ${is}`
