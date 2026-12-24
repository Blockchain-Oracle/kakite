import 'server-only'

// Our proxy appends the address it saw, so only the last entry can be trusted.
export const visitorAddress = (headers: Headers) =>
  headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || null
