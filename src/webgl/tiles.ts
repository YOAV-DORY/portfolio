// Hand-written WebGL2 portrait, one context, three small programs:
//
// 1. Tiles: thousands of instanced tiles, each one cell of the photo. They start as drifting dust and
//    fly home with a staggered delay when flyHome() is called (the intro).
// 2. Flowmap: a 64x64 texture that remembers recent pointer motion. Every frame it fades a little and
//    the pointer paints its velocity (rg) and an intensity mask (b) into it, ping-ponging between two
//    render targets.
// 3. Photo: the portrait as one textured quad. At rest it is lightly textured (fine pixel cells, a bit
//    dimmer and desaturated) but plainly a face; where the flowmap mask is high it is sharp and its
//    UVs are pushed along the pointer's velocity, so the reveal has a liquid edge and a fading trail.
//
// resolve() runs the load-in: the mosaic gives way to the sharp photo, holds, then settles to the
// textured rest state. After that the tiles are no longer drawn. Frames are only rendered while
// something moves, on GSAP's shared ticker (the same loop as the scroll animations).
import { gsap } from '../motion/gsap'

const TILE_VERT = `#version 300 es
in vec2 aCorner;            // quad corner, -0.5..0.5
in vec2 aHome;              // tile centre in the portrait, -1..1
in vec4 aColor;             // sampled colour + alpha
in vec3 aSeed;              // random 0..1: delay, dust x, dust y
uniform float uTime;
uniform float uStart;       // time flyHome() was called; far in the future while still dust
uniform float uTile;        // tile size in portrait units
uniform vec2 uScale;        // portrait units -> clip space (keeps the portrait square)
out vec4 vColor;
out vec2 vCorner;

void main() {
  float delay = aSeed.x * 0.85;
  float p = clamp((uTime - uStart - delay) / 1.25, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - p, 3.0);
  float a = aSeed.y * 6.2831853;
  vec2 drift = vec2(sin(uTime * 0.35 + a), cos(uTime * 0.29 + aSeed.z * 6.2831853)) * 0.07;
  vec2 dust = (vec2(aSeed.y, aSeed.z) * 2.0 - 1.0) * vec2(1.25, 1.1) + drift;
  vec2 pos = mix(dust, aHome, e);
  float size = uTile * mix(0.32, 0.9, e);
  gl_Position = vec4((pos + aCorner * size) * uScale, 0.0, 1.0);
  vColor = vec4(aColor.rgb, aColor.a * mix(0.28, 1.0, e));
  vCorner = aCorner;
}`

const TILE_FRAG = `#version 300 es
precision mediump float;
in vec4 vColor;
in vec2 vCorner;
uniform float uTilesAlpha;  // 1 during the intro, 0 once the photo has taken over
out vec4 outColor;
void main() {
  float m = 1.0 - smoothstep(0.36, 0.5, max(abs(vCorner.x), abs(vCorner.y)));
  float a = vColor.a * m * uTilesAlpha;
  outColor = vec4(vColor.rgb * a, a);   // premultiplied
}`

// Full-screen-quad vertex shader shared by the flow and photo passes.
const QUAD_VERT = `#version 300 es
in vec2 aPos;               // -1..1
uniform vec2 uScale;        // (1,1) for the flowmap; the portrait scale for the photo
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos * uScale, 0.0, 1.0);
}`

