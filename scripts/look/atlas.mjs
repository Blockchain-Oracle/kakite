// The picture book of the prototype: every step, everything you can sign, press, open or have go wrong there, on the Mac and on the web.
// usage: pnpm atlas [step …]     It lands in context/design/atlas/: a page of words and sizes, and one sheet of pictures, for each step.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { PROTOTYPE, openChrome, openPrototype, sleep } from './browser.mjs'
import { see } from './see.mjs'

const STEPS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '9b', '10', '11', '12', '13', '14', '15', '16', '17'],
  AT_ONCE = 5,
  SETTLES = 4500
const BOOK = resolve(import.meta.dirname, '../../context/design/atlas'),
  size = { width: 1280, height: 800 }
const steps = process.argv.slice(2).length ? process.argv.slice(2) : STEPS
const stopPrototype = await openPrototype(),
  chrome = await openChrome()

/** Everything its strip at the bottom offers. Read again on each platform: they don't offer the same. */
const choices = `(()=>{const buttons=(where)=>[...document.querySelectorAll(where)].filter(b=>b.checkVisibility()).map(b=>b.innerText.trim());
return [...buttons('#goto button, #gotoweb button').map(n=>({kind:'go to',name:n})),...buttons('#hands button, #yousign button').map(n=>({kind:'sign',name:n})),...buttons('#theysay button').map(n=>({kind:'they say',name:n})),...buttons('#acts button').map(n=>({kind:'press',name:n})),...[...document.querySelectorAll('#moment option')].filter(o=>o.value).map(o=>({kind:'moment',name:o.text,value:o.value})),...[...document.querySelectorAll('#whatif option')].slice(1).map(o=>({kind:'what if',name:o.text,value:o.value}))]})()`
const choose = ({ kind, name, value }) =>
  value === undefined
    ? `[...document.querySelectorAll('.try button')].find(b=>b.innerText.trim()===${JSON.stringify(name)})?.click()`
    : `(()=>{const s=document.querySelector(${JSON.stringify(kind === 'moment' ? '#moment' : '#whatif')});s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change',{bubbles:true}))})()`
const platform = (on) => `document.querySelector('[data-pick=on] button[value=${on}]')?.click()`

async function open(step, on) {
  const page = await chrome.page(`${PROTOTYPE}/step-${step}/`, size)
  await sleep(1200)
  await page.run(platform(on))
  await sleep(700)
  return page
}
async function drawStep(step) {
  const folder = join(BOOK, `step-${step}`),
    states = []
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  for (const on of ['mac', 'web']) {
    const page = await open(step, on)
    states.push({ on, kind: 'first', name: 'As it opens' }, ...(await page.run(choices)).map((one) => ({ on, ...one })))
    await page.leave()
  }
  let next = 0
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < states.length) {
        const number = next++,
          state = states[number],
          page = await open(step, state.on)
        if (state.kind !== 'first') await page.run(choose(state))
        await sleep(SETTLES)
        Object.assign(state, await see(page), { file: `${String(number).padStart(2, '0')}-${state.on}.jpg` })
        writeFileSync(join(folder, state.file), await page.picture())
        await page.leave()
      }
    }),
  )
  const look = ({ font, weight, size: letters, colour, box }) =>
    `${font} ${letters}/${weight} ${colour} at ${box.join(',')}`
  writeFileSync(
    join(BOOK, `step-${step}.md`),
    `# Step ${step}, moment by moment\n\nMade by \`pnpm atlas\` from the prototype itself. Font, size/weight, colour, place and size.\n\n${states
      .map(
        ({ on, kind, name, file, words, press }) =>
          `## ${file.slice(0, 2)} · ${on} · ${kind}: ${name}\n\n![](step-${step}/${file})\n\n**To press:** ${press.map((one) => one.name + (one.off ? ' (off)' : '')).join(' · ') || 'nothing'}\n\n${Object.entries(
            words,
          )
            .map(([word, its]) => `- ${word} — ${look(its)}`)
            .join('\n')}`,
      )
      .join('\n\n')}\n`,
  )
  execFileSync('montage', [
    '-font',
    '/System/Library/Fonts/Helvetica.ttc',
    ...states.flatMap(({ file, on, kind, name }) => [
      '-label',
      `${file.slice(0, 2)} ${on} ${kind}: ${name}`.slice(0, 62),
      join(folder, file),
    ]),
    '-tile',
    '4x',
    '-geometry',
    '560x+10+10',
    '-background',
    '#111',
    '-fill',
    'white',
    '-pointsize',
    '15',
    join(BOOK, `step-${step}.jpg`),
  ])
  console.log(`step ${step}: ${states.length} moments`)
}
mkdirSync(BOOK, { recursive: true })
for (const step of steps) await drawStep(step)
chrome.close()
stopPrototype()
process.exit(0)
