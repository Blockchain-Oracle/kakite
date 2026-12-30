// What a page needs before anything else is loaded: a part of the look, and somebody who holds what they do that early.
export type Look = { theme: 'light' | 'dark' | 'device'; letters: 'normal' | 'bigger'; still: boolean }
export const USUAL_LOOK: Look = { theme: 'device', letters: 'normal', still: false }
export const LOOK_NAME = 'kakite-look'

/** Runs before the page is drawn, so a dark room never gets a white flash. */
export const LOOK_BEFORE_DRAWING = `try{const l=JSON.parse(localStorage.getItem('${LOOK_NAME}')??'{}'),d=document.documentElement.dataset;if(l.theme&&l.theme!=='device')d.theme=l.theme;if(l.letters)d.letters=l.letters;if(l.still)d.still=''}catch{}`

export const HELD = 'kakiteEarly'
/** Runs before the page is drawn, and `early.ts` goes on from there. A link needs no help, and neither does the button that sends a form. Pressing the same thing again because nothing happened counts once. */
export const HOLD_WHAT_COMES_EARLY = `(()=>{const e=window.${HELD}={did:[]},h=o=>{if(e.did.at(-1)!==o)e.did.push(o)},s=v=>{v.preventDefault();h(v.target)},c=v=>{const b=v.target.closest&&v.target.closest('button');if(b&&!(b.form&&b.type==='submit'))h(b)};addEventListener('submit',s,true);addEventListener('click',c,true);e.stop=()=>{removeEventListener('submit',s,true);removeEventListener('click',c,true)}})()`