const FLOW_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uPrev;
uniform vec2 uPointer;      // uv 0..1
uniform vec2 uVelocity;     // uv per frame, already scaled
uniform float uRadius;      // uv
uniform float uStrength;    // 0 when the pointer is idle or away
out vec4 outColor;
void main() {
  vec4 prev = texture(uPrev, vUv);
  // Decay towards neutral by a factor and a constant: 8-bit values would otherwise get stuck.
  vec2 vel = (prev.rg - 0.5) * 0.93;
  vel -= sign(vel) * min(abs(vel), vec2(0.002));
  float mask = max(prev.b * 0.95 - 0.004, 0.0);
  float d = distance(vUv, uPointer);
  float f = (1.0 - smoothstep(0.0, uRadius, d)) * uStrength;
  vel = clamp(vel + uVelocity * f, vec2(-0.5), vec2(0.5));
  mask = clamp(mask + f * 0.6, 0.0, 1.0);
  outColor = vec4(vel + 0.5, mask, 1.0);
}`

const PHOTO_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uPhoto;   // premultiplied
uniform sampler2D uFlow;
uniform float uSharp;       // 1 = whole photo sharp (load-in), 0 = textured rest
uniform float uPhotoAlpha;  // cross-fade from the tiles
uniform float uCells;       // rest-state cell count across the portrait
out vec4 outColor;
void main() {
  vec4 flow = texture(uFlow, vUv);
  vec2 vel = flow.rg - 0.5;
  float mask = smoothstep(0.03, 0.45, flow.b);
  float sharpAmount = max(uSharp, mask);
  vec2 warped = vUv - vel * 0.07 * mask;            // the liquid push along the pointer's path (kept small: a face, not taffy)
  vec4 sharp = texture(uPhoto, warped);
  vec4 rest = texture(uPhoto, (floor(vUv * uCells) + 0.5) / uCells);
  float l = dot(rest.rgb, vec3(0.299, 0.587, 0.114));
  rest.rgb = mix(rest.rgb, vec3(l), 0.22) * 0.86;   // a little greyer and dimmer than the sharp photo
  outColor = mix(rest, sharp, sharpAmount) * uPhotoAlpha;
}`

export type TilesOptions = {
  /** Image (or canvas) to sample. Must be square-ish; it is scaled to cols x cols cells. */
  source: CanvasImageSource & { width: number; height: number }
  cols: number
  /** Start already assembled (no dust phase). */
  assembled?: boolean
  /** Whether the source is the real photo (the liquid reveal needs one; the initials fallback is not). */
  photo?: boolean
  onFail?: () => void
}

export type Tiles = {
  flyHome(): void
  /** Mosaic -> sharp photo -> textured rest. */
  resolve(): void
  /** One slow scripted pass of the reveal across the face (touch discoverability). */
  sweep(): void
  destroy(): void
}

const FLOW_SIZE = 64

