import type { ReactNode } from 'react'

/** One subject on a page of choices: its name at the left, thin lines between what belongs to it. */
export const Group = ({ name, body, children }: { name: string; body?: string; children: ReactNode }) => (
  <section aria-label={name} className="mt-8 grid gap-x-10 border-t border-line pt-4 md:grid-cols-[13rem_minmax(0,1fr)]">
    <div className="pt-2.5 text-body text-ink-quiet">
      <h2 className="font-semibold">{name}</h2>
      {body && <p className="mt-0.5 text-pretty max-md:mb-1">{body}</p>}
    </div>
    <ul className="divide-y divide-line/70">{children}</ul>
  </section>
)

export const Row = ({ name, value, children }: { name: string; value?: string; children: ReactNode }) => (
  <li className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2 text-body font-medium">
    <span>
      {name}
      {value && <Quiet>{value}</Quiet>}
    </span>
    {children}
  </li>
)

export const Quiet = ({ children }: { children: ReactNode }) => <span className="block font-normal text-ink-quiet">{children}</span>
