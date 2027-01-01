// The web page, as our server's page has it: the same Kakite, in a browser.
import '@kakite/ui/look.css'
import { Kakite } from '@kakite/ui/kakite'
import { wearSaved } from '@kakite/ui/engine/look'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

wearSaved()
document.documentElement.dataset.app = 'web'
function Web() {
  const [path, setPath] = useState(location.pathname)
  return (
    <Kakite
      path={path}
      go={(to) => {
        history.pushState(null, '', to)
        setPath(to)
      }}
    />
  )
}
createRoot(document.getElementById('page')!).render(<Web />)
