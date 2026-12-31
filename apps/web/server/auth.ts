import { openAuth } from '@kakite/server/people'
import { sendCode } from './mail.tsx'
import { writeDown } from './trouble.ts'

export const auth = () =>
  openAuth({
    sendCode: async (to, code) => {
      try {
        await sendCode(to, code)
      } catch (error) {
        await writeDown('resend', error)
        throw error
      }
    },
  })
