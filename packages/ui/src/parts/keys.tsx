/** Keys as they look on a keyboard. Read out, they're one thing: "⌥ and Space". */
export const Keys = ({ says, big = false }: { says: string[]; big?: boolean }) => (
  <span className={big ? 'keys big' : 'keys'} role="img" aria-label={says.join(' and ')}>
    {says.map((one, i) => (
      <kbd key={i} aria-hidden>
        {one}
      </kbd>
    ))}
  </span>
)
