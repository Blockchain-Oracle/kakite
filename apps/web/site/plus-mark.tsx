/** On every row that opens: a plus, and a line once it has. The row itself carries `group`. */
export const PlusMark = () => (
  <span aria-hidden className="relative size-4 shrink-0 before:absolute before:top-1/2 before:h-0.5 before:w-full before:-translate-y-1/2 before:bg-current after:absolute after:left-1/2 after:h-full after:w-0.5 after:-translate-x-1/2 after:bg-current group-open:after:hidden group-data-open:after:hidden" />
)
