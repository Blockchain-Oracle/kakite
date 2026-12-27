/** The keys to press, drawn as keys. */
export function Keys({ keys, className = '' }: { keys: readonly string[]; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 align-middle ${className}`}>
      {keys.map((key) => (
        <kbd key={key} className="grid min-w-8 place-items-center rounded-[0.4375rem] border border-line bg-linear-to-b from-white to-blush px-2.5 py-1 font-sans text-small leading-tight font-semibold text-ink shadow-key">
          {key}
        </kbd>
      ))}
    </span>
  )
}
