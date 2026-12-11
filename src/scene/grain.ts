// Full-screen film grain, multiplied over everything, after Sen Zheng's NoiseOverlay (MIT, see
// THIRD_PARTY_NOTICES.md): the same recipe (a quarter of the pixels darkened by a random amount,
// tinted slate-teal) baked into a few tiles on a canvas, and shuffled about once a second.
const TILE = 192

function makeTile() {
  const c = document.createElement('canvas')
  c.width = c.height = TILE
  const g = c.getContext('2d')!
  const img = g.createImageData(TILE, TILE)
  const d = img.data
  for (let i = 0; i < TILE * TILE; i++) {
    const h = Math.random()
    let r = 1, gg = 1, b = 1
    if (h < 0.3) {
      const dark = Math.random() < 0.5
      const k = (h / 0.3) * (dark ? 0.9 : 1.6)
      r = Math.min(1, (dark ? 0.2 : 1.0) * k + 0.08)
      gg = Math.min(1, (dark ? 0.4 : 1.0) * k + 0.08)
      b = Math.min(1, (dark ? 0.45 : 1.0) * k + 0.08)
    }
    d[i * 4] = r * 255
    d[i * 4 + 1] = gg * 255
    d[i * 4 + 2] = b * 255
    d[i * 4 + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

export function startGrain(el: HTMLElement) {
  const tiles = [makeTile(), makeTile(), makeTile()]
  let n = 0
  const draw = () => {
    el.style.backgroundImage = `url(${tiles[n % tiles.length]})`
    el.style.backgroundPosition = `${Math.floor(Math.random() * TILE)}px ${Math.floor(Math.random() * TILE)}px`
    n++
  }
  draw()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const id = reduce ? 0 : window.setInterval(() => document.visibilityState === 'visible' && draw(), 1000)
  return () => clearInterval(id)
}
