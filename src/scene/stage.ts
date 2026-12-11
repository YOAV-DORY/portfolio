// The fixed 3D stage behind the page: Yoav's real photo, lifted into a depth relief.
//
// The depth map (public/assets/yoav-depth.png, 16-bit in R/G) was estimated from the portrait itself
// with Depth Anything V2 (a second pass on the head adds facial detail). The relief is the photo
// pushed out along that depth, lit softly by its own normals, so a small camera orbit reads as real
// volume without inventing a face. Scroll moves the camera between framing stops; the pointer adds a
// small parallax orbit around the focus point. Depth of field and grain follow Sen Zheng's
// sen-3d-resume (MIT, see THIRD_PARTY_NOTICES.md), whose stop/dwell camera this is modelled on.
import * as THREE from 'three'
import { EffectComposer, EffectPass, RenderPass, DepthOfFieldEffect, SMAAEffect, Effect, EffectAttribute } from 'postprocessing'

// An even ink contour from depth: wherever the depth jumps (silhouette, ears, chin, collar) a line
// of the same width is drawn from every angle, like a hand-inked cel.
class InkEffect extends Effect {
  constructor() {
    super(
      'Ink',
      `
      uniform vec3 uInk;
      uniform float uStrength;
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        vec2 px = texelSize * 2.0;
        float c = getViewZ(depth);
        float l = getViewZ(readDepth(uv - vec2(px.x, 0.0)));
        float r = getViewZ(readDepth(uv + vec2(px.x, 0.0)));
        float u = getViewZ(readDepth(uv + vec2(0.0, px.y)));
        float d = getViewZ(readDepth(uv - vec2(0.0, px.y)));
        float e = max(max(abs(l - c), abs(r - c)), max(abs(u - c), abs(d - c)));
        float edge = smoothstep(0.02, 0.05, e) * uStrength;
        outputColor = vec4(mix(inputColor.rgb, uInk, edge * 0.85), inputColor.a);
      }`,
      {
        attributes: EffectAttribute.DEPTH,
        uniforms: new Map<string, THREE.Uniform>([
          ['uInk', new THREE.Uniform(new THREE.Color('#2b211d'))],
          ['uStrength', new THREE.Uniform(1)],
        ]),
      },
    )
  }
}
import { makeStickerTexture, type StickerSpec } from './stickers'

export type Stop = {
  /** Point the camera orbits and looks at, in relief units relative to the face centre. */
  look: [number, number, number]
  yaw: number // degrees, + = camera to the figure's left (viewer's right)
  pitch: number // degrees, + = camera above
  dist: number
  /** Horizontal framing shift as a fraction of the visible width (+ = figure moves left on screen). */
  shift: number
  bokeh: number
  /** 0..1: wash the figure out toward the background (behind text-heavy panels). */
  fog: number
}

export type StageApi = {
  /** Continuous stop index (2.5 = halfway between stops 2 and 3). */
  setProgress: (k: number) => void
  setStickers: (set: StickerSpec[] | null, key: string) => void
  setMobile: (m: boolean) => void
  /** Smoothed scroll speed in px per frame: the camera leans into fast scrolling. */
  setVelocity: (v: number) => void
  dispose: () => void
}

const IMG = 800 // source photo size
const EXT = 0.55 // the shirt runs this far below the photo (relief units), so it leaves the frame
const SEG_X = 260
const DEPTH_SCALE = 0.36
/** Inflation: radius (relief units) over which the edge rounds off, and how far it pushes out. */
const ROUND_R = 0.17
const FRONT_PUFF = 0.15
const BACK_PUFF = 0.2

// Face centre in image pixels (between the eyes, slightly lower: nose bridge).
const FACE_PX: [number, number] = [404, 300]

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => res(img)
    img.onerror = rej
    img.src = src
  })
}

function readDepth(img: HTMLImageElement) {
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0)
  const { data } = g.getImageData(0, 0, c.width, c.height)
  const out = new Float32Array(c.width * c.height)
  for (let i = 0; i < out.length; i++) out[i] = (data[i * 4] * 256 + data[i * 4 + 1]) / 65535
  return { w: c.width, h: c.height, data: out }
}

type Depth = ReturnType<typeof readDepth>

/** Cavity occlusion from the depth map: where the surface sits below its blurred surroundings
 *  (eye sockets, under the chin, the collar, the arm seams) it gets darker, as a render would. */
