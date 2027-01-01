import { newestMac } from '@kakite/server/mac-app'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { MAC_DOWNLOAD } from '@kakite/core/device/mac-app'
import { ArrowRight } from 'lucide-react'
import { Out } from '../../out.tsx'

export const metadata: Metadata = { title: 'Open Kakite' }
export const dynamic = 'force-dynamic'

export default async function Page() {
  if (!(await newestMac())) redirect('/get')
  return (
    <Out beside={<Disk />}>
      <h1>Open it, and drag the hand across.</h1>
      <ol className="steps">
        <li>Then open Kakite from your Applications.</li>
        <li>Your Mac asks once if you want to. Press Open.</li>
      </ol>
      <a className="btn plain big" href={MAC_DOWNLOAD} download>
        It didn’t download
      </a>
    </Out>
  )
}

/** The very window that opens. Its measures and its arrow are in apps/desktop/electron-builder.give.yml. */
const Disk = () => (
  <div
    className="disk"
    role="img"
    aria-label="A window with the Kakite hand on the left, an arrow, and the Applications folder on the right"
  >
    <p className="bar">
      <u />
      <u />
      <u />
      Kakite
    </p>
    <div className="drags">
      <span>
        <img src="/get/kakite.png" alt="" />
        Kakite
      </span>
      <ArrowRight size={42} aria-hidden />
      <span>
        <img src="/get/applications.svg" alt="" />
        Applications
      </span>
      <img className="goes" src="/get/kakite.png" alt="" />
    </div>
  </div>
)
