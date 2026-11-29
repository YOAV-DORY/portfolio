import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { gsap, MEDIA, ScrollTrigger } from '../motion/gsap'

// Hyperspace interlude between the skills and the projects: a pinned, full-screen corridor whose four
// walls are tiles streaming toward the viewer. Scroll scrubs the camera forward (no autoplay). Tiles
// are the three project screenshots and keywords already on the page; they recycle to the far end
// with a little rotation and size variation, fade into the dark at depth, and as the pin lets go the
// whole corridor rushes past and dissolves while "Things I've built" rises in below it.
//
// Plain CSS 3D (translate3d + rotations, transform and opacity only), no extra canvas. Positions use
// vw/vh so the prerendered markup already shows a still corridor. Decorative: aria-hidden. Reduced
// motion: hidden (CSS), no pin. Phones get 16 tiles and a shorter pin.

const IMAGES = ['/media/permissionguard/poster.webp', '/media/glassbox/desk-1440.webp', '/media/eastwire/map-1440.webp']
const WORDS = ['FastAPI', 'LightGBM', 'SHAP', 'MCP', 'Docker', 'React', 'Python', 'TypeScript', 'pytest', 'Spring Boot', 'Leaflet', 'Java']
const WALLS = 4
const SLOTS = 8 // per wall on desktop; phones use the first 4
const DEPTH = 3000 // px of corridor in front of the camera
const TRAVEL = 2.4 // corridor lengths flown over the whole flight (pin + scroll-out)

type Tile = { wall: number; lateral: number; z0: number; rot: number; scale: number; image?: string; word?: string; extra: boolean }

// Deterministic "random" so the prerender and the client agree.
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453
  return x - Math.floor(x)
}

const TILES: Tile[] = Array.from({ length: WALLS * SLOTS }, (_, i) => {
  const wall = i % WALLS
  const slot = Math.floor(i / WALLS)
  const isImage = (i + slot) % 3 === 0
  return {
    wall,
    lateral: (rand(i) * 2 - 1) * 0.55,
    z0: -((slot + rand(i + 50) * 0.6) / SLOTS) * DEPTH,
    rot: (rand(i + 99) * 2 - 1) * 5,
    scale: 0.85 + rand(i + 7) * 0.3,
    image: isImage ? IMAGES[(i >> 2) % IMAGES.length] : undefined,
    word: isImage ? undefined : WORDS[i % WORDS.length],
    extra: slot >= 4,
  }
})

/** Wall placement: x/y in vw/vh on the corridor's four walls, rotated to face its axis. */
function place(t: Tile, z: number, phone = false) {
  const W = phone ? 50 : 33 // vw, half the corridor's width
  const H = phone ? 46 : 30 // vh, half its height (a tall phone screen needs it taller)
  const s = `rotate(${t.rot}deg) scale(${t.scale})`
  switch (t.wall) {
    case 0:
      return `translate3d(-${W}vw, ${t.lateral * H}vh, ${z}px) rotateY(70deg) ${s}`
    case 1:
      return `translate3d(${W}vw, ${t.lateral * H}vh, ${z}px) rotateY(-70deg) ${s}`
    case 2:
      return `translate3d(${t.lateral * W}vw, -${H}vh, ${z}px) rotateX(-70deg) ${s}`
    default:
      return `translate3d(${t.lateral * W}vw, ${H}vh, ${z}px) rotateX(70deg) ${s}`
  }
}

/** Depth of a tile for a camera offset: recycled into [-D, 0). Phones use a shorter corridor (D). */
const depth = (t: Tile, offset: number, D = DEPTH) => ((((t.z0 * (D / DEPTH) + offset) % D) + D) % D) - D

/** The far end fades into the background; tiles about to pass the camera fade quickly. */
const fade = (z: number, D = DEPTH) => Math.min(1, Math.max(0, (z + D) / (D * 0.4)), Math.max(0, -z / 160))

export function Tunnel() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const mm = gsap.matchMedia(el)
    mm.add(MEDIA.motion, () => {
      const phone = window.matchMedia('(max-width: 767px)').matches
      const stage = el.querySelector<HTMLElement>('[data-tunnel-stage]')!
      const nodes = Array.from(el.querySelectorAll<HTMLElement>('[data-tile]'))
      const live = TILES.map((t, i) => ({ t, node: nodes[i] })).filter(({ t }) => !(phone && t.extra))
      // The flight spans the pin and the scroll-out after it: the corridor keeps rushing past and
      // dissolves while "Things I've built" rises in below, so there is no empty black hand-off.
      const pinLength = () => window.innerHeight * (phone ? 1.3 : 2.2)
      const D = phone ? 1700 : DEPTH
      const render = (p: number) => {
        const offset = p * TRAVEL * D
        for (const { t, node } of live) {
          const z = depth(t, offset, D)
          node.style.transform = place(t, z, phone)
          node.style.opacity = String(fade(z, D))
        }
        // From 70% of the flight (just before the pin lets go) to the end, the corridor scales past
        // the camera and fades out.
        const k = Math.max(0, (p - 0.7) / 0.3)
        stage.style.transform = `scale(${1 + k * k * 0.6})`
        stage.style.opacity = String(1 - k)
      }
      ScrollTrigger.create({ trigger: el, start: 'top top', end: () => `+=${pinLength()}`, pin: true, anticipatePin: 1, invalidateOnRefresh: true })
      const flight = ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: () => `+=${pinLength() + window.innerHeight}`,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => render(self.progress),
        onRefresh: (self) => render(self.progress),
      })
      render(flight.progress)
      return () => {
        stage.style.transform = ''
        stage.style.opacity = ''
      }
    })
    return () => mm.revert()
  }, [])

  return (
    <section ref={root} aria-hidden="true" className="tunnel relative h-[100svh] overflow-hidden bg-bg">
      <div data-tunnel-stage className="absolute inset-0 [perspective:800px]">
        {TILES.map((t, i) => (
          <div
            key={i}
            data-tile=""
            className={`tunnel-tile absolute left-1/2 top-1/2 ${t.extra ? 'max-md:hidden' : ''} ${t.image ? 'tunnel-image' : 'tunnel-word'}`}
            style={{ transform: place(t, depth(t, 0)), opacity: fade(depth(t, 0)) } as CSSProperties}
          >
            {t.image ? (
              <img src={t.image} alt="" width={320} height={200} loading="lazy" decoding="async" className="size-full object-cover object-top" />
            ) : (
              <span>{t.word}</span>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
