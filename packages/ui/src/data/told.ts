// Things Kakite says only once, on each device.
const NAME = 'kakite-told'
const saved = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(NAME) ?? '[]')
  } catch {
    return []
  }
}

/** Somebody else is here now, and hasn't been told. */
export function untold(isIt: (what: string) => boolean) {
  try {
    localStorage.setItem(NAME, JSON.stringify(saved().filter((what) => !isIt(what))))
  } catch {
    /* nothing was kept */
  }
}
/** Yes the first time, and never again. */
export function toldOnce(what: string) {
  const told = saved()
  if (told.includes(what)) return false
  try {
    localStorage.setItem(NAME, JSON.stringify([...told, what]))
  } catch {
    /* a private window: it may say it twice */
  }
  return true
}
