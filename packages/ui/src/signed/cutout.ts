// Puts a signer straight into the page. Each picture holds the colour on top and the see-through mask below;
// the raw picture is never shown, because the colour outside the mask is only filler.

const VERTEX = `attribute vec2 corner; varying vec2 at;
void main() { at = vec2(corner.x * .5 + .5, .5 - corner.y * .5); gl_Position = vec4(corner, 0., 1.); }`

const FRAGMENT = `precision mediump float; varying vec2 at; uniform sampler2D before; uniform sampler2D after; uniform float blend;
vec4 cut(sampler2D film) {
  vec3 colour = texture2D(film, vec2(at.x, min(at.y * .5, .4993))).rgb;
  float seen = smoothstep(.06, .94, texture2D(film, vec2(at.x, max(.5 + at.y * .5, .5007))).r);
  return vec4(colour * seen, seen);
}
void main() { gl_FragColor = mix(cut(before), cut(after), blend); }`

const BLEND_MS = 160

export type Cutout = {
  /** Signs one film at its own speed. Answers "refused" where the browser won't let films start by themselves. */
  play: (film: string, options?: { signal?: AbortSignal; onProgress?: (part: number) => void }) => Promise<'done' | 'refused'>
  /** Stands and breathes until the next film. */
  rest: (loop: string) => void
  /** Fetches a film ahead, so it starts at once. */
  prepare: (film: string) => void
  pause: () => void
  destroy: () => void
}

const build = (gl: WebGLRenderingContext) => {
  const program = gl.createProgram()
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)
    if (!shader) return undefined
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'corner')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const textures = [gl.createTexture(), gl.createTexture()] as const
  textures.forEach((texture, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3))
  })
  gl.uniform1i(gl.getUniformLocation(program, 'before'), 0)
  gl.uniform1i(gl.getUniformLocation(program, 'after'), 1)
  return gl.getUniformLocation(program, 'blend')
}

/** Undefined where the browser can't draw it. The still picture stays then. While it moves, the host has data-moving. */
export function createCutout(host: HTMLElement): Cutout | undefined {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width: 700, height: 720 })
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  const blend = gl && build(gl)
  if (!gl || !blend) return undefined
  // The films play in here, out of sight. Some phones won't play one that isn't on the page.
  const shelf = document.createElement('div')
  host.append(canvas, shelf)
  canvas.addEventListener('webglcontextlost', () => delete host.dataset['moving'])

  const films = new Map<string, HTMLVideoElement>()
  let now: HTMLVideoElement | undefined
  let last: HTMLVideoElement | undefined
  let blendFrom = 0
  let frame = 0
  let onProgress: ((part: number) => void) | undefined

  const get = (src: string, loop: boolean) => {
    const known = films.get(src)
    if (known) return known
    const film = document.createElement('video')
    Object.assign(film, { muted: true, playsInline: true, loop, preload: 'auto', src })
    film.setAttribute('aria-hidden', 'true')
    film.tabIndex = -1
    shelf.append(film)
    films.set(src, film)
    return film
  }

  const upload = (unit: number, film: HTMLVideoElement) => {
    if (film.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return false
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, film)
    return true
  }

  const draw = (time: number) => {
    frame = requestAnimationFrame(draw)
    if (!now || !upload(1, now)) return
    if (last) upload(0, last)
    blendFrom ||= time
    const part = last ? Math.min(1, (time - blendFrom) / BLEND_MS) : 1
    gl.uniform1f(blend, part)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    host.dataset['moving'] = ''
    if (part === 1 && last) {
      last.pause()
      last = undefined
    }
    if (now.duration) onProgress?.(now.currentTime / now.duration)
  }

  const change = (film: HTMLVideoElement) => {
    if (last && last !== film) last.pause()
    last = now === film ? undefined : now
    now = film
    blendFrom = 0
    if (!frame) frame = requestAnimationFrame(draw)
  }

  // Starting takes a moment. If something else was asked for meanwhile, this one steps back.
  let asked = 0
  const start = async (film: HTMLVideoElement) => {
    const mine = ++asked
    film.currentTime = 0
    await film.play()
    if (mine === asked) change(film)
    else if (film !== now) film.pause()
  }

  return {
    play: async (src, { signal, onProgress: tell } = {}) => {
      const film = get(src, false)
      try {
        await start(film)
      } catch {
        return 'refused'
      }
      if (signal?.aborted || film !== now) return 'done'
      onProgress = tell
      await new Promise<void>((done) => {
        film.addEventListener('ended', () => done(), { once: true })
        signal?.addEventListener('abort', () => done(), { once: true })
      })
      if (onProgress === tell) onProgress = undefined
      return 'done'
    },
    rest: (loop) => {
      const film = get(loop, true)
      if (film !== now || film.paused) void start(film).catch(() => {})
    },
    prepare: (src) => void get(src, false),
    pause: () => {
      asked++
      cancelAnimationFrame(frame)
      frame = 0
      for (const film of films.values()) film.pause()
    },
    destroy: () => {
      asked++
      cancelAnimationFrame(frame)
      for (const film of films.values()) {
        film.pause()
        film.removeAttribute('src')
        film.load()
        film.remove()
      }
      films.clear()
      canvas.remove()
      shelf.remove()
      delete host.dataset['moving']
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
