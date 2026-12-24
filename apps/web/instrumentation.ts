export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { missingEnv } = await import('./server/env')
  const missing = missingEnv()
  if (missing.length > 0) console.warn(`missing settings: ${missing.join(', ')}`)
}
