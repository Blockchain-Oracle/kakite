'use client'
import { MAC_DOWNLOAD, OLDEST_MAC } from '@kakite/core/device/mac-app'
import { ChevronRight, Download } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Out, Signer } from '../out.tsx'
import { lookCloser, type Which } from '@kakite/ui/engine/which-computer'

const MEGABYTE = 1_000_000
const NEEDS = `macOS ${OLDEST_MAC.big}.${OLDEST_MAC.small}`
/** What it can't do in a browser. Said once, in the same words everywhere. */
const LESS = 'everything except typing into your other apps'

type Says = { title: string; fine: string; isIntel?: boolean }
const HERE: Record<Exclude<Which, 'mac'>, Says> = {
  'mac-intel': {
    title: 'On this computer, I live in your browser.',
    fine: `The app is for Macs with an M chip. Here you get ${LESS}.`,
    isIntel: true,
  },
  'mac-old': {
    title: `The app needs ${NEEDS} or newer.`,
    fine: `This Mac has an older one. You can update it in System Settings, under General. Until then, here in your browser you get ${LESS}.`,
  },
  windows: {
    title: 'On this computer, I live in your browser.',
    fine: `The Windows app isn’t ready yet. Here you get ${LESS}.`,
  },
  phone: { title: 'On this phone, I live in your browser.', fine: 'The apps for iPhone and Android aren’t ready yet.' },
  other: {
    title: 'On this computer, I live in your browser.',
    fine: `The app is for Macs with an M chip. Here you get ${LESS}.`,
  },
}
const NOT_HERE: Says = {
  title: 'The Mac app isn’t ready to download yet.',
  fine: `Until it is, you get ${LESS} in your browser.`,
}

/** `bytes` is how big the download is. Without it there's nothing to download, and the page says so. */
export function Get({ bytes, first }: { bytes: number | undefined; first: Which }) {
  const [which, setWhich] = useState(first)
  useEffect(() => {
    let isOpen = true
    void lookCloser(first).then((it) => {
      if (isOpen) setWhich(it)
    })
    return () => {
      isOpen = false
    }
  }, [first])
  if (which === 'mac' && bytes) return <ForMac bytes={bytes} />
  const { title, fine, isIntel } = which === 'mac' ? NOT_HERE : HERE[which]
  return (
    <Out beside={<Signer />}>
      <h1>{title}</h1>
      <Link className="btn big" href="/home">
        Open Kakite here
      </Link>
      <p className="fine">{fine}</p>
      {/* A browser can be wrong about the chip. */}
      {isIntel && bytes && (
        <p className="fine">
          <button type="button" className="link" onClick={() => setWhich('mac')}>
            This Mac has an M chip
          </button>
        </p>
      )}
    </Out>
  )
}

function ForMac({ bytes }: { bytes: number }) {
  const { push } = useRouter()
  return (
    <Out beside={<Signer />}>
      <h1>Get Kakite</h1>
      {/* The browser keeps the page and downloads beside it, so the next page can show what to press. */}
      <a className="btn big" href={MAC_DOWNLOAD} download onClick={() => push('/get/next')}>
        <Download size={21} aria-hidden />
        Download for this Mac
      </a>
      <p className="fine">
        For an M chip and {NEEDS} or newer. {Math.round(bytes / MEGABYTE)} MB.
      </p>
      <div className="list">
        <Link className="item" href="/home">
          <span className="mark">
            <img src="/get/chrome.svg" alt="" />
          </span>
          <span>
            <b>In your browser</b>
            <small>Nothing to install</small>
          </span>
          <ChevronRight size={20} aria-hidden />
        </Link>
        <p className="item later">
          <span className="logos">
            {['windows', 'apple', 'android'].map((one) => (
              <span className="mark" key={one}>
                <img src={`/get/${one}.svg`} alt="" />
              </span>
            ))}
          </span>
          <span>Windows, iPhone and Android aren’t ready yet.</span>
        </p>
      </div>
    </Out>
  )
}
