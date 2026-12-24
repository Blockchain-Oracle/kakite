import 'server-only'

const REQUIRED = [
  'SIGN_SPEAK_KEY_PUBLIC',
  'SIGN_SPEAK_KEY_JUDGE',
  'OPENAI_API_KEY',
  'DATA_DIR',
] as const

export const missingEnv = () => REQUIRED.filter((name) => !process.env[name])

export const dataDir = () => process.env.DATA_DIR ?? '.data'
