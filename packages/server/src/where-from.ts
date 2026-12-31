/** Where somebody asks from, for what's counted by address. The front door puts the address it sees behind whatever it was given, so only the last one is true. */
export const whereFrom = (forwarded: string | string[] | null | undefined, otherwise = 'nobody knows') =>
  [forwarded ?? []].flat().join(',').split(',').at(-1)?.trim() || otherwise
