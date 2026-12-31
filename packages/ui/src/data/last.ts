// Which note was made or changed last. For the whole device: Kakite's window, the shape over the screen and every open tab are pages of their own.
const NAME = 'kakite-last'
type Last = { id: string; at: number }

const read = (): Last | undefined => {
  try {
    return JSON.parse(localStorage.getItem(NAME) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}
const keep = (last: Last | undefined) => {
  try {
    if (last) localStorage.setItem(NAME, JSON.stringify(last))
    else localStorage.removeItem(NAME)
  } catch {
    /* a private window: the newest note is good enough */
  }
}

export const theLast = {
  now: read,
  /** `at` is when they began. So a slow answer about an older one never takes the place of a newer one. */
  is(id: string, at = Date.now()) {
    if (at >= (read()?.at ?? 0)) keep({ id, at })
  },
  /** That one wasn't a note after all. */
  isnt(id: string, then?: string) {
    const last = read()
    if (last?.id === id) keep(then ? { id: then, at: last.at } : undefined)
  },
  forget: () => keep(undefined),
}
