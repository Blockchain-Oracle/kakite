import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { isLanguage, wordsFor } from '@app/core/i18n'
import { Intro } from '@app/ui/components/intro'
import './main.css'

const system = navigator.language.slice(0, 2)
const language = isLanguage(system) ? system : 'en'
document.documentElement.lang = language
const { home } = wordsFor(language)

const root = document.querySelector('#root')
if (!root) throw new Error('missing #root')
createRoot(root).render(
  <StrictMode>
    <main className="p-10">
      <Intro name={PRODUCT_NAME} title={home.title} body={home.body} status={home.status} />
    </main>
  </StrictMode>,
)
