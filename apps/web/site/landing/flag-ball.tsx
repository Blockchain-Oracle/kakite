'use client'

// A ball of flags you can roll any way, with no first and no last. Adapted from React Bits' Infinite Menu
// (MIT + Commons Clause, Copyright (c) 2026 David Haz): typed, light only, whole ball in view, and it can be
// told which flag to turn to. Kept as part of this product, not as a component to hand on.

import { useEffect, useEffectEvent, useRef } from 'react'

const VERTEX = `#version 300 es
in vec2 aCorner;
in vec4 aTile;
uniform vec4 uOrientation;
uniform mat4 uProjection;
uniform float uCamera;
uniform float uRadius;
uniform float uTileRadius;
uniform vec4 uSpin;
out vec2 vUv;
out float vFront;
out float vItem;
vec3 rotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec3 center = rotate(uOrientation, aTile.xyz);
  vec3 reference = abs(center.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 tangent = normalize(cross(reference, center));
  vec3 bitangent = cross(center, tangent);
  float front = max(center.z, 0.0);
  float nearest = smoothstep(0.96, 0.999, center.z);
  vec3 offset = (tangent * aCorner.x + bitangent * aCorner.y) * uTileRadius * mix(0.62, 1.0, front) * mix(1.0, 1.3, nearest);
  vec3 motion = cross(uSpin.xyz, center);
  float sweep = length(motion);
  if (sweep > 0.0001) {
    vec3 direction = motion / sweep;
    offset += direction * dot(offset, direction) * min(0.9, uSpin.w * 0.07) * sweep;
  }
  vec3 world = normalize(center * uRadius + offset) * uRadius * (1.0 + 0.02 * nearest);
  gl_Position = uProjection * vec4(world.xy, world.z - uCamera, 1.0);
  vUv = aCorner;
  vFront = center.z;
  vItem = aTile.w;
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
uniform float uCells;
uniform float uReveal;
uniform vec3 uAir;
in vec2 vUv;
in float vFront;
in float vItem;
out vec4 outColor;
void main() {
  float d = length(vUv) - 1.0;
  float aa = max(fwidth(d), 0.0001);
  float alpha = (1.0 - smoothstep(-aa, aa, d)) * smoothstep(0.02, 0.3, vFront) * uReveal;
  if (alpha < 0.002) discard;
  vec2 cell = vec2(mod(vItem, uCells), floor(vItem / uCells));
  vec4 flag = texture(uAtlas, (cell + vec2(vUv.x, -vUv.y) * 0.496 + 0.5) / uCells);
  vec3 color = mix(vec3(1.0), flag.rgb, flag.a);
  color = mix(color, uAir, 0.62 * (1.0 - smoothstep(0.2, 0.96, vFront)));
  outColor = vec4(color * alpha, alpha);
}`

type Vec = readonly [number, number, number]
type Quat = readonly [number, number, number, number]

const GRID = 12
const RADIUS = 2
const FOV = (30 * Math.PI) / 180
const FRONT: Vec = [0, 0, 1]
const COUNT = 76
const TILE_SIZE = 0.72
/** The flag in front, as a share of half the ball's box. */
const FRONT_SIZE = 0.183
const INERTIA = 0.6

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const normalize = ([x, y, z]: Vec): Vec => {
  const length = Math.hypot(x, y, z) || 1
  return [x / length, y / length, z / length]
}
const multiply = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]
const about = (axis: Vec, angle: number): Quat => {
  const s = Math.sin(angle / 2)
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]
}
const unit = (q: Quat): Quat => {
  const length = Math.hypot(...q) || 1
  return [q[0] / length, q[1] / length, q[2] / length, q[3] / length]
}
const rotate = (q: Quat, v: Vec): Vec => {
  const axis: Vec = [q[0], q[1], q[2]]
  const [tx, ty, tz] = cross(axis, v)
  const t: Vec = [tx * 2, ty * 2, tz * 2]
  const u = cross(axis, t)
  return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]]
}

/** Points spread evenly over a ball. */
const TILES: readonly Vec[] = Array.from({ length: COUNT }, (_, i) => {
  const golden = Math.PI * (3 - Math.sqrt(5))
  const y = 1 - (2 * (i + 0.5)) / COUNT
  const ring = Math.sqrt(1 - y * y)
  return [Math.cos(golden * i) * ring, y, Math.sin(golden * i) * ring]
})
const TILE_RADIUS = 0.5 * RADIUS * Math.sqrt((4 * Math.PI) / COUNT) * TILE_SIZE

