import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Lenis from 'lenis'
import { SITE } from './content/site'
import { ABOUT_LEAD, AboutText } from './ui/about'
import { Contact } from './ui/Contact'
import { Resume } from './ui/Resume'
import { ProjectDetail, Works } from './ui/Works'
import { startGrain } from './scene/grain'
import { createMotion, initHover } from './ui/motion'

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)
const ramp = (v: number, a: number, b: number) => clamp01((v - a) / (b - a))

function Hero() {
  return (
    <section className="hero" id="home" aria-labelledby="about-title">
      <div className="about" data-about>
        <div className="about-intro">
          <h1 className="about-title" id="about-title" data-about-title>
            About Yoav
          </h1>
          <p className="about-body" data-about-body>
            <AboutText segs={ABOUT_LEAD} />
          </p>
        </div>
      </div>
      <div className="scroll-cue" aria-hidden="true" data-cue>
        <span className="scroll-cue-label">Scroll</span>
        <span className="scroll-cue-track">
          <span className="scroll-cue-dot" />
        </span>
      </div>
    </section>
  )
}

// Two bands of words between the CV and the projects, carried sideways by the scroll.
function Marquee() {
  const rows = [
    ['AI', 'Security', 'Data', 'Product', 'Full stack'],
    ['PermissionGuard', 'glassbox', 'EastWire', 'Reichman', 'Paratroopers'],
  ]
  return (
    <div className="marquee" aria-hidden="true">
      {rows.map((r, i) => (
        <div className={`marquee-band${i % 2 ? ' is-alt' : ''}`} key={i}>
          <div className="marquee-row" data-marquee-row>
            {[0, 1].map((k) => (
              <span className="marquee-set" key={k}>
                {r.map((w) => (
                  <span className="marquee-word" key={w}>
                    {w}
                    <i>✦</i>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function HeroChrome() {
  return (
    <div className="hero-chrome" data-chrome>
      <div className="hero-frame" aria-hidden="true" />
      <span className="hero-mark tl" aria-hidden="true">+</span>
      <span className="hero-mark tr" aria-hidden="true">+</span>
      <span className="hero-mark bl" aria-hidden="true">+</span>
      <span className="hero-mark br" aria-hidden="true">+</span>
      <div className="hero-meta hm-tl">
        <span className="hm-name">{SITE.name}</span>
        <span className="hm-sub">Student developer &amp; product builder</span>
      </div>
      <div className="hero-meta hm-tr">
        <span className="hm-sub">
          Portfolio — 2026
          <br />
        </span>
        <a className="hm-link" href={SITE.cv} download="Yoav-Dory-CV.pdf">
          Download CV
        </a>
      </div>
      <div className="hero-meta hm-bl" aria-hidden="true">
        AI · Security · Data
      </div>
      <div className="hero-meta hm-right" aria-hidden="true">
        {SITE.status} · Reichman University
      </div>
    </div>
  )
}

// Opening: a paper card counts up while the 3D figure loads, then splits open; the figure is then
// scanned in line by line behind it (stage.ts) and the title rises.
function Preloader({ loading, onExit }: { loading: boolean; onExit: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<'count' | 'open' | 'gone'>('count')
  const loadingRef = useRef(loading)
  loadingRef.current = loading
  const exitRef = useRef(onExit)
  exitRef.current = onExit
  useEffect(() => {
    const el = ref.current!
    const num = el.querySelector<HTMLElement>('[data-pl-count]')!
    const bar = el.querySelector<HTMLElement>('[data-pl-bar]')!
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // a returning visitor (same tab session) gets a shorter hold
    let seen = false
    try {
      seen = sessionStorage.getItem('intro') === '1'
      sessionStorage.setItem('intro', '1')
    } catch {
      /* storage blocked */
    }
    const hold = reduce ? 0.3 : seen ? 0.2 : 0.9
    const t0 = performance.now()
    let last = t0
    let shown = 0
    let f0 = -1
    let fT = 0
    let raf = 0
    let timer = 0
    // any key, click, wheel or touch once loaded skips straight to the end
    let skip = false
    const go = () => (skip = true)
    const evs = ['keydown', 'pointerdown', 'wheel', 'touchstart'] as const
    evs.forEach((t) => window.addEventListener(t, go, { passive: true }))
    const frame = (now: number) => {
      const t = (now - t0) / 1000
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      // time-based, so the count runs at the same pace on 60 and 120 Hz screens: creep toward 90
      // while loading, then a short eased run to 100
      if (loadingRef.current || (t < hold && !skip)) {
        const target = Math.min(90, 100 * (1 - Math.exp(-t / 1.1)))
        shown = reduce ? target : shown + (target - shown) * (1 - Math.exp(-dt * 5))
      } else {
        if (f0 < 0) {
          f0 = shown
          fT = now
        }
        const p = reduce || skip ? 1 : Math.min((now - fT) / 450, 1)
        shown = f0 + (100 - f0) * (1 - Math.pow(1 - p, 3))
      }
      const n = Math.min(100, Math.round(shown))
      num.textContent = String(n).padStart(3, '0')
      bar.style.transform = `scaleX(${shown / 100})`
      if (n >= 100) {
        document.documentElement.classList.add('is-entered')
        setPhase('open')
        exitRef.current()
        timer = window.setTimeout(() => setPhase('gone'), reduce ? 320 : 1400)
        return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      evs.forEach((t) => window.removeEventListener(t, go))
    }
  }, [])
  if (phase === 'gone') return null
  const name = 'Yoav Dory'
  return (
    <div className={`preloader${phase === 'open' ? ' is-open' : ''}`} ref={ref} aria-hidden="true">
      <div className="pl-panel pl-panel-top" />
      <div className="pl-panel pl-panel-bottom" />
      <div className="pl-content">
        <div className="pl-meta">
          <span>Portfolio</span>
          <span>2026</span>
        </div>
        <div className="pl-name">
          {name.split('').map((c, i) => (
            <span key={i} style={{ '--i': i } as CSSProperties}>
              {c === ' ' ? '\u00a0' : c}
            </span>
          ))}
        </div>
        <div className="pl-foot">
          <span className="pl-role">Student developer &amp; product builder</span>
          <span className="pl-count" data-pl-count>
            000
          </span>
        </div>
        <div className="pl-bar">
          <i data-pl-bar />
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const grainRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const introRef = useRef<() => void>(() => {})
  const [openId, setOpenId] = useState<string | null>(null)
  const openRef = useRef<string | null>(null)
  useEffect(() => {
    openRef.current = openId
  }, [openId])

  // 3D stage, grain, smooth scroll and the scroll-driven choreography (client only).
  useEffect(() => {
    let disposed = false
    let stopGrain = () => {}
    let api: Awaited<ReturnType<typeof import('./scene/stage').createStage>> | null = null
    let stickers: Record<string, import('./scene/stickers').StickerSpec[]> | null = null
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const mobileMq = window.matchMedia('(max-width: 760px)')
    const failsafe = window.setTimeout(() => {
      // the figure didn't make it in time: open onto the still portrait rather than an empty stage
      const st = stageRef.current
      if (st && !st.classList.contains('is-ready')) st.classList.add('is-fallback')
      setLoading(false)
    }, 5000)

    const lenis = reduce ? null : new Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false, autoRaf: false, prevent: (n) => Boolean(n.closest?.('dialog')) })

    const q = <T extends Element>(sel: string) => document.querySelector<T>(sel)
    const about = q<HTMLElement>('[data-about]')!
    const title = q<HTMLElement>('[data-about-title]')!
    const body = q<HTMLElement>('[data-about-body]')!
    const cue = q<HTMLElement>('[data-cue]')!
    const chrome = q<HTMLElement>('[data-chrome]')!
    const links = q<HTMLElement>('[data-top-links]')!
    const rail = q<HTMLElement>('.glass-rail')!
    const scrim = q<HTMLElement>('.scrim')!
    const gallery = q<HTMLElement>('[data-works]')!
    const track = q<HTMLElement>('[data-track]')!
    const progressFill = q<HTMLElement>('[data-progress]')!
    const galleryTitle = q<HTMLElement>('.wk-gallery-title')!
    const sticky = q<HTMLElement>('.wk-gallery-sticky')!
    const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-card]'))
    let lastWipe = -1
    let idle = 0
    const sceneCanvas = q<HTMLCanvasElement>('[data-wk-scene]')!
    const slots = Array.from(document.querySelectorAll<HTMLElement>('[data-visual]'))
    let scenes: ReturnType<typeof import('./scene/projects3d').createProjectScenes> | null = null

    // Gallery height: as tall as the track is wide, so vertical scroll drives the sideways move.
    let travel = 0
    const measure = () => {
      travel = Math.max(track.scrollWidth - window.innerWidth, 0)
      gallery.style.height = `${travel + window.innerHeight}px`
    }
    measure()

    // Scroll -> stop index: piecewise linear through the anchors (hero, CV entries, projects, contact).
    const anchors = () => {
      const vh = window.innerHeight
      const y = window.scrollY
      const pts: number[] = [0]
      document.querySelectorAll<HTMLElement>('.tl-entry').forEach((el) => pts.push(el.getBoundingClientRect().top + y - vh * 0.3))
      const gTop = gallery.getBoundingClientRect().top + y
      pts.push(gTop - vh * 0.15)
      pts.push(gTop + travel) // the backdrop holds still for the whole sideways gallery
      pts.push(document.documentElement.scrollHeight - vh)
      return pts
    }
    let pts = anchors()
    // stop index at each anchor: hero, CV entries, projects (held through the gallery), contact
    const kOf = (i: number) => (i >= pts.length - 2 ? i - 1 : i)
    const kAt = (y: number) => {
      for (let i = 0; i < pts.length - 1; i++) {
        if (y < pts[i + 1]) return kOf(i) + (kOf(i + 1) - kOf(i)) * ramp(y, pts[i], pts[i + 1])
      }
      return kOf(pts.length - 1)
    }

    const onResize = () => {
      measure()
      pts = anchors()
      api?.setMobile(mobileMq.matches)
    }
    window.addEventListener('resize', onResize)
    const ro = new ResizeObserver(onResize)
    ro.observe(document.querySelector('main')!)

    let raf = 0
    const frame = (t: number) => {
      if (lenis) {
        // the page under an open project stays put
        if (openRef.current && !lenis.isStopped) lenis.stop()
        else if (!openRef.current && lenis.isStopped) lenis.start()
      }
      lenis?.raf(t)
      const y = window.scrollY
      const vh = window.innerHeight

      // hero: About blurs, fades and drifts up (Sen's timing: from 60% of the viewport to the top)
      const p = ramp(y, 0, vh * 0.6)
      const fade = ramp(p, 0, 0.5)
      body.style.opacity = String(1 - fade)
      body.style.filter = fade > 0.001 ? `blur(${(fade * 6).toFixed(2)}px)` : 'none'
      about.style.visibility = p >= 1 ? 'hidden' : ''
      title.style.transform = `translateY(${(-96 * p).toFixed(1)}px)`
      body.style.transform = `translateY(${(-52 * p).toFixed(1)}px)`
      cue.style.opacity = String(1 - ramp(y, 0, 160))
      const chromeO = 1 - ramp(y, 0, 280)
      chrome.style.opacity = String(chromeO)
      chrome.inert = chromeO < 0.05 // a faded-out link can't take keyboard focus
      links.classList.toggle('is-on', chromeO < 0.05)

      motion.frame(y, vh)

      // gallery: sideways travel, progress bar
      const g = gallery.getBoundingClientRect()
      const gp = travel > 0 ? clamp01(-g.top / travel) : 0
      track.style.transform = `translate3d(${(-gp * travel).toFixed(1)}px,0,0)`
      progressFill.style.transform = `scaleX(${gp.toFixed(4)})`

      scenes?.setVisible(g.top < vh && g.bottom > 0)
      // the gallery opens out of a rounded window as it arrives
      const wipe = reduce ? 1 : clamp01(1 - g.top / vh)
      if (Math.abs(wipe - lastWipe) > 0.001) {
        lastWipe = wipe
        sticky.style.setProperty('--wipe', wipe.toFixed(3))
      }
      // when scrolling stops inside the gallery, settle on the nearest card
      if (lenis && travel > 0 && g.top <= 1 && g.bottom >= vh - 1 && !openRef.current) {
        if (Math.abs(lenis.velocity) < 0.05 && !lenis.isScrolling) idle++
        else idle = 0
        if (idle === 18) {
          const cw = cards[0].offsetWidth
          const x = gp * travel
          const stops = cards.map((_, i) => Math.min(Math.max(window.innerWidth + i * cw - (window.innerWidth - cw) / 2, 0), travel))
          const tgt = stops.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a))
          if (Math.abs(tgt - x) > 8 && Math.abs(tgt - x) < cw * 0.6) lenis.scrollTo(y - x + tgt, { duration: 0.9 })
        }
      } else idle = 0
      galleryTitle.style.opacity = String(1 - ramp(gp * travel, window.innerWidth * 0.15, window.innerWidth * 0.55))

      // CV rail + scrim: on through the CV, off for the gallery and contact
      const inCv = ramp(y, vh * 0.5, vh * 1.1) * (1 - ramp(y, pts[pts.length - 2] - vh * 0.9, pts[pts.length - 2] - vh * 0.3))
      rail.style.opacity = String(inCv)
      scrim.style.opacity = String(inCv * 0.4)

      // camera + stickers
      const k = kAt(y)
      if (api) {
        api.setProgress(k)
        api.setVelocity(motion.velocity())
        const stop = Math.round(k)
        let key = ['hero', 'education', 'reserves', 'officer', 'volunteering', 'toolkit', 'projects', 'contact'][stop] ?? 'contact'
        if (key === 'projects') key = 'none' // the figure is only a backdrop behind the cards
        if (stickers) api.setStickers(stickers[key] ?? null, key)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    // in-page links through Lenis
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]')
      const id = a?.getAttribute('href')?.slice(1)
      const el = id ? document.getElementById(id) : null
      if (!el) return
      e.preventDefault()
      if (lenis) lenis.scrollTo(el, { duration: 1.4 })
      else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
    }
    document.addEventListener('click', onClick)

    // keyboard: tabbing to a card's button scrolls the gallery to that card
    const onFocus = (e: FocusEvent) => {
      const c = (e.target as Element | null)?.closest?.<HTMLElement>('[data-card]')
      if (!c) return
      const top = gallery.getBoundingClientRect().top + window.scrollY
      const to = top + Math.min(Math.max(c.offsetLeft - (window.innerWidth - c.offsetWidth) / 2, 0), travel)
      if (lenis) lenis.scrollTo(to, { immediate: true })
      else window.scrollTo(0, to)
    }
    document.addEventListener('focusin', onFocus)

    if (grainRef.current) stopGrain = startGrain(grainRef.current)
    const motion = createMotion({ reduce, velocity: () => lenis?.velocity ?? 0 })
    const stopHover = initHover({ reduce })

    const stageEl = stageRef.current!
    const supportsGL = (() => {
      try {
        return Boolean(document.createElement('canvas').getContext('webgl2'))
      } catch {
        return false
      }
    })()
    if (!supportsGL) {
      stageEl.classList.add('is-fallback')
      setLoading(false)
    } else {
      Promise.all([import('./scene/stage'), import('./scene/plan')])
        .then(([{ createStage }, { STOPS, STICKERS }]) => {
          stickers = STICKERS
          return createStage(canvasRef.current!, STOPS, () => {
            if (disposed) return
            stageEl.classList.remove('is-fallback')
            stageEl.classList.add('is-ready')
            setLoading(false)
          })
        })
        .then((a) => {
          // the project scenes (a second GL context, shadows, environment) start when the gallery
          // comes near or the page is idle, not on top of the opening
          let started = false
          const startScenes = () => {
            if (started || disposed) return
            started = true
            io.disconnect()
            import('./scene/projects3d').then(({ createProjectScenes }) => {
              if (!disposed) scenes = createProjectScenes(sceneCanvas, slots, { reduce })
            })
          }
          const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && startScenes(), { rootMargin: '150% 0px' })
          io.observe(gallery)
          const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
          window.setTimeout(() => (ric ? ric(startScenes, { timeout: 3000 }) : startScenes()), 4500)
          if (disposed) return a.dispose()
          api = a
          api.setMobile(mobileMq.matches)
          introRef.current = () => a.startIntro()
          if (document.documentElement.classList.contains('is-entered')) a.startIntro()
          pts = anchors()
        })
        .catch(() => {
          stageEl.classList.add('is-fallback')
          setLoading(false)
        })
    }

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      clearTimeout(failsafe)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('click', onClick)
      document.removeEventListener('focusin', onFocus)
      ro.disconnect()
      lenis?.destroy()
      stopGrain()
      api?.dispose()
      scenes?.dispose()
      stopHover()
    }
  }, [])

  // pause smooth scroll under the project view
  useEffect(() => {
    document.documentElement.style.overflow = openId ? 'hidden' : ''
  }, [openId])

  return (
    <>
      <a className="skip-link" href="#cv">
        Skip to CV
      </a>
      <Preloader
        loading={loading}
        onExit={() => {
          introRef.current()
          // the scan marks the page built once the shirt is there; without a running figure (and as a
          // safety net) the hero text comes in anyway
          const st = stageRef.current
          const h = document.documentElement
          if (!st || !st.classList.contains('is-ready') || st.classList.contains('is-fallback')) h.classList.add('is-built')
          else window.setTimeout(() => h.classList.add('is-built'), 3200)
        }}
      />

      <div className="scene-bg" ref={stageRef} aria-hidden="true">
        <img className="scene-fallback" src="/img/yoav.webp" alt="" width={800} height={800} />
        <canvas ref={canvasRef} />
      </div>
      <div className="scrim" aria-hidden="true" />
      <div className="glass-rail" aria-hidden="true" />

      <HeroChrome />
      <nav className="top-links" data-top-links aria-label="Quick links">
        <a href={SITE.cv} download="Yoav-Dory-CV.pdf">
          CV
        </a>
        <a href="#projects">Projects</a>
        <a href="#contact">Contact</a>
      </nav>

      <div className="grain" ref={grainRef} aria-hidden="true" />

      <main className="content">
        <Hero />
        <Resume />
        <Marquee />
        <Works onOpen={setOpenId} />
        <Contact />
      </main>
      <ProjectDetail id={openId} onClose={() => setOpenId(null)} />
    </>
  )
}

