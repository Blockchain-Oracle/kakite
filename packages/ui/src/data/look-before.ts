// The part of the look that a page needs before anything else is loaded.
export type Look = { theme: 'light' | 'dark' | 'device'; letters: 'normal' | 'bigger'; still: boolean }
export const USUAL_LOOK: Look = { theme: 'device', letters: 'normal', still: false }
export const LOOK_NAME = 'kakite-look'

/** Runs before the page is drawn, so a dark room never gets a white flash. */
export const LOOK_BEFORE_DRAWING = `try{const l=JSON.parse(localStorage.getItem('${LOOK_NAME}')??'{}'),d=document.documentElement.dataset;if(l.theme&&l.theme!=='device')d.theme=l.theme;if(l.letters)d.letters=l.letters;if(l.still)d.still=''}catch{}`
