import { Text } from 'react-email'
import { Letter, Line } from './letter.tsx'

export const codeSubject = (code: string) => `${code} is your Kakite code`

export const CodeEmail = ({ code, minutes }: { code: string; minutes: number }) => (
  <Letter preview={`Type ${code} in Kakite to sign in.`} title="Here’s your code.">
    <Text
      style={{
        margin: '20px 0',
        padding: '18px 0',
        borderRadius: 16,
        backgroundColor: '#d5f53b',
        textAlign: 'center',
        fontSize: 38,
        fontWeight: 700,
        lineHeight: 1.1,
        letterSpacing: '0.2em',
      }}
    >
      {code}
    </Text>
    <Line>Type it in Kakite. It works for {minutes} minutes.</Line>
    <Line soft>Didn’t ask for this? Then somebody typed your email by mistake. Nothing happens without the code.</Line>
  </Letter>
)
