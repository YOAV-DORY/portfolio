import { useEffect, useRef, useState } from 'react'
import { Scr } from '../lib/ui'
import { useCompact, useReducedMotion, useScramble } from '../lib/motion'
import { SITE } from '../content/site'

const PHRASES = ['decide', 'explain', 'hold under pressure']

function Typewriter() {
  const reduced = useReducedMotion()
  const [text, setText] = useState(PHRASES[0])
  useEffect(() => {
    if (reduced) return
    let i = 0
    let n = PHRASES[0].length
    let dir: 1 | -1 = -1
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      n += dir
      setText(PHRASES[i].slice(0, n))
      let wait = dir === 1 ? 85 : 45
      if (dir === 1 && n === PHRASES[i].length) {
        dir = -1
        wait = 1800
      } else if (dir === -1 && n === 0) {
        i = (i + 1) % PHRASES.length
        dir = 1
        wait = 350
      }
      t = setTimeout(tick, wait)
    }
    t = setTimeout(tick, 1800)
    return () => clearTimeout(t)
  }, [reduced])
  return (
    <span className="accent" aria-live="off">
      {text}
      <span className="caret" aria-hidden />
    </span>
  )
}

const MARKERS = [
  { name: 'PERMISSIONGUARD', x: 47, y: 22, level: 5 },
  { name: 'GLASSBOX', x: 46, y: 74, level: 4 },
  { name: 'EASTWIRE', x: 80, y: 13, level: 5 },
]

function Marker({ m, active }: { m: (typeof MARKERS)[number]; active: boolean }) {
  const [out, run] = useScramble(m.name, 600)
  useEffect(() => {
    if (active) run()
    // eslint-disable-next-line
  }, [active])
  return (
    <div className={`marker ${active ? 'on' : ''}`} style={{ left: `${m.x}%`, top: `${m.y}%` }} onMouseEnter={run}>
      <span className="marker-box" aria-hidden />
      <span className="marker-name">{out}</span>
      <span className="meter" aria-label={`${m.level} of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={n <= m.level ? 'f' : ''} />
        ))}
      </span>
    </div>
  )
}

/** Slowly panning contour/dot field: value noise, drawn as dots plus a few contour levels. */
function ContourMap({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    const dpr = Math.min(devicePixelRatio || 1, 2)
    let raf = 0
    let w = 0
    let h = 0
    const hash = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
      return s - Math.floor(s)
    }
    const noise = (x: number, y: number) => {
      const xi = Math.floor(x)
      const yi = Math.floor(y)
      const xf = x - xi
      const yf = y - yi
      const u = xf * xf * (3 - 2 * xf)
      const v = yf * yf * (3 - 2 * yf)
      const a = hash(xi, yi)
      const b = hash(xi + 1, yi)
      const c = hash(xi, yi + 1)
      const d = hash(xi + 1, yi + 1)
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
    }
    const height = (x: number, y: number) => noise(x, y) * 0.6 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 4) * 0.1
    const resize = () => {
      w = cv.clientWidth
      h = cv.clientHeight
      cv.width = w * dpr
      cv.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      const step = w < 700 ? 22 : 16
      const zoom = 1 + Math.sin(t / 18000) * 0.06
      const ox = t / 9000
      const oy = t / 14000
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const v = height((x / w) * 3.2 * zoom + ox, (y / h) * 2.2 * zoom + oy)
          const land = v > 0.5
          const edge = Math.abs(((v * 14) % 1) - 0.5) < 0.09 // contour bands
          if (edge) ctx.fillStyle = 'rgba(156,156,156,0.55)'
          else ctx.fillStyle = land ? 'rgba(110,110,110,0.3)' : 'rgba(110,110,110,0.1)'
          const r = edge ? 1.4 : land ? 1 : 0.7
          ctx.fillRect(x - r / 2, y - r / 2, r * 1.6, r * 1.6)
        }
      }
      if (animate) raf = requestAnimationFrame(draw)
    }
    resize()
    raf = requestAnimationFrame(draw)
    addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
    }
  }, [animate])
  return <canvas ref={ref} className="hero-map" aria-hidden />
}

export function Hero() {
  const reduced = useReducedMotion()
  const compact = useCompact()
  const [active, setActive] = useState(0)
  useEffect(() => {
    if (reduced) return
    const t = setInterval(() => setActive((a) => (a + 1) % MARKERS.length), 3200)
    return () => clearInterval(t)
  }, [reduced])
  return (
    <section className="hero" id="top">
      <ContourMap animate={!reduced && !compact} />
      <div className="hero-markers">
        {MARKERS.map((m, i) => (
          <Marker key={m.name} m={m} active={i === active} />
        ))}
      </div>
      <div className="hero-inner">
        <div className="hero-copy">
          <p className="eyebrow">Backend engineer · Product builder</p>
          <h1 className="hero-h1">
            I build systems
            <br />
            that <Typewriter />
          </h1>
          <p className="hero-sub">Permission layers for AI, credit models you can see inside, news you can trace to its source.</p>
          <div className="hero-cta">
            <a className="btn" href="#projects">
              <Scr text="See the projects" />
            </a>
            <a className="link-mono" href={SITE.cv}>
              <Scr text="CV (PDF) ↗" />
            </a>
          </div>
        </div>
        <figure className="portrait">
          <span className="br tl" aria-hidden />
          <span className="br tr" aria-hidden />
          <span className="br bl" aria-hidden />
          <span className="br brr" aria-hidden />
          <img src="/img/yoav.webp" srcSet="/img/yoav.webp 800w, /img/yoav-1600.webp 1600w" sizes="(max-width: 820px) 70vw, 34vw" width={800} height={800} alt="Portrait of Yoav Dory" fetchPriority="high" />
          <figcaption className="mono-cap">FIG. 00 · YOAV DORY · RAMAT GAN</figcaption>
        </figure>
      </div>
      <p className="hero-status mono-cap">Backend engineer @ Pagaya · Ramat Gan · GPA 92</p>
      <aside className="legend" aria-label="Map legend">
        <p className="mono-cap">Legend</p>
        <p><span className="lg-box" /> Project</p>
        <p><span className="meter sm"><i className="f" /><i className="f" /><i className="f" /><i /><i /></span> Public proof (illustrative)</p>
        <p><span className="lg-dot" /> Selected</p>
      </aside>
    </section>
  )
}