export function createTiles(canvas: HTMLCanvasElement, opts: TilesOptions): Tiles | null {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
    preserveDrawingBuffer: true, // the loop stops when idle, so the last frame must stay on screen
  })
  if (!context) return null
  const gl: WebGL2RenderingContext = context

  const tileProg = link(gl, TILE_VERT, TILE_FRAG)
  const flowProg = link(gl, QUAD_VERT, FLOW_FRAG)
  const photoProg = link(gl, QUAD_VERT, PHOTO_FRAG)
  if (!tileProg || !flowProg || !photoProg) return null

  // ---- tiles: sample the source into per-tile colour
  const n = opts.cols
  const sampler = document.createElement('canvas')
  sampler.width = sampler.height = n
  const ctx = sampler.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(opts.source, 0, 0, n, n)
  const px = ctx.getImageData(0, 0, n, n).data
  const home: number[] = []
  const color: number[] = []
  const seed: number[] = []
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      const alpha = px[i + 3]
      if (alpha < 18) continue
      home.push(((x + 0.5) / n) * 2 - 1, 1 - ((y + 0.5) / n) * 2)
      color.push(px[i], px[i + 1], px[i + 2], alpha)
      // Delay grows from the top-centre outwards, plus noise, so the face forms first.
      const dx = (x / n - 0.5) * 2
      const dy = y / n
      seed.push(Math.min(1, Math.hypot(dx, dy) * 0.55 + Math.random() * 0.45), Math.random(), Math.random())
    }
  }
  const count = home.length / 2

  const tileVao = gl.createVertexArray()
  gl.bindVertexArray(tileVao)
  const attr = (prog: WebGLProgram, name: string, data: ArrayBufferView, size: number, type: number, normalized: boolean, divisor: number) => {
    const loc = gl.getAttribLocation(prog, name)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, size, type, normalized, 0, 0)
    gl.vertexAttribDivisor(loc, divisor)
    return buf
  }
  const buffers = [
    attr(tileProg, 'aCorner', new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), 2, gl.FLOAT, false, 0),
    attr(tileProg, 'aHome', new Float32Array(home), 2, gl.FLOAT, false, 1),
    attr(tileProg, 'aColor', new Uint8Array(color), 4, gl.UNSIGNED_BYTE, true, 1),
    attr(tileProg, 'aSeed', new Float32Array(seed), 3, gl.FLOAT, false, 1),
  ]

  // ---- one quad for the flow and photo passes (both programs bind aPos to location 0)
  const quadVao = gl.createVertexArray()
  gl.bindVertexArray(quadVao)
  const quadBuf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)

  // ---- textures: the photo, and two flowmap targets
  const textures: WebGLTexture[] = []
  const texture = (w: number, h: number, data: TexImageSource | null) => {
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(w * h * 4).fill(128).map((v, i) => (i % 4 === 2 ? 0 : i % 4 === 3 ? 255 : v)))
    textures.push(t)
    return t
  }
  const liquid = opts.photo !== false
  let photoTex: WebGLTexture | null = null
  if (liquid) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    photoTex = texture(0, 0, opts.source as TexImageSource)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  }
  const flowTex = [texture(FLOW_SIZE, FLOW_SIZE, null), texture(FLOW_SIZE, FLOW_SIZE, null)]
  const flowFbo = flowTex.map((t) => {
    const fb = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    return fb
  })
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  let flowRead = 0

  const uniforms = (prog: WebGLProgram, names: string[]) => Object.fromEntries(names.map((k) => [k, gl.getUniformLocation(prog, k)]))
  const tu = uniforms(tileProg, ['uTime', 'uStart', 'uTile', 'uScale', 'uTilesAlpha'])
  const fu = uniforms(flowProg, ['uScale', 'uPrev', 'uPointer', 'uVelocity', 'uRadius', 'uStrength'])
  const pu = uniforms(photoProg, ['uScale', 'uPhoto', 'uFlow', 'uSharp', 'uPhotoAlpha', 'uCells'])
  gl.useProgram(tileProg)
  gl.uniform1f(tu.uTile, 2 / n)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0, 0, 0, 0)

  // ---- state
  const t0 = performance.now()
  const now = () => (performance.now() - t0) / 1000
  // Dust until flyHome(): a start far in the future keeps every tile at p = 0; a start far in the
  // past puts every tile home at once.
  const DUST = 1e6
  let start = opts.assembled ? -DUST : DUST
  let resolveStart = -1
  const scale = { x: 1, y: 1 }
  // pointer, in portrait uv (0..1, y up); target from input, spring-smoothed position and radius
  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, vx: 0, vy: 0, px: 0.5, py: 0.5, radius: 0.1, active: false, lastInput: -10 }
  let sweepStart = -1
  let visible = true
  let ticking = false
  let lost = false
  // Page-space box of the canvas, read on resize only: pointer handlers never read layout.
  const box = { left: 0, top: 0, size: 1 }

  // ---- size: DPR capped at 2, kept in sync by a ResizeObserver
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    const aspect = w / h
    scale.x = aspect > 1 ? 1 / aspect : 1
    scale.y = aspect > 1 ? 1 : aspect
    const r = canvas.getBoundingClientRect()
    const side = Math.min(r.width, r.height)
    box.size = side
    box.left = r.left + window.scrollX + (r.width - side) / 2
    box.top = r.top + window.scrollY + (r.height - side) / 2
    schedule()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  window.addEventListener('resize', resize)

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  })
  io.observe(canvas)

  // ---- input: mouse/pen via pointer events, touch via passive touch events (scrolling is never
  // blocked: nothing here calls preventDefault). Each event only stores a target.
  const target = (pageX: number, pageY: number) => {
    pointer.tx = (pageX - box.left) / box.size
    pointer.ty = 1 - (pageY - box.top) / box.size
    const inside = pointer.tx > -0.1 && pointer.tx < 1.1 && pointer.ty > -0.1 && pointer.ty < 1.1
    if (inside && !pointer.active) {
      pointer.x = pointer.px = pointer.tx
      pointer.y = pointer.py = pointer.ty
    }
    pointer.active = inside
    if (inside) pointer.lastInput = now()
    schedule()
  }
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') target(e.pageX, e.pageY)
  }
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0]
    if (t) target(t.pageX, t.pageY)
  }
  const onLeave = () => {
    pointer.active = false
    schedule()
  }
  if (liquid) {
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('touchmove', onTouch, { passive: true })
    window.addEventListener('touchstart', onTouch, { passive: true })
    window.addEventListener('touchend', onLeave, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
  }
  const onVisibility = () => schedule()
  document.addEventListener('visibilitychange', onVisibility)

  const onLost = (e: Event) => {
    e.preventDefault()
    lost = true
    stop()
    opts.onFail?.()
  }
  canvas.addEventListener('webglcontextlost', onLost)

  // load-in timings (seconds from resolve())
  const FADE = 0.9 // tiles -> sharp photo
  const HOLD = 0.7 // stay sharp
  const SETTLE = 1.1 // sharp -> textured rest
  const SWEEP = 2.6

  function frame() {
    if (lost) return
    const t = now()

    // scripted sweep: a slow figure-eight across the face, fed in as if it were a finger
    if (sweepStart >= 0) {
      const s = (t - sweepStart) / SWEEP
      if (s >= 1) {
        sweepStart = -1
        pointer.active = false
      } else {
        const a = s * Math.PI * 2
        pointer.tx = 0.5 + Math.sin(a) * 0.26
        pointer.ty = 0.6 + Math.sin(a * 2) * 0.1
        pointer.active = true
        pointer.lastInput = t
      }
    }

    // spring-smoothed pointer (light damping): fast moves smear, slow moves stay precise
    pointer.vx = (pointer.vx + (pointer.tx - pointer.x) * 0.22) * 0.62
    pointer.vy = (pointer.vy + (pointer.ty - pointer.y) * 0.22) * 0.62
    pointer.x += pointer.vx
    pointer.y += pointer.vy
    const speed = Math.hypot(pointer.x - pointer.px, pointer.y - pointer.py)
    pointer.radius += (0.09 + Math.min(speed * 2.2, 0.08) - pointer.radius) * 0.15
    const strength = pointer.active ? 1 : 0

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const sinceResolve = resolveStart < 0 ? -1 : t - resolveStart
    const photoAlpha = sinceResolve < 0 ? 0 : Math.min(1, sinceResolve / FADE)
    const settle = sinceResolve < FADE + HOLD ? 0 : Math.min(1, (sinceResolve - FADE - HOLD) / SETTLE)
    const sharp = 1 - settle * settle * (3 - 2 * settle)

    // 1. tiles, until the photo has fully taken over
    if (photoAlpha < 1 || !liquid) {
      gl.useProgram(tileProg)
      gl.bindVertexArray(tileVao)
      gl.uniform2f(tu.uScale, scale.x, scale.y)
      gl.uniform1f(tu.uTime, t)
      gl.uniform1f(tu.uStart, start)
      gl.uniform1f(tu.uTilesAlpha, liquid ? 1 - photoAlpha : 1)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    }

    if (liquid && photoAlpha > 0) {
      // 2. flowmap update (no blending: it replaces the target)
      gl.disable(gl.BLEND)
      gl.bindFramebuffer(gl.FRAMEBUFFER, flowFbo[1 - flowRead])
      gl.viewport(0, 0, FLOW_SIZE, FLOW_SIZE)
      gl.useProgram(flowProg)
      gl.bindVertexArray(quadVao)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, flowTex[flowRead])
      gl.uniform1i(fu.uPrev, 0)
      gl.uniform2f(fu.uScale, 1, 1)
      gl.uniform2f(fu.uPointer, pointer.x, pointer.y)
      gl.uniform2f(fu.uVelocity, (pointer.x - pointer.px) * 4, (pointer.y - pointer.py) * 4)
      gl.uniform1f(fu.uRadius, pointer.radius)
      gl.uniform1f(fu.uStrength, strength)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      flowRead = 1 - flowRead
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.enable(gl.BLEND)

      // 3. the photo
      gl.useProgram(photoProg)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, photoTex)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, flowTex[flowRead])
      gl.uniform1i(pu.uPhoto, 0)
      gl.uniform1i(pu.uFlow, 1)
      gl.uniform2f(pu.uScale, scale.x, scale.y)
      gl.uniform1f(pu.uSharp, sharp)
      gl.uniform1f(pu.uPhotoAlpha, photoAlpha)
      gl.uniform1f(pu.uCells, Math.max(90, Math.min(170, Math.round(box.size / 4))))
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.activeTexture(gl.TEXTURE0)
    }
    pointer.px = pointer.x
    pointer.py = pointer.y

    // keep going only while something moves: tiles flying, the load-in, a sweep, or a trail that
    // has not faded yet (about 1.2 s after the last input)
    const moving =
      start === DUST ||
      t - start < 2.3 ||
      (sinceResolve >= 0 && sinceResolve < FADE + HOLD + SETTLE + 0.1) ||
      sweepStart >= 0 ||
      pointer.active ||
      t - pointer.lastInput < 1.4
    if (!moving || !visible || document.hidden) stop()
  }

  function schedule() {
    if (!ticking && visible && !document.hidden && !lost) {
      ticking = true
      gsap.ticker.add(frame)
    }
  }
  function stop() {
    if (!ticking) return
    ticking = false
    gsap.ticker.remove(frame)
  }
  resize()

  return {
    flyHome() {
      if (start === DUST) start = now()
      schedule()
    },
    resolve() {
      if (resolveStart < 0) resolveStart = now()
      schedule()
    },
    sweep() {
      if (!liquid) return
      sweepStart = now()
      pointer.x = pointer.px = pointer.tx = 0.5
      pointer.y = pointer.py = pointer.ty = 0.6
      schedule()
    },
    destroy() {
      stop()
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('touchmove', onTouch)
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('touchend', onLeave)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onLost)
      buffers.forEach((b) => gl.deleteBuffer(b))
      gl.deleteBuffer(quadBuf)
      textures.forEach((t) => gl.deleteTexture(t))
      flowFbo.forEach((f) => gl.deleteFramebuffer(f))
      gl.deleteVertexArray(tileVao)
      gl.deleteVertexArray(quadVao)
      ;[tileProg, flowProg, photoProg].forEach((p) => gl.deleteProgram(p))
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

function link(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s))
      return null
    }
    return s
  }
  const v = compile(gl.VERTEX_SHADER, vs)
  const f = compile(gl.FRAGMENT_SHADER, fs)
  if (!v || !f) return null
  const p = gl.createProgram()!
  gl.attachShader(p, v)
  gl.attachShader(p, f)
  gl.bindAttribLocation(p, 0, 'aPos') // the quad passes share attribute 0
  gl.linkProgram(p)
  gl.deleteShader(v)
  gl.deleteShader(f)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(p))
    return null
  }
  return p
}

/** Fallback source when there is no photo: the initials "YD" drawn in the accent colour. */
export function initialsSource(accent: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')!
  ctx.fillStyle = accent
  ctx.font = '900 300px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('YD', 256, 270)
  return c
}
