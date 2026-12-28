// Runs once, when the web program starts.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') await import('./server/clocks.ts')
}
