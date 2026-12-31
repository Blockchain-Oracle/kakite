// The one email everybody gets when they join: that they're on the list, when they'll hear from us, and somebody who thanks them in American Sign Language.
import { Body, Container, Head, Heading, Html, Img, Link, Preview, Text, render } from 'react-email'

// The picture is a small piece of the page itself, so the email wears the page's own colours.
const SEA = '#d3e0dc',
  INK = '#12191a',
  QUIET = '#40504e',
  PAPER = '#f0f5f2',
  SANS = 'SN, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

/** `site` is where the letters and pictures are fetched from. `off` takes this person off the list. */
export function Joined({ site, off }: { site: string; off: string }) {
  return (
    <Html lang="en">
      <Head>
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="color-scheme" content="light only" />
        <meta name="supported-color-schemes" content="light only" />
        {/* React Email's own Font doesn't take one file for every weight */}
        <style>{`@font-face{font-family:SN;src:url(${site}/app/a/sn.woff2) format("woff2");font-weight:200 900}@media(max-width:480px){.big{font-size:41px!important}.when{font-size:18px!important;margin-bottom:28px!important}}`}</style>
      </Head>
      <Preview>I’ll email you the day Kakite is ready.</Preview>
      <Body
        style={{
          margin: 0,
          padding: '14px 8px 40px',
          backgroundColor: PAPER,
          fontFamily: SANS,
          color: INK,
          textAlign: 'center',
        }}
      >
        <Container style={{ width: '100%', maxWidth: 600, paddingTop: 34, backgroundColor: SEA, borderRadius: 36 }}>
          <Link
            href={site}
            style={{
              color: INK,
              textDecoration: 'none',
              fontFamily: SANS,
              fontSize: 23,
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            <Img
              src={`${site}/mail/kakite.png`}
              alt=""
              width={36}
              height={36}
              style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 11, borderRadius: 10 }}
            />
            Kakite
          </Link>
          <Heading
            className="big"
            style={{
              margin: '38px 0 0',
              fontFamily: SANS,
              fontSize: 63,
              lineHeight: 1,
              fontWeight: 700,
              letterSpacing: '-0.045em',
              color: INK,
            }}
          >
            You’re on the list.
          </Heading>
          <Text
            className="when"
            style={{
              margin: '16px 0 36px',
              fontFamily: SANS,
              fontSize: 22,
              lineHeight: 1.3,
              fontWeight: 500,
              color: QUIET,
            }}
          >
            I’ll email you the day Kakite is ready.
          </Text>
          <Link href={site}>
            <Img
              src={`${site}/mail/thank-you.gif`}
              alt="Somebody signs “Thank you very much.” in American Sign Language, and Kakite writes it into a letter to you."
              width={600}
              style={{
                width: '100%',
                height: 'auto',
                borderRadius: '0 0 36px 36px',
                fontFamily: SANS,
                fontSize: 19,
                lineHeight: 1.4,
                color: QUIET,
              }}
            />
          </Link>
        </Container>
        <Text style={{ margin: '22px 0 0', fontFamily: SANS, fontSize: 15, lineHeight: 1.5, color: QUIET }}>
          <Link href={site} style={{ color: QUIET }}>
            {new URL(site).host}
          </Link>{' '}
          &nbsp;·&nbsp;{' '}
          <Link href={off} style={{ color: QUIET, textDecoration: 'underline' }}>
            Take me off the list
          </Link>
        </Text>
      </Body>
    </Html>
  )
}

export async function letter(site: string, off: string) {
  const it = <Joined site={site} off={off} />
  return { subject: 'You’re on the list', html: await render(it), text: await render(it, { plainText: true }) }
}
