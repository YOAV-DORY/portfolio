// The hero portrait: Yoav's real photo, cut out, in a few flat layers that move apart a little
// (a soft shadow on the paper, the photo, a light that follows the cursor, die-cut stickers).
// No WebGL: everything is a transform, an opacity or a CSS variable, so it costs almost nothing.
import { drawSticker, type StickerSpec } from './stickers'

const IMG = 800 // source photo size in px (sticker positions are given in it)
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1)

export type PortraitApi = {
  /** Resolves once the photo is decoded and can be shown. */
  ready: Promise<void>
  /** Opening: the photo develops from the top down behind a scan line; `onBuilt` fires once the
   *  shirt is in (the hero text sits on it). */
  startIntro: (onBuilt: () => void) => void
  /** 0 at the top of the page, 1 once the hero has scrolled away. */
  setScroll: (p: number) => void
  dispose: () => void
}

export function createPortrait(root: HTMLElement, opts: { reduce: boolean; stickers: StickerSpec[] }): PortraitApi {
  const pt = root.querySelector<HTMLElement>('[data-pt]')!
  const tilt = root.querySelector<HTMLElement>('[data-pt-tilt]')!
  const shadow = root.querySelector<HTMLElement>('[data-pt-shadow]')!
  const light = root.querySelector<HTMLElement>('[data-pt-light]')!
  const type = root.querySelector<HTMLElement>('[data-pt-type]')
  const stickerHost = root.querySelector<HTMLElement>('[data-pt-stickers]')!
  const img = root.querySelector<HTMLImageElement>('.pt-img')!
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches

  const ready = (img.complete ? Promise.resolve() : new Promise<void>((r) => img.addEventListener('load', () => r(), { once: true })))
    .then(() => img.decode?.())
    .catch(() => undefined)

  // pointer: target and smoothed values, -1..1 across the window
  let tx = 0, ty = 0, mx = 0, my = 0
  // cursor light, in % of the portrait box, and how strongly it shows
  let lxT = 50, lyT = 30, lx = 50, ly = 30, loT = 0, lo = 0
  let p = 0, pShown = -1
  let raf = 0
  let disposed = false
  let timers: number[] = []

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    tx = (e.clientX / window.innerWidth - 0.5) * 2
    ty = (e.clientY / window.innerHeight - 0.5) * 2
    const r = tilt.getBoundingClientRect()
    lxT = ((e.clientX - r.left) / r.width) * 100
    lyT = ((e.clientY - r.top) / r.height) * 100
    // brightest over the face and shoulders, gone off the figure
    const dx = (lxT - 50) / 45, dy = (lyT - 45) / 50
    loT = clamp(1.25 - Math.hypot(dx, dy), 0, 1)
    kick()
  }
  const onLeave = () => {
    tx = ty = 0
    loT = 0
    kick()
  }
  if (fine && !opts.reduce) {
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
  }

  const kick = () => {
    if (!raf && !disposed) raf = requestAnimationFrame(frame)
  }

  const frame = () => {
    raf = 0
    const k = 0.075
    mx += (tx - mx) * k
    my += (ty - my) * k
    lx += (lxT - lx) * 0.16
    ly += (lyT - ly) * 0.16
    lo += (loT - lo) * 0.08

    // the photo turns a touch toward the cursor; its shadow on the paper slides the other way,
    // so the cut-out reads as standing off the page
    tilt.style.transform = `perspective(1800px) translate3d(${(mx * 9).toFixed(2)}px,${(my * 6).toFixed(2)}px,0) rotateY(${(mx * 3.2).toFixed(3)}deg) rotateX(${(-my * 2.4).toFixed(3)}deg)`
    shadow.style.transform = `translate3d(${(22 - mx * 18).toFixed(2)}px,${(30 - my * 12).toFixed(2)}px,0) scale(0.975)`
    light.style.setProperty('--lx', `${lx.toFixed(2)}%`)
    light.style.setProperty('--ly', `${ly.toFixed(2)}%`)
    light.style.opacity = lo.toFixed(3)
    if (type) type.style.setProperty('--mx', mx.toFixed(4))

    // leaving the hero: the photo rises, swells and dissolves; the name behind it slides away
    if (Math.abs(p - pShown) > 0.0005) {
      pShown = p
      const e = p * p * (3 - 2 * p)
      pt.style.setProperty('--p', e.toFixed(4))
      pt.style.opacity = String(1 - ramp(p, 0.3, 0.95))
      pt.style.filter = p > 0.002 && !opts.reduce ? `blur(${(ramp(p, 0.15, 1) * 9).toFixed(2)}px)` : ''
      pt.style.visibility = p >= 1 ? 'hidden' : ''
      if (type) type.style.setProperty('--p', e.toFixed(4))
    }

    const moving = Math.abs(tx - mx) > 0.0008 || Math.abs(ty - my) > 0.0008 || Math.abs(loT - lo) > 0.002 || Math.abs(lxT - lx) > 0.05 || Math.abs(lyT - ly) > 0.05
    if (moving) kick()
  }

  const addStickers = async () => {
    const made = await Promise.all(opts.stickers.map((s) => drawSticker(s.art).then((c) => ({ s, c }))))
    if (disposed) return
    made.forEach(({ s, c }, i) => {
      const h = s.size * 100
      c.className = 'pt-sticker'
      c.style.left = `${(s.at[0] / IMG) * 100}%`
      c.style.top = `${(s.at[1] / IMG) * 100}%`
      c.style.height = `${h}%`
      c.style.width = `${(h * c.width) / c.height}%`
      c.style.setProperty('--rot', `${s.rot}deg`)
      c.style.setProperty('--d', `${i * 0.12}s`)
      stickerHost.append(c)
    })
  }

  const startIntro = (onBuilt: () => void) => {
    if (opts.reduce) {
      pt.classList.add('is-in', 'is-done')
      onBuilt()
      void addStickers()
      return
    }
    // one frame with the start state laid out, then the transition runs
    requestAnimationFrame(() => {
      pt.classList.add('is-in')
      timers.push(window.setTimeout(onBuilt, 1650))
      timers.push(
        window.setTimeout(() => {
          pt.classList.add('is-done')
          void addStickers()
        }, 2350),
      )
    })
  }

  kick()
  return {
    ready,
    startIntro,
    setScroll: (v) => {
      if (Math.abs(v - p) < 0.0005) return
      p = v
      kick()
    },
    dispose: () => {
      disposed = true
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
      timers = []
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    },
  }
}