function cavityTexture(d: Depth) {
  const { w, h, data } = d
  const R = 11
  const tmp = new Float32Array(w * h)
  const blur = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    let acc = 0
    for (let x = -R; x <= R; x++) acc += data[y * w + Math.min(Math.max(x, 0), w - 1)]
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / (2 * R + 1)
      acc += data[y * w + Math.min(x + R + 1, w - 1)] - data[y * w + Math.max(x - R, 0)]
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0
    for (let y = -R; y <= R; y++) acc += tmp[Math.min(Math.max(y, 0), h - 1) * w + x]
    for (let y = 0; y < h; y++) {
      blur[y * w + x] = acc / (2 * R + 1)
      acc += tmp[Math.min(y + R + 1, h - 1) * w + x] - tmp[Math.max(y - R, 0) * w + x]
    }
  }
  const out = new Uint8Array(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const ao = Math.min(Math.max((blur[i] - data[i]) * 7, 0), 1)
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = Math.round(ao * 255)
    out[i * 4 + 3] = 255
  }
  const tex = new THREE.DataTexture(out, w, h)
  tex.magFilter = tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

/** Mask as 0..1 floats at its own size. */
function readMask(img: HTMLImageElement) {
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0)
  const { data } = g.getImageData(0, 0, c.width, c.height)
  const out = new Float32Array(c.width * c.height)
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4] / 255
  return { w: c.width, h: c.height, data: out }
}

/**
 * Distance (in mask pixels) from each inside pixel to the silhouette, by a two-pass chamfer.
 * It drives the "inflation" that turns the flat cut-out into a rounded volume: zero at the edge,
 * rising like a quarter circle, so the figure has real thickness when the camera swings round.
 */
function silhouetteDistance(m: Depth): Depth {
  const { w, h } = m
  const d = new Float32Array(w * h)
  const INF = 1e6
  for (let i = 0; i < d.length; i++) d[i] = m.data[i] > 0.5 ? INF : 0
  // the photo's side edges cut the shoulders: round them off like a silhouette, or the turned
  // figure shows a gap between its front and back there
  for (let y = 0; y < h; y++) d[y * w] = d[y * w + w - 1] = 0
  const A = 1, B = Math.SQRT2
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!d[i]) continue
      let v = d[i]
      if (x > 0) v = Math.min(v, d[i - 1] + A)
      if (y > 0) {
        v = Math.min(v, d[i - w] + A)
        if (x > 0) v = Math.min(v, d[i - w - 1] + B)
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + B)
      }
      d[i] = v
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (!d[i]) continue
      let v = d[i]
      if (x < w - 1) v = Math.min(v, d[i + 1] + A)
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + A)
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + B)
        if (x > 0) v = Math.min(v, d[i + w - 1] + B)
      }
      d[i] = v
    }
  // the bottom row of the photo is a frame cut, not a silhouette: carry the distance on below it
  for (let x = 0; x < w; x++) {
    let best = 0
    for (let y = Math.floor(h * 0.7); y < h; y++) best = Math.max(best, d[y * w + x])
    for (let y = h - 1; y >= Math.floor(h * 0.7); y--) {
      const i = y * w + x
      if (d[i] > 0) d[i] = Math.max(d[i], Math.min(best, d[i] + (h - 1 - y)))
    }
  }
  return { w, h, data: d }
}

/** Bilinear depth at image coordinates u,v in 0..1 (v from the top, clamped). */
function sampleDepth(d: Depth, u: number, v: number) {
  const x = Math.min(Math.max(u, 0), 1) * (d.w - 1)
  const y = Math.min(Math.max(v, 0), 1) * (d.h - 1)
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const x1 = Math.min(x0 + 1, d.w - 1), y1 = Math.min(y0 + 1, d.h - 1)
  const fx = x - x0, fy = y - y0
  const a = d.data[y0 * d.w + x0], b = d.data[y0 * d.w + x1]
  const c = d.data[y1 * d.w + x0], e = d.data[y1 * d.w + x1]
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy
}

const vert = /* glsl */ `
  varying vec2 vUv;
  #ifdef BACK
    attribute vec2 uvIn;
    varying vec2 vUvIn;
  #endif
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    #ifdef BACK
      vUvIn = uvIn;
    #endif
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = -mv.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`

