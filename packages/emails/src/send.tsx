import { render } from 'react-email'
import { Resend } from 'resend'
import type { ReactElement } from 'react'

export type Mail = { to: string; subject: string; letter: ReactElement }

export async function send({ key, from }: { key: string; from: string }, { to, subject, letter }: Mail) {
  const { error } = await new Resend(key).emails.send({
    from,
    to,
    subject,
    html: await render(letter),
    text: await render(letter, { plainText: true }),
  })
  if (error) throw Object.assign(new Error(error.message), { name: 'Resend', code: error.name })
}
