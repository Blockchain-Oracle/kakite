// Locks what nobody may read in our database: the keys to apps that somebody added themselves. Without the secret, which only the server has, a copy of the database opens none of them.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { env } from './env.ts'

const WAY = 'aes-256-gcm',
  IV_BYTES = 12,
  TAG_BYTES = 16
const secret = () => Buffer.from(hkdfSync('sha256', env.keySecret, '', 'keys to apps', 32))

/** `of` is whose it is. Put on another row, it doesn't open. */
export function seal(words: string, of: string) {
  const iv = randomBytes(IV_BYTES),
    lock = createCipheriv(WAY, secret(), iv, { authTagLength: TAG_BYTES }).setAAD(Buffer.from(of))
  return Buffer.concat([iv, lock.update(words, 'utf8'), lock.final(), lock.getAuthTag()]).toString('base64url')
}
export function unseal(sealed: string, of: string) {
  const all = Buffer.from(sealed, 'base64url'),
    key = createDecipheriv(WAY, secret(), all.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES })
      .setAAD(Buffer.from(of))
      .setAuthTag(all.subarray(-TAG_BYTES))
  return Buffer.concat([key.update(all.subarray(IV_BYTES, -TAG_BYTES)), key.final()]).toString('utf8')
}