const frag = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uMask;
  uniform vec3 uFogColor;
  uniform float uFog;
  uniform vec3 uKey;
  uniform vec3 uFill;
  uniform sampler2D uAO;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  #ifdef BACK
    varying vec2 vUvIn;
  #endif
  void main() {
    vec2 uv = vec2(vUv.x, clamp(vUv.y, 0.0, 0.999));
    float m = texture2D(uMask, uv).r;
    #ifndef WALL
      if (m < 0.5) discard;
    #endif
    vec3 col = texture2D(uMap, uv).rgb;
    // Below the photo's row 660 (arms, the frame's edge) the shirt is carried on from that row,
    // blurred sideways so it reads as cloth rather than stretched pixels.
    const float CUT = 660.0 / 800.0; // v runs from 0 at the photo's top to 1.55 at the plane's bottom
    if (vUv.y > CUT - 0.03) {
      vec3 ext = vec3(0.0);
      for (int i = -4; i <= 4; i++) ext += texture2D(uMap, vec2(vUv.x + float(i) * 0.006, CUT)).rgb;
      ext /= 9.0;
      ext *= mix(1.0, 0.84, clamp((vUv.y - CUT) / 0.7, 0.0, 1.0));
      col = mix(col, ext, smoothstep(CUT - 0.03, CUT + 0.03, vUv.y));
    }
    #ifdef BACK
      // the far side: the same colours, softened and in shade
      // the far side carries the colours of the edge it continues (hair round the head, shirt round
      // the body), slightly blurred and in shade, so a turned figure shows a side, not a grey slab
      col = texture2D(uMap, vec2(vUvIn.x, clamp(vUvIn.y, 0.0, 0.999)), 1.5).rgb;
      col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 1.3);
      #ifdef WALL
        col *= 0.6; // the side turns out of the light
      #else
        col *= 0.72; // the far side sits in shade
      #endif
    #endif
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    // The photo already carries its own light: relight gently so the volume reads when the camera turns.
    float key = max(dot(n, normalize(uKey)), 0.0);
    float fill = max(dot(n, normalize(uFill)), 0.0);
    // Animation-film light: a soft key with a little sheen, so the form reads like a render.
    // cel bands: a shadow tone, a lit tone and a small highlight step, softened so they don't alias
    float shade = 0.66 + 0.34 * smoothstep(0.22, 0.36, key) + 0.08 * smoothstep(0.78, 0.86, key) + 0.05 * fill;
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 h = normalize(normalize(uKey) + v);
    float sheen = pow(max(dot(n, h), 0.0), 28.0);
    col *= shade;
    // cavities from the depth map, and the form turning away from the eye at the silhouette
    col *= 1.0 - 0.42 * texture2D(uAO, uv).r;
    float facing = max(dot(n, v), 0.0);
    #ifndef WALL
      col *= mix(0.62, 1.0, smoothstep(0.0, 0.55, facing));
    #endif
    #ifndef BACK
      // a light shade where the form turns away (the ink contour itself is drawn in post)
      col *= mix(0.8, 1.0, smoothstep(0.05, 0.2, facing));
    #endif
    // a thin warm bounce on the side away from the key, and a soft cool sheen toward it
    col += rim * vec3(1.0, 0.78, 0.62) * 0.1 * (1.0 - key);
    col += sheen * vec3(0.9, 0.95, 1.0) * 0.07;
    col = mix(col, uFogColor, uFog);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

const bgVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const bgFrag = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  varying vec3 vDir;
  void main() {
    float t = clamp(vDir.y * 1.6 * 0.5 + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(mix(uBottom, uTop, t), 1.0);
    #include <colorspace_fragment>
  }
`

type LiveSticker = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; born: number; dying: number; rot: number; size: number; delay: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)

export async function createStage(canvas: HTMLCanvasElement, stops: Stop[], onReady: () => void): Promise<StageApi> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 200)

  // Background: a white gradient sphere around the camera (Sen's sage gradient, in white).
  const bg = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color('#ffffff') }, uBottom: { value: new THREE.Color('#ebe8e1') } },
      vertexShader: bgVert,
      fragmentShader: bgFrag,
    }),
  )
  scene.add(bg)

  const [photo, depthImg, maskImg] = await Promise.all([
    loadImage('/assets/yoav-toon.webp'),
    loadImage('/assets/yoav-depth.png'),
    loadImage('/assets/yoav-mask.png'),
  ])
  const depth = readDepth(depthImg)
  const dist = silhouetteDistance(readMask(maskImg))
  const distPx = dist.w // mask pixels per relief unit
  const roundAt = (u: number, v: number) => {
    const r = sampleDepth(dist, u, Math.min(v, 0.999)) / distPx / ROUND_R
    const t = Math.min(r, 1)
    return Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))) // quarter circle: 0 at the edge, 1 inside
  }
  // Front: the estimated depth (detail), faded to nothing at the edge, on top of the rounded volume.
  const frontZ = (u: number, v: number) => {
    const q = roundAt(u, v)
    return (sampleDepth(depth, u, v) - 0.17) * DEPTH_SCALE * Math.min(1, q * 1.6) + q * FRONT_PUFF
  }
  const backZ = (u: number, v: number) => -roundAt(u, v) * BACK_PUFF

  // Where a grid cell straddles the silhouette, the cut falls mid-cell. Outside vertices take the
  // other shell's depth from just inside, so both shells are cut at the same height and meet:
  // no gap shows between them when the figure turns.
  const cellPx = dist.w / SEG_X
  const ge = 1.5 / dist.w
  const inward = (u: number, v: number): [number, number] => {
    const vv = Math.min(v, 0.999)
    const gx = sampleDepth(dist, u + ge, vv) - sampleDepth(dist, u - ge, vv)
    const gy = sampleDepth(dist, u, vv + ge) - sampleDepth(dist, u, vv - ge)
    const gl = Math.hypot(gx, gy) || 1
    const push = (cellPx * 1.5) / dist.w
    return [u + (gx / gl) * push, v + (gy / gl) * push]
  }

  const map = new THREE.Texture(photo)
  map.colorSpace = THREE.SRGBColorSpace
  map.flipY = false
  map.anisotropy = 4
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
  map.needsUpdate = true
  const mask = new THREE.Texture(maskImg)
  mask.flipY = false
  mask.wrapS = mask.wrapT = THREE.ClampToEdgeWrapping
  mask.needsUpdate = true

  // Relief geometry: x in [-0.5, 0.5], image top at y = 0.5; extends EXT below the photo.
  const H = 1 + EXT
  const segY = Math.round(SEG_X * H)
  const geo = new THREE.PlaneGeometry(1, H, SEG_X, segY)
  geo.translate(0, 0.5 - H / 2, 0)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uvs = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i)
    const u = x + 0.5
    const v = 0.5 - y // 0 at the top of the photo, > 1 below it
    uvs.setXY(i, u, v)
    pos.setZ(i, frontZ(u, v))
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()

  // Back shell: the same grid pushed backwards and wound the other way, so turning the figure
  // shows a closed, rounded body instead of a paper edge.
  const backGeo = new THREE.PlaneGeometry(1, H, SEG_X, segY)
  backGeo.translate(0, 0.5 - H / 2, 0)
  {
    const bp = backGeo.attributes.position as THREE.BufferAttribute
    const bu = backGeo.attributes.uv as THREE.BufferAttribute
    // Each back vertex also gets a colour point pulled a little way inside the silhouette, so the
    // turned side takes the hair or shirt colour instead of the photo's light edge pixels.
    const inner = new Float32Array(bp.count * 2)
    const e = 1.5 / dist.w
    const D0 = dist.w * 0.035
    for (let i = 0; i < bp.count; i++) {
      const u = bp.getX(i) + 0.5, v = 0.5 - bp.getY(i)
      bu.setXY(i, u, v)
      bp.setZ(i, backZ(u, v))
      const vv = Math.min(v, 0.999)
      const dd = sampleDepth(dist, u, vv)
      const gx = sampleDepth(dist, u + e, vv) - sampleDepth(dist, u - e, vv)
      const gy = sampleDepth(dist, u, vv + e) - sampleDepth(dist, u, vv - e)
      const gl = Math.hypot(gx, gy) || 1
      const push = Math.max(0, D0 - dd) / dist.w
      inner[i * 2] = u + (gx / gl) * push
      inner[i * 2 + 1] = v + (gy / gl) * push
    }
    backGeo.setAttribute('uvIn', new THREE.BufferAttribute(inner, 2))
    const idx = backGeo.index!.array as Uint16Array | Uint32Array
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1]
      idx[i + 1] = idx[i + 2]
      idx[i + 2] = t
    }
    backGeo.computeVertexNormals()
    backGeo.computeBoundingSphere()
  }

  const reliefMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uMask: { value: mask },
      uFogColor: { value: new THREE.Color('#f4f2ed') },
      uFog: { value: 0 },
      uKey: { value: new THREE.Vector3(-0.55, 0.6, 0.75) },
      uFill: { value: new THREE.Vector3(0.7, 0.1, 0.6) },
      uAO: { value: cavityTexture(depth) },
    },
    vertexShader: vert,
    fragmentShader: frag,
    transparent: false,
  })
  const relief = new THREE.Mesh(geo, reliefMat)
  const backMat = reliefMat.clone()
  backMat.uniforms = THREE.UniformsUtils.clone(reliefMat.uniforms)
  backMat.uniforms.uMap.value = map
  backMat.uniforms.uMask.value = mask
  backMat.uniforms.uAO.value = reliefMat.uniforms.uAO.value
  backMat.defines = { BACK: 1 }
  const back = new THREE.Mesh(backGeo, backMat)

  // The side wall: marching squares round the silhouette, and for every edge piece a quad from the
  // front shell's cut down to the back shell's, so a turned figure shows a closed side, never a gap.
  const wallGeo = (() => {
    const NU = 240
    const NV = Math.round(NU * H)
    const f = (u: number, v: number) => sampleDepth(dist, u, Math.min(v, 0.999)) - 0.5
    const P: number[] = [], UV: number[] = [], UVI: number[] = [], N: number[] = []
    const pt = (u0: number, v0: number, a: number, u1: number, v1: number, b: number): [number, number] => {
      const t = a / (a - b)
      return [u0 + (u1 - u0) * t, v0 + (v1 - v0) * t]
    }
    // colour points well inside the silhouette (hair round the head, shirt round the body)
    const deep = (u: number, v: number): [number, number] => {
      const vv = Math.min(v, 0.999)
      const gx = sampleDepth(dist, u + ge, vv) - sampleDepth(dist, u - ge, vv)
      const gy = sampleDepth(dist, u, vv + ge) - sampleDepth(dist, u, vv - ge)
      const gl = Math.hypot(gx, gy) || 1
      const push = (dist.w * 0.03) / dist.w
      return [u + (gx / gl) * push, v + (gy / gl) * push]
    }
    const quad = (p: [number, number], q: [number, number], np: [number, number], nq: [number, number]) => {
      const [pu, pv] = inward(p[0], p[1])
      const [qu, qv] = inward(q[0], q[1])
      const pf = frontZ(pu, pv), pb = backZ(pu, pv), qf = frontZ(qu, qv), qb = backZ(qu, qv)
      // the wall stands just inside the outline, so from the front it hides behind the face's rim
      const px = pu - 0.5, py = 0.5 - pv, qx = qu - 0.5, qy = 0.5 - qv
      const dp = deep(p[0], p[1]), dq = deep(q[0], q[1])
      // smooth normals, leaning forward at the front edge and back at the rear, so the side rounds off
      const nrm = (n: [number, number], z: number) => {
        const l = Math.hypot(n[0], n[1], z) || 1
        return [n[0] / l, n[1] / l, z / l]
      }
      const tri = [[px, py, pf, p, dp, nrm(np, 0.55)], [px, py, pb, p, dp, nrm(np, -0.45)], [qx, qy, qf, q, dq, nrm(nq, 0.55)], [qx, qy, qf, q, dq, nrm(nq, 0.55)], [px, py, pb, p, dp, nrm(np, -0.45)], [qx, qy, qb, q, dq, nrm(nq, -0.45)]] as const
      for (const [x, y, z, uv, ui, n] of tri) {
        P.push(x, y, z)
        UV.push(uv[0], uv[1])
        UVI.push(ui[0], ui[1])
        N.push(n[0], n[1], n[2])
      }
    }
    // marching squares, then join the pieces into outlines and smooth them so the side has no stairs
    const pos = new Map<string, [number, number]>()
    const nbr = new Map<string, string[]>()
    const segs: Array<[string, string]> = []
    const key = (q: [number, number]) => {
      const k = `${q[0].toFixed(6)},${q[1].toFixed(6)}`
      if (!pos.has(k)) { pos.set(k, q); nbr.set(k, []) }
      return k
    }
    const seg = (a: [number, number], b: [number, number]) => {
      const ka = key(a), kb = key(b)
      if (ka === kb) return
      segs.push([ka, kb])
      nbr.get(ka)!.push(kb)
      nbr.get(kb)!.push(ka)
    }
    for (let j = 0; j < NV; j++) {
      for (let i = 0; i < NU; i++) {
        const u0 = i / NU, u1 = (i + 1) / NU, v0 = j / NU, v1 = (j + 1) / NU
        const a = f(u0, v0), b = f(u1, v0), c = f(u1, v1), d = f(u0, v1)
        const e: Array<[number, number]> = []
        if ((a > 0) !== (b > 0)) e.push(pt(u0, v0, a, u1, v0, b))
        if ((b > 0) !== (c > 0)) e.push(pt(u1, v0, b, u1, v1, c))
        if ((c > 0) !== (d > 0)) e.push(pt(u1, v1, c, u0, v1, d))
        if ((d > 0) !== (a > 0)) e.push(pt(u0, v1, d, u0, v0, a))
        if (e.length >= 2) seg(e[0], e[1])
        if (e.length === 4) seg(e[2], e[3])
      }
    }
    for (let pass = 0; pass < 4; pass++) {
      const next = new Map<string, [number, number]>()
      pos.forEach((q, k) => {
        const ns = nbr.get(k)!
        if (ns.length !== 2) return next.set(k, q)
        const a = pos.get(ns[0])!, b = pos.get(ns[1])!
        next.set(k, [q[0] * 0.5 + (a[0] + b[0]) * 0.25, q[1] * 0.5 + (a[1] + b[1]) * 0.25])
      })
      next.forEach((q, k) => pos.set(k, q))
    }
    // outward normal per point: from the outline's tangent, pointing away from the inside
    const normalAt = (k: string): [number, number] => {
      const q = pos.get(k)!, ns = nbr.get(k)!
      const a = pos.get(ns[0] ?? k)!, b = pos.get(ns[1] ?? ns[0] ?? k)!
      let nx = -(b[1] - a[1]), ny = -(b[0] - a[0]) // image v runs down; world y = -v
      const [iu, iv] = inward(q[0], q[1])
      const cu = iu - q[0], cv = -(iv - q[1])
      if (nx * cu + ny * cv > 0) { nx = -nx; ny = -ny }
      return [nx, ny]
    }
    const nCache = new Map<string, [number, number]>()
    const nOf = (k: string) => nCache.get(k) ?? (nCache.set(k, normalAt(k)), nCache.get(k)!)
    for (const [ka, kb] of segs) quad(pos.get(ka)!, pos.get(kb)!, nOf(ka), nOf(kb))
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2))
    g.setAttribute('uvIn', new THREE.Float32BufferAttribute(UVI, 2))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
    return g
  })()
  const wallMat = backMat.clone()
  wallMat.uniforms = backMat.uniforms
  wallMat.defines = { BACK: 1, WALL: 1 }
  wallMat.side = THREE.DoubleSide
  const wall = new THREE.Mesh(wallGeo, wallMat)
  const figure = new THREE.Group()
  figure.add(back, wall, relief)
  scene.add(figure)

  // Everything is framed relative to the face.
  const fu = FACE_PX[0] / IMG, fv = FACE_PX[1] / IMG
  const face = new THREE.Vector3(fu - 0.5, 0.5 - fv, frontZ(fu, fv) - 0.12)
  figure.position.set(-face.x, -face.y, -face.z)

  // ---------------------------------------------------------------- post: DOF + SMAA
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType })
  composer.addPass(new RenderPass(scene, camera))
  const dof = new DepthOfFieldEffect(camera, { focusDistance: 2, focusRange: 0.6, bokehScale: 2, resolutionScale: 0.5 })
  const focusPoint = new THREE.Vector3()
  dof.target = focusPoint
  composer.addPass(new EffectPass(camera, dof))
  const ink = new InkEffect()
  composer.addPass(new EffectPass(camera, ink))
  composer.addPass(new EffectPass(camera, new SMAAEffect()))

  // ---------------------------------------------------------------- stickers
  const stickerGroup = new THREE.Group()
  figure.add(stickerGroup)
  let live: LiveSticker[] = []
  let stickerKey = ''
  const textureCache = new Map<string, Promise<THREE.Texture>>()
  const getTexture = (s: StickerSpec) => {
    const k = JSON.stringify(s.art)
    if (!textureCache.has(k)) textureCache.set(k, makeStickerTexture(s.art))
    return textureCache.get(k)!
  }

  const placeSticker = async (s: StickerSpec, i: number, now: number) => {
    const tex = await getTexture(s)
    const img = tex.image as HTMLCanvasElement
    const aspect = img.width / img.height
    const h = s.size
    const w = h * aspect
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
    // Bend the sticker over the relief: a small grid whose vertices follow the depth map.
    const g = new THREE.PlaneGeometry(w, h, 12, 6)
    const p = g.attributes.position as THREE.BufferAttribute
    const rot = (s.rot * Math.PI) / 180
    const cx = s.at[0] / IMG - 0.5, cy = 0.5 - s.at[1] / IMG
    for (let j = 0; j < p.count; j++) {
      const lx = p.getX(j), ly = p.getY(j)
      const x = cx + lx * Math.cos(rot) - ly * Math.sin(rot)
      const y = cy + lx * Math.sin(rot) + ly * Math.cos(rot)
      p.setXYZ(j, x, y, frontZ(x + 0.5, 0.5 - y) + 0.004)
    }
    g.computeBoundingSphere()
    const mesh = new THREE.Mesh(g, mat)
    mesh.renderOrder = 2
    // scale about the sticker centre: geometry is in figure space, so wrap it
    const pivot = new THREE.Group()
    const centre = new THREE.Vector3(cx, cy, frontZ(cx + 0.5, 0.5 - cy))
    pivot.position.copy(centre)
    mesh.position.copy(centre).multiplyScalar(-1)
    pivot.add(mesh)
    pivot.scale.setScalar(0.001)
    stickerGroup.add(pivot)
    live.push({ mesh: pivot as unknown as THREE.Mesh, mat, born: now, dying: 0, rot, size: h, delay: i * 0.07 })
  }

  const setStickers = (set: StickerSpec[] | null, key: string) => {
    if (key === stickerKey) return
    stickerKey = key
    const now = performance.now() / 1000
    live.forEach((l) => (l.dying = l.dying || now))
    if (set) set.forEach((s, i) => void placeSticker(s, i, now))
  }

  // ---------------------------------------------------------------- camera
  let k = 0
  let mobile = false
  const cur = { look: new THREE.Vector3(), yaw: 0, pitch: 0, dist: 2, shift: 0, bokeh: 2, fog: 0 }
  let first = true
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  const onPointer = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1
  }
  window.addEventListener('pointermove', onPointer, { passive: true })
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const coarse = window.matchMedia('(pointer: coarse)').matches
  let velTarget = 0
  let vel = 0
  let introT0 = -1

  const blendStops = (kk: number) => {
    const n = stops.length - 1
    const c = Math.min(Math.max(kk, 0), n)
    const i = Math.min(Math.floor(c), n - 1)
    let t = c - i
    // dwell: hold each stop for a while, then travel (Sen's dwell remap)
    const dwell = 0.3
    t = smooth(Math.min(Math.max((t - dwell / 2) / (1 - dwell), 0), 1))
    const a = stops[i], b = stops[Math.min(i + 1, n)]
    // from the last CV entry into the projects the camera dives through the figure and comes out in the
    // white of the gallery (the marquee crosses the screen meanwhile, so nothing has to be read)
    const dive = i === n - 2 && !reduce ? Math.sin(Math.PI * t) : 0
    return {
      look: new THREE.Vector3(lerp(a.look[0], b.look[0], t), lerp(a.look[1], b.look[1], t), lerp(a.look[2], b.look[2], t)),
      yaw: lerp(a.yaw, b.yaw, t),
      pitch: lerp(a.pitch, b.pitch, t),
      dist: lerp(a.dist, b.dist, t) - dive * 1.45,
      shift: lerp(a.shift, b.shift, t),
      bokeh: lerp(a.bokeh, b.bokeh, t) + Math.sin(Math.PI * t) * 3.5 + dive * 5, // rack focus while travelling
      fog: Math.max(lerp(a.fog, b.fog, t), dive * Math.min(1, Math.max(0, (t - 0.35) / 0.3))),
    }
  }

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight
    renderer.setSize(w, h, false)
    composer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  let raf = 0
  let visible = true
  const onVis = () => {
    visible = document.visibilityState === 'visible'
    if (visible && !raf) raf = requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange', onVis)

  let last = performance.now()
  const keyDir = new THREE.Vector3()
  function tick(now: number) {
    raf = 0
    const dt = Math.min((now - last) / 1000, 0.1)
    last = now
    const target = blendStops(k)
    const ease = first || reduce ? 1 : 1 - Math.pow(0.0009, dt) // ~0.1 per frame at 60fps
    first = false
    cur.look.lerp(target.look, ease)
    cur.yaw = lerp(cur.yaw, target.yaw, ease)
    cur.pitch = lerp(cur.pitch, target.pitch, ease)
    cur.dist = lerp(cur.dist, target.dist, ease)
    cur.shift = lerp(cur.shift, target.shift, ease)
    cur.bokeh = lerp(cur.bokeh, target.bokeh, ease)
    cur.fog = lerp(cur.fog, target.fog, ease)

    if (coarse && !reduce) {
      // no hover on touch: let the scroll position swing the camera instead
      pointer.x = Math.sin(window.scrollY / 700) * 0.6
      pointer.y = Math.cos(window.scrollY / 900) * 0.3
    }
    vel = lerp(vel, reduce ? 0 : velTarget, 1 - Math.pow(0.02, dt))
    if (introT0 < 0) introT0 = now
    // intro: the camera starts far back and out of focus, then pushes in to the first stop
    const ip = reduce ? 1 : Math.min((now - introT0) / 2200, 1)
    const intro = 1 - (1 - ip) * (1 - ip) * (1 - ip)
    const pe = reduce ? 0 : 1 - Math.pow(0.002, dt)
    pointer.sx = lerp(pointer.sx, pointer.x, pe)
    pointer.sy = lerp(pointer.sy, pointer.y, pe)

    // fov 36 (was 30): same framing from closer in, so the head foreshortens as the camera turns
    const dist = cur.dist * 0.825 * (mobile ? 1.32 : 1) * (1 + (1 - intro) * 0.9)
    // The pointer swings the camera round the figure (enough to see its volume), and a slow idle
    // sway keeps it alive when nothing moves.
    const idle = reduce ? 0 : Math.sin(now / 2600) * 2.2
    const kick = Math.max(-12, Math.min(12, vel * 0.5))
    const yaw = THREE.MathUtils.degToRad(cur.yaw + pointer.sx * 13 + idle + kick + (1 - intro) * -24)
    const pitch = THREE.MathUtils.degToRad(cur.pitch - pointer.sy * 8 + (1 - intro) * 10 + (reduce ? 0 : Math.sin(now / 3700) * 0.8))
    // the key light follows the pointer a little, so the shading moves across the face
    keyDir.set(-0.55 + pointer.sx * 0.5, 0.6 - pointer.sy * 0.3, 0.75)
    reliefMat.uniforms.uKey.value.copy(keyDir)
    backMat.uniforms.uKey.value.copy(keyDir)
    const look = cur.look
    camera.position.set(
      look.x + dist * Math.sin(yaw) * Math.cos(pitch),
      look.y + dist * Math.sin(pitch),
      look.z + dist * Math.cos(yaw) * Math.cos(pitch),
    )
    camera.lookAt(look)
    camera.rotateZ(THREE.MathUtils.degToRad(kick * -0.12))
    // Framing shift: slide the view so the figure sits left of centre (the CV rail is on the right).
    const shift = mobile ? 0 : cur.shift
    if (shift !== 0) {
      const w = window.innerWidth, h = window.innerHeight
      camera.setViewOffset(w, h, shift * w, 0, w, h)
    } else camera.clearViewOffset()

    focusPoint.set(0, 0, 0) // the face (figure is offset so the face is at the origin)
    dof.bokehScale = cur.bokeh + (1 - intro) * 8
    reliefMat.uniforms.uFog.value = cur.fog
    backMat.uniforms.uFog.value = cur.fog
    ;(ink.uniforms.get('uStrength') as THREE.Uniform).value = Math.max(0, 1 - cur.fog * 1.6)
    const stickerAlpha = Math.min(1, Math.max(0, 1 - cur.fog * 1.7))

    // stickers: pop in with an overshoot, peel out quickly
    const t = now / 1000
    live = live.filter((l) => {
      if (l.dying) {
        const p = (t - l.dying) / 0.22
        if (p >= 1) {
          stickerGroup.remove(l.mesh)
          l.mat.dispose()
          l.mesh.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
          return false
        }
        l.mesh.scale.setScalar(Math.max(0.001, 1 - smooth(p)))
        return true
      }
      l.mat.opacity = stickerAlpha
      const p = Math.min(Math.max((t - l.born - l.delay) / 0.45, 0), 1)
      const s = p === 0 ? 0.001 : 1 + Math.sin(p * Math.PI) * 0.18 * (1 - p) - (1 - p) * (1 - p) * (1 - p)
      l.mesh.scale.setScalar(Math.max(0.001, reduce ? 1 : s))
      return true
    })

    composer.render(dt)
    if (visible) raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  onReady()

  return {
    setProgress: (v) => (k = v),
    setStickers,
    setMobile: (m) => (mobile = m),
    setVelocity: (v) => (velTarget = v),
    dispose: () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVis)
      composer.dispose()
      renderer.dispose()
    },
  }
}