/** Gives every place on the ball a flag, never the same one twice among neighbours. */
function dealt(items: number) {
  const usage = Array.from({ length: items }, () => 0)
  const assign: number[] = []
  TILES.forEach((tile, i) => {
    const near = TILES.map((other, j) => [j === i ? -2 : dot(tile, other), assign[j]] as const)
      .toSorted((a, b) => b[0] - a[0])
      .slice(0, 6)
      .map(([, item]) => item)
    let pick = -1
    for (let k = 0; k < items; k++) {
      const candidate = (i + k) % items
      if (!near.includes(candidate) && (pick < 0 || (usage[candidate] ?? 0) < (usage[pick] ?? 0))) pick = candidate
    }
    if (pick < 0) pick = i % items
    assign.push(pick)
    usage[pick] = (usage[pick] ?? 0) + 1
  })
  return assign
}

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type)
  if (!shader) return undefined
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : undefined
}

export type Ball = {
  /** Rolls to the nearest place that carries this flag. */
  turnTo: (item: number) => void
  /** Rolls on to the flag beside the one in front. */
  roll: () => void
}

/** Undefined where the browser can't draw it. */
function createBall(root: HTMLElement, flags: readonly string[], air: Vec, told: { onFront: (item: number) => void; onHeld: () => void }) {
  const canvas = document.createElement('canvas')
  canvas.className = 'absolute inset-0 size-full cursor-grab touch-pan-y active:cursor-grabbing'
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true })
  const vertex = gl && compile(gl, gl.VERTEX_SHADER, VERTEX)
  const fragment = gl && compile(gl, gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl?.createProgram()
  if (!gl || !vertex || !fragment || !program) return undefined
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined
  gl.useProgram(program)
  root.append(canvas)
  const at = (name: string) => gl.getUniformLocation(program, name)
  const uniforms = { orientation: at('uOrientation'), projection: at('uProjection'), camera: at('uCamera'), spin: at('uSpin'), reveal: at('uReveal') }

  const corners: number[] = []
  const indices: number[] = []
  for (let y = 0; y <= GRID; y++) {
    for (let x = 0; x <= GRID; x++) {
      corners.push((x / GRID) * 2 - 1, (y / GRID) * 2 - 1)
      if (x === GRID || y === GRID) continue
      const i = y * (GRID + 1) + x
      indices.push(i, i + 1, i + GRID + 1, i + 1, i + GRID + 2, i + GRID + 1)
    }
  }
  const attribute = (name: string, size: number, data: Float32Array<ArrayBuffer>, each: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    const place = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(place)
    gl.vertexAttribPointer(place, size, gl.FLOAT, false, 0, 0)
    gl.vertexAttribDivisor(place, each)
  }
  const assign = dealt(flags.length)
  attribute('aCorner', 2, new Float32Array(corners), 0)
  attribute('aTile', 4, new Float32Array(TILES.flatMap((tile, i) => [...tile, assign[i] ?? 0])), 1)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW)

  // Every flag on one sheet, so the whole ball is drawn at once.
  const cells = Math.ceil(Math.sqrt(flags.length))
  const cell = 256
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = cells * cell
  const ink = sheet.getContext('2d')
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.uniform1i(at('uAtlas'), 0)
  gl.uniform1f(at('uCells'), cells)
  gl.uniform1f(at('uRadius'), RADIUS)
  gl.uniform1f(at('uTileRadius'), TILE_RADIUS)
  gl.uniform3f(at('uAir'), ...air)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  const drag = { active: false, id: -1, x: 0, y: 0, dx: 0, dy: 0, moved: 0, start: 0 }
  let size = { width: 1, height: 1 }
  let orientation: Quat = unit([0.08, -0.3, 0, 1])
  let axis: Vec = [0, 1, 0]
  let speed = 0
  let camera = 0
  let target = -1
  let front = 0
  let shown = -1
  let reveal = 0
  let isReady = false
  let isVisible = true
  let isAlive = true
  let frame = 0
  let last = 0

  const tileAt = (i: number) => TILES[i] ?? FRONT
  const turned = (i: number) => rotate(orientation, tileAt(i))
  /** Of all the places that pass, the one that scores highest. */
  const best = (score: (seen: Vec, i: number) => number | undefined) => {
    let found = -1
    let top = -Infinity
    for (let i = 0; i < COUNT; i++) {
      const now = score(turned(i), i)
      if (now === undefined || now <= top) continue
      top = now
      found = i
    }
    return found
  }
  const beside = (from: number, x: number, y: number) => {
    const origin = turned(from)
    return best((seen, i) => {
      const dx = seen[0] - origin[0]
      const dy = seen[1] - origin[1]
      const length = Math.hypot(dx, dy)
      const align = (dx * x + dy * y) / (length || 1)
      return i === from || seen[2] < 0 || align < 0.55 ? undefined : -length * (2.2 - align)
    })
  }

  const rest = () => RADIUS + TILE_RADIUS / (FRONT_SIZE * Math.tan(FOV / 2) * Math.min(1, size.width / size.height))

  const draw = () => {
    const f = 1 / Math.tan(FOV / 2)
    const [near, far] = [0.05, 50]
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform4f(uniforms.orientation, ...orientation)
    gl.uniformMatrix4fv(uniforms.projection, false, [(f * size.height) / size.width, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0])
    gl.uniform1f(uniforms.camera, camera)
    gl.uniform4f(uniforms.spin, ...axis, speed)
    gl.uniform1f(uniforms.reveal, reveal)
    gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0, COUNT)
  }

  const step = (now: number) => {
    frame = 0
    if (!isAlive || !isVisible) return
    const dt = last ? Math.min(0.05, (now - last) / 1_000) : 1 / 60
    last = now
    if (isReady) reveal = Math.min(1, reveal + dt / 0.5)

    if (drag.active) {
      if (drag.dx || drag.dy) {
        const angle = (Math.hypot(drag.dx, drag.dy) / Math.min(size.width, size.height)) * 2.6
        const pull = normalize([drag.dy, drag.dx, 0])
        orientation = unit(multiply(about(pull, angle), orientation))
        const blend = 1 - Math.exp(-dt * 30)
        axis = normalize([axis[0] + (pull[0] - axis[0]) * blend, axis[1] + (pull[1] - axis[1]) * blend, axis[2] * (1 - blend)])
        speed += (angle / dt - speed) * blend
        drag.dx = 0
        drag.dy = 0
      } else speed *= Math.exp(-dt * 14)
    } else {
      if (speed > 0.0005) {
        orientation = unit(multiply(about(axis, speed * dt), orientation))
        speed *= Math.exp(-dt * (6 - 5 * INERTIA))
      } else speed = 0
      const goal = target >= 0 ? target : best((seen) => seen[2])
      const current = turned(goal)
      const angle = Math.acos(clamp(dot(current, FRONT), -1, 1))
      const pull = clamp(1 - speed / 1.4, 0, 1)
      if (angle > 0.0002 && pull > 0) {
        const turn = cross(current, FRONT)
        if (Math.hypot(...turn) > 1e-6) orientation = unit(multiply(about(normalize(turn), angle * (1 - Math.exp(-dt * 7)) * pull), orientation))
      } else if (speed === 0) target = -1
      front = goal
    }

    const away = Math.acos(clamp(turned(front)[2], -1, 1))
    const isMoving = drag.active || speed > 0.08 || away > 0.004
    // The words can change a moment before the ball has quite stopped.
    if (!drag.active && speed < 0.3 && away < 0.09 && front !== shown) {
      shown = front
      told.onFront(assign[front] ?? 0)
    }
    const wanted = rest() + clamp(drag.active ? 1 : speed / 2.2, 0, 1) * 0.5 + (1 - reveal) * 1.6
    camera = camera ? camera + (wanted - camera) * (1 - Math.exp(-dt * 5)) : wanted + 1
    draw()
    if (isMoving || Math.abs(wanted - camera) > 0.001 || reveal < 1) frame = requestAnimationFrame(step)
    else last = 0
  }
  const wake = () => {
    if (isAlive && isVisible) frame ||= requestAnimationFrame(step)
  }
  const goTo = (i: number) => {
    if (i < 0) return
    target = i
    speed = 0
    wake()
  }

  const under = (clientX: number, clientY: number) => {
    const box = canvas.getBoundingClientRect()
    const span = Math.tan(FOV / 2)
    const x = (((clientX - box.left) / box.width) * 2 - 1) * (box.width / box.height)
    const y = 1 - ((clientY - box.top) / box.height) * 2
    return best((seen) => {
      if (seen[2] < 0.2) return undefined
      const depth = (camera - seen[2] * RADIUS) * span
      const off = Math.hypot((seen[0] * RADIUS) / depth - x, (seen[1] * RADIUS) / depth - y)
      return off < (TILE_RADIUS * (0.62 + 0.38 * seen[2])) / depth ? -off : undefined
    })
  }

  const down = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    Object.assign(drag, { active: true, id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: 0, start: performance.now() })
    target = -1
    told.onHeld()
    wake()
  }
  const move = (event: PointerEvent) => {
    if (!drag.active || event.pointerId !== drag.id) return
    drag.dx += event.clientX - drag.x
    drag.dy += event.clientY - drag.y
    drag.moved += Math.hypot(event.clientX - drag.x, event.clientY - drag.y)
    drag.x = event.clientX
    drag.y = event.clientY
    wake()
  }
  const up = (event: PointerEvent) => {
    if (!drag.active || event.pointerId !== drag.id) return
    drag.active = false
    if (drag.moved < 6 && performance.now() - drag.start < 450) goTo(under(event.clientX, event.clientY))
    wake()
  }
  const listening = new AbortController()
  const { signal } = listening
  canvas.addEventListener('pointerdown', down, { signal })
  canvas.addEventListener('pointermove', move, { signal })
  canvas.addEventListener('pointerup', up, { signal })
  canvas.addEventListener('pointercancel', up, { signal })

  const resized = new ResizeObserver(() => {
    const sharp = Math.min(devicePixelRatio || 1, 2)
    size = { width: Math.max(1, root.clientWidth), height: Math.max(1, root.clientHeight) }
    canvas.width = Math.round(size.width * sharp)
    canvas.height = Math.round(size.height * sharp)
    wake()
  })
  resized.observe(root)
  const seen = new IntersectionObserver((entries) => {
    isVisible = entries.at(-1)?.isIntersecting ?? false
    last = 0
    wake()
  })
  seen.observe(root)

  void Promise.all(
    flags.map(async (src, i) => {
      const image = new Image(cell, cell)
      image.src = src
      await image.decode()
      ink?.drawImage(image, (i % cells) * cell, Math.floor(i / cells) * cell, cell, cell)
    }),
  )
    .catch(() => {})
    .then(() => {
      if (!isAlive) return
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
      gl.generateMipmap(gl.TEXTURE_2D)
      isReady = true
      goTo(best((spot, i) => (assign[i] === 0 ? spot[2] : undefined)))
    })

  return {
    turnTo: (item: number) => {
      if (assign[target >= 0 ? target : front] !== item) goTo(best((seenAt, i) => (assign[i] === item ? seenAt[2] : undefined)))
    },
    roll: () => goTo(beside(target >= 0 ? target : front, 1, 0.12)),
    destroy: () => {
      isAlive = false
      cancelAnimationFrame(frame)
      listening.abort()
      resized.disconnect()
      seen.disconnect()
      canvas.remove()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

type FlagBallProps = {
  /** Pictures of the flags. Keep the same list between renders. */
  flags: readonly string[]
  /** The colour far flags fade towards, from 0 to 1. */
  air: Vec
  onFront: (item: number) => void
  onHeld: () => void
  onReady: (ball: Ball | null | undefined) => void
  className?: string
}

export function FlagBall({ flags, air, onFront, onHeld, onReady, className = '' }: FlagBallProps) {
  const root = useRef<HTMLDivElement>(null)
  const front = useEffectEvent(onFront)
  const held = useEffectEvent(onHeld)
  const ready = useEffectEvent(onReady)
  const make = useEffectEvent(() => (root.current ? createBall(root.current, flags, air, { onFront: (item) => front(item), onHeld: () => held() }) : undefined))

  useEffect(() => {
    const ball = make()
    ready(ball ?? null)
    return () => {
      ready(undefined)
      ball?.destroy()
    }
  }, [])

  // A drag throws it, and a press on a flag brings that one round. The menu under it does the same from a keyboard.
  return <div ref={root} aria-hidden className={`relative ${className}`} />
}
