// Die-cut sticker artwork, drawn on a canvas at runtime: a white cut border, a coloured face,
// a word or two. All original artwork (Sen's stickers are his own brands and are not reused).
import * as THREE from 'three'

export type StickerArt = {
  text: string
  sub?: string
  bg: string
  fg: string
  shape: 'pill' | 'circle' | 'star' | 'tag' | 'burst'
  font?: 'script' | 'sans' | 'mono'
}

export type StickerSpec = {
  /** Centre in source-photo pixels (800 x 800 portrait). */
  at: [number, number]
  /** Height in relief units (the photo is 1 unit wide). */
  size: number
  rot: number
  art: StickerArt
}

const FONTS = {
  script: (px: number) => `400 ${px}px Mansalva, cursive`,
  sans: (px: number) => `800 ${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`,
  mono: (px: number) => `700 ${px}px ui-monospace, Menlo, Consolas, monospace`,
}

function starPath(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, spikes: number, inner: number) {
  g.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const rr = i % 2 ? r * inner : r
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  g.closePath()
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
}

export async function makeStickerTexture(a: StickerArt): Promise<THREE.Texture> {
  const font = a.font ?? 'sans'
  try {
    await document.fonts.load(FONTS[font](48))
  } catch {
    /* fall back to the system face */
  }
  const S = 2 // supersample
  const H = 150 * S
  const pad = 22 * S // die-cut border + shadow room
  const textPx = (a.sub ? 46 : 58) * S
  const m = document.createElement('canvas').getContext('2d')!
  m.font = FONTS[font](textPx)
  const tw = m.measureText(a.text).width
  m.font = FONTS.sans(20 * S)
  const sw = a.sub ? m.measureText(a.sub.toUpperCase()).width + 0.2 * 20 * S * a.sub.length : 0

  const round = a.shape === 'circle' || a.shape === 'star' || a.shape === 'burst'
  const inner = H - pad * 2
  const faceW = round ? inner : Math.max(tw, sw) + 64 * S
  const W = Math.ceil(faceW + pad * 2)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  const cx = W / 2, cy = H / 2

  const shape = (grow: number) => {
    if (a.shape === 'pill') roundRect(g, pad - grow, pad - grow, faceW + grow * 2, inner + grow * 2, (inner + grow * 2) / 2)
    else if (a.shape === 'tag') roundRect(g, pad - grow, pad - grow, faceW + grow * 2, inner + grow * 2, 18 * S + grow)
    else if (a.shape === 'circle') {
      g.beginPath()
      g.arc(cx, cy, inner / 2 + grow, 0, Math.PI * 2)
    } else if (a.shape === 'star') starPath(g, cx, cy, inner / 2 + grow, 5, 0.62)
    else starPath(g, cx, cy, inner / 2 + grow, 14, 0.84)
  }

  // soft drop shadow + white die-cut border
  g.save()
  g.shadowColor = 'rgba(20, 16, 10, 0.28)'
  g.shadowBlur = 10 * S
  g.shadowOffsetY = 3 * S
  g.fillStyle = '#ffffff'
  g.lineJoin = 'round'
  g.lineWidth = 14 * S
  g.strokeStyle = '#ffffff'
  shape(0)
  g.fill()
  g.stroke()
  g.restore()

  // coloured face
  g.fillStyle = a.bg
  shape(-1 * S)
  g.fill()
  // thin gloss across the top
  const gloss = g.createLinearGradient(0, pad, 0, H - pad)
  gloss.addColorStop(0, 'rgba(255,255,255,0.28)')
  gloss.addColorStop(0.45, 'rgba(255,255,255,0.0)')
  g.fillStyle = gloss
  shape(-1 * S)
  g.fill()

  // text
  g.fillStyle = a.fg
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const fit = round ? Math.min(1, (inner * 0.82) / Math.max(tw, 1)) : 1
  g.font = FONTS[font](textPx * fit)
  g.fillText(a.text, cx, a.sub ? cy - 12 * S : cy + (font === 'script' ? 4 * S : 2 * S))
  if (a.sub) {
    g.font = FONTS.sans(19 * S)
    ;(g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${0.18 * 19 * S}px`
    g.globalAlpha = 0.85
    g.fillText(a.sub.toUpperCase(), cx, cy + 34 * S)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
