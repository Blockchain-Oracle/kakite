import { Letter, Line } from './letter.tsx'

export const troubleSubject = (part: string) => `Kakite: something broke in ${part}`

/** For whoever runs Kakite. A part and a code, never anybody's words. */
export const TroubleEmail = ({ part, code, page }: { part: string; code: string; page: string }) => (
  <Letter preview={`${part}: ${code}`} title={`Something broke in ${part}.`}>
    <Line>{code}</Line>
    <Line soft>You hear about the same trouble once a day at most. How often, and since when: {page}</Line>
  </Letter>
)
