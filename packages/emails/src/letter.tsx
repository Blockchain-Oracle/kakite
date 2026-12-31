import { Body, Container, Head, Heading, Html, Preview, Text } from 'react-email'
import type { ReactNode } from 'react'

const FONT = '"Google Sans Flex", -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
const INK = '#14151a',
  SOFT = '#5d6270'

/** One column, no pictures: Outlook breaks anything cleverer. */
export function Letter({ preview, title, children }: { preview: string; title: string; children: ReactNode }) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ margin: 0, backgroundColor: '#ffffff', fontFamily: FONT, color: INK }}>
        <Container style={{ maxWidth: 480, padding: '40px 24px' }}>
          <Text style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Kakite</Text>
          <Heading style={{ margin: '28px 0 8px', fontSize: 28, lineHeight: 1.15, letterSpacing: '-0.03em' }}>
            {title}
          </Heading>
          {children}
        </Container>
      </Body>
    </Html>
  )
}

export const Line = ({ soft = false, children }: { soft?: boolean; children: ReactNode }) => (
  <Text style={{ margin: '0 0 12px', fontSize: 17, lineHeight: 1.45, color: soft ? SOFT : INK }}>{children}</Text>
)
