import 'server-only'
import type { Pool } from './ledger'

const REQUIRED = ['SIGN_SPEAK_KEY_PUBLIC', 'SIGN_SPEAK_KEY_JUDGE', 'JUDGE_CODE', 'OPENAI_KEY_APP', 'DATA_DIR'] as const

const isDev = process.env.NODE_ENV === 'development'
const KEY_FOR: Record<Pool, string> = {
  public: 'SIGN_SPEAK_KEY_PUBLIC',
  judge: 'SIGN_SPEAK_KEY_JUDGE',
  ours: isDev ? 'SIGN_SPEAK_KEY_DEV' : 'SIGN_SPEAK_KEY_PUBLIC',
}

export function signSpeakKey(pool: Pool) {
  const key = process.env[KEY_FOR[pool]]
  if (!key) throw new Error(`${KEY_FOR[pool]} isn't set`)
  return key
}

// Our own name on purpose: the library would quietly pick up any `OPENAI_API_KEY` lying around.
export function openAiKey() {
  const key = process.env.OPENAI_KEY_APP
  if (!key) throw new Error('no OpenAI key')
  return key
}

/** Makes the connections to other apps. Without it none are offered. */
export const composioKey = () => process.env.COMPOSIO_API_KEY

export const missingEnv = () => REQUIRED.filter((name) => !process.env[name])

export const dataDir = () => process.env.DATA_DIR ?? '.data'
