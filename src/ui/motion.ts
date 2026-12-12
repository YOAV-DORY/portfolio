/**
 * Scroll-driven motion and pointer effects, on top of the stage's camera choreography.
 * Everything here writes CSS variables or transforms from one per-frame call; the stylesheet
 * turns the variables into motion. Under prefers-reduced-motion only the end states are set.
 */

const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1)

/** Wrap each letter of a heading in a span (screen readers keep the whole word via aria-label). */
export function splitLetters(el: HTMLElement) {
  if (el.dataset.split) return Array.from(el.querySelectorAll<HTMLElement>('.ch'))
  el.dataset.split = '1'
  const text = el.textContent ?? ''
  el.setAttribute('aria-label', text)
  el.textContent = ''
  const out: HTMLElement[] = []
  let i = 0
  for (const word of text.split(/(\s+)/)) {
    if (!word) continue
    if (/^\s+$/.test(word)) {
      el.append(' ')
      continue
    }
    const w = document.createElement('span')
    w.className = 'wd'
    w.setAttribute('aria-hidden', 'true')
    for (const c of word) {
      const s = document.createElement('span')
      s.className = 'ch'
      s.textContent = c
      s.style.setProperty('--i', String(i++))
      w.append(s)
      out.push(s)
    }
    el.append(w)
  }
  el.style.setProperty('--n', String(i))
  return out
}

// fixed pseudo-random scatter per letter, so the explosion looks the same every time
const seed = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

export function createMotion(opts: { reduce: boolean; velocity: () => number }) {
  const q = <T extends Element>(s: string) => Array.from(document.querySelectorAll<T>(s))
  const heroLetters = splitLetters(document.querySelector<HTMLElement>('[data-about-title]')!)
  q<HTMLElement>('.tl-place, .resume-title, .contact-title, .wk-card-title').forEach((el) => {
    // keep the italic serif half of project titles intact: split only plain text nodes' parents
    if (el.classList.contains('wk-card-title')) return
    splitLetters(el)
  })
  const entries = q<HTMLElement>('.tl-entry')
  const resumeHead = document.querySelector<HTMLElement>('.resume-head')
  const contact = document.querySelector<HTMLElement>('.contact-card')
  const marquee = q<HTMLElement>('[data-marquee-row]')
  // only the elements that use the speed get it, so a change doesn't restyle the whole page
  const velHosts = q<HTMLElement>('.wk-track, .timeline')
  let vel = 0
  let lastVel = NaN
  let lastE = -1
  let bandW: number[] = []
  let bandVh = 0
  let drift = 0

  const frame = (y: number, vh: number) => {
    // smoothed scroll speed, signed, in px per frame
    const raw = opts.reduce ? 0 : opts.velocity()
    vel += (clamp(raw, -80, 80) - vel) * 0.12
    if (Math.abs(vel - lastVel) > 0.02 || (vel === 0 && lastVel !== 0)) {
      if (Math.abs(vel) < 0.02) vel = 0
      lastVel = vel
      for (const el of velHosts) {
        el.style.setProperty('--vel', vel.toFixed(2))
        el.style.setProperty('--skew', `${clamp(vel * -0.12, -6, 6).toFixed(2)}deg`)
      }
    }

    // hero: the title's letters blow apart in depth as you leave the hero
    const p = opts.reduce ? 0 : ramp(y, 0, vh * 0.7)
    const e = p * p * (3 - 2 * p)
    if (Math.abs(e - lastE) > 0.0005) heroLetters.forEach((s, i) => {
      if (e < 0.001) {
        s.style.transform = ''
        s.style.opacity = ''
        return
      }
      const dx = (seed(i, 1) - 0.5) * 520
      const dy = -seed(i, 2) * 260 - 60
      const dz = seed(i, 3) * 420 + 120
      const r = (seed(i, 4) - 0.5) * 220
      s.style.transform = `translate3d(${(dx * e).toFixed(1)}px,${(dy * e).toFixed(1)}px,${(dz * e).toFixed(1)}px) rotateX(${(r * e).toFixed(1)}deg) rotateY(${(-r * 0.7 * e).toFixed(1)}deg)`
      s.style.opacity = String(1 - ramp(e, 0.35, 1))
    })
    lastE = e

    // CV: each entry flips up into place as it reaches the reading line, and peels away above it
    entries.forEach((el) => {
      const r = el.getBoundingClientRect()
      const inn = opts.reduce ? 1 : ramp(r.top, vh * 0.98, vh * 0.42)
      const out = opts.reduce ? 0 : ramp(r.top, vh * 0.02, -vh * 0.55)
      el.style.setProperty('--in', inn.toFixed(3))
      el.style.setProperty('--out', out.toFixed(3))
    })
    if (resumeHead) {
      const r = resumeHead.getBoundingClientRect()
      resumeHead.style.setProperty('--in', (opts.reduce ? 1 : ramp(r.top, vh * 1.0, vh * 0.5)).toFixed(3))
    }
    if (contact) {
      const r = contact.getBoundingClientRect()
      contact.style.setProperty('--in', (opts.reduce ? 1 : ramp(r.top, vh * 1.0, Math.max(r.top + (document.documentElement.scrollHeight - vh - window.scrollY), vh * 0.35) + 1)).toFixed(3))
    }

    // the marquee bands: carried by the scroll, pushed harder by its speed
    if (opts.reduce) return
    // the bands only move while the page does, so nothing keeps sliding while someone reads
    drift += Math.abs(vel) * 0.9
    if (!bandW.length || bandVh !== vh) {
      bandVh = vh
      bandW = marquee.map((row) => row.scrollWidth / 2 || 1)
    }
    marquee.forEach((row, i) => {
      const dir = i % 2 ? 1 : -1
      const w = bandW[i]
      const x = ((((y * 0.6 + drift) * dir) % w) + w) % w
      row.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0) skewX(${clamp(vel * -0.25 * dir, -14, 14).toFixed(2)}deg)`
    })
  }
  return { frame, velocity: () => vel }
}

/** Cursor ring, magnetic buttons, tilting covers with glare, numbers that scramble on hover. */
export function initHover(opts: { reduce: boolean }) {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const offs: Array<() => void> = []
  const on = <K extends keyof WindowEventMap>(t: Window | HTMLElement, k: K | string, f: (e: never) => void) => {
    t.addEventListener(k, f as EventListener, { passive: true })
    offs.push(() => t.removeEventListener(k, f as EventListener))
  }

  // number scramble: digits roll through random values, then land on the real figure
  const scramble = (el: HTMLElement) => {
    if (opts.reduce || el.dataset.rolling) return
    const final = el.dataset.final ?? el.textContent ?? ''
    el.dataset.final = final
    el.dataset.rolling = '1'
    const t0 = performance.now()
    const step = (t: number) => {
      const k = (t - t0) / 650
      if (k >= 1) {
        el.textContent = final
        delete el.dataset.rolling
        return
      }
      const settled = Math.floor(k * final.length)
      el.textContent = Array.from(final)
        .map((c, i) => (i < settled || !/\d/.test(c) ? c : String(Math.floor(Math.random() * 10))))
        .join('')
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  document.querySelectorAll<HTMLElement>('.wk-line').forEach((row) => {
    const num = row.querySelector<HTMLElement>('.wk-line-num')
    if (num) on(row, 'pointerenter', () => scramble(num))
  })

  if (!fine || opts.reduce) return () => offs.forEach((f) => f())

  // link labels decode on hover: the letters run through random ones and settle left to right
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const decode = (el: HTMLElement) => {
    if (el.dataset.decoding) return
    const node = Array.from(el.childNodes).find((n) => n.nodeType === 3 && n.textContent!.trim()) as Text | undefined
    if (!node) return
    const final = (el.dataset.label ??= node.textContent!)
    el.dataset.decoding = '1'
    // hold the width so the pill doesn't jitter while the letters change
    el.style.minWidth = `${el.getBoundingClientRect().width}px`
    const t0 = performance.now()
    const step = (t: number) => {
      const k = (t - t0) / 420
      if (k >= 1) {
        node.textContent = final
        el.style.minWidth = ''
        delete el.dataset.decoding
        return
      }
      const settled = Math.floor(k * final.length * 1.1)
      node.textContent = Array.from(final)
        .map((c, i) => {
          // only letters and digits scramble: @, dots, arrows and brackets keep their shape
          if (i < settled || !/[A-Za-z0-9]/.test(c)) return c
          const r = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
          return c === c.toLowerCase() ? r.toLowerCase() : r
        })
        .join('')
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  document.querySelectorAll<HTMLElement>('.top-links a, .contact-links a, .hero-chrome a, .resume-cv').forEach((el) => {
    // a steady accessible name, whatever the letters are doing on screen
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.textContent!.replace(/[↗↓→]/g, '').replace(/\s+/g, ' ').trim())
    on(el, 'pointerenter', () => decode(el))
  })

  // the cursor: a dot that tracks exactly and a ring that trails, growing over anything clickable
  const ring = document.createElement('div')
  ring.className = 'cursor-ring'
  ring.setAttribute('aria-hidden', 'true')
  ring.innerHTML = '<span class="cursor-label"></span>'
  const dot = document.createElement('div')
  dot.className = 'cursor-dot'
  dot.setAttribute('aria-hidden', 'true')
  document.body.append(ring, dot)
  document.documentElement.classList.add('has-cursor')
  const label = ring.firstElementChild as HTMLElement
  const m = { x: -100, y: -100, rx: -100, ry: -100 }
  let raf = 0
  let awakeUntil = 0
  const root = document.documentElement
  let curTint = ''
  const sense = (el: Element | null) => {
    const t = el?.closest?.('[data-cursor], a, button')
    const txt = t?.getAttribute('data-cursor') ?? ''
    ring.classList.toggle('is-link', Boolean(t))
    // over a live scene the ring stays hollow and the word moves aside, so the scene stays in view
    const lens = Boolean(el?.closest?.('.wk-visual'))
    ring.classList.toggle('is-lens', lens)
    ring.classList.toggle('has-label', Boolean(txt))
    if (txt) label.textContent = txt
    // the cursor takes the colour of the project under it
    const card = el?.closest?.<HTMLElement>('[data-card]')
    const tint = card ? card.style.getPropertyValue('--tint-ink') : ''
    if (tint !== curTint) {
      curTint = tint
      if (tint) root.style.setProperty('--cur', tint)
      else root.style.removeProperty('--cur')
    }
  }
  const wake = () => {
    awakeUntil = performance.now() + 900
    if (!raf) raf = requestAnimationFrame(loop)
  }
  on(window, 'pointermove', (e: PointerEvent) => {
    m.x = e.clientX
    m.y = e.clientY
    sense(e.target as Element | null)
    wake()
  })
  // scrolling under a still mouse changes what it is over
  on(window, 'scroll', () => {
    if (m.x > 0) sense(document.elementFromPoint(m.x, m.y))
    wake()
  })
  // a small ink stamp where you click
  on(window, 'pointerdown', (e: PointerEvent) => {
    if (!(e.target as Element | null)?.closest?.('a, button, [data-cursor]')) return
    const st = document.createElement('i')
    st.className = 'stamp'
    st.setAttribute('aria-hidden', 'true')
    st.style.left = `${e.clientX}px`
    st.style.top = `${e.clientY}px`
    document.body.append(st)
    st.addEventListener('animationend', () => st.remove())
  })
  on(document.documentElement, 'pointerleave', () => {
    m.x = m.y = -100
    ring.classList.add('is-out')
    dot.classList.add('is-out')
    wake()
  })
  on(document.documentElement, 'pointerenter', () => {
    ring.classList.remove('is-out')
    dot.classList.remove('is-out')
  })
  on(window, 'pointerdown', () => ring.classList.add('is-down'))
  on(window, 'pointerup', () => ring.classList.remove('is-down'))

  // magnetic elements pull toward the pointer while it is near them
  const mags = Array.from(document.querySelectorAll<HTMLElement>('[data-magnetic], .wk-open, .top-links a, .contact-links a, .resume-cv, .hm-link'))
  // tilting surfaces: follow the pointer in 3D with a moving highlight
  const tilts = Array.from(document.querySelectorAll<HTMLElement>('.wk-card-cover'))
  tilts.forEach((el) => {
    el.classList.add('has-tilt')
    on(el, 'pointermove', (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top) / r.height
      el.style.setProperty('--tx', ((y - 0.5) * -6).toFixed(2) + 'deg')
      el.style.setProperty('--ty', ((x - 0.5) * 8).toFixed(2) + 'deg')
      el.style.setProperty('--gx', (x * 100).toFixed(1) + '%')
      el.style.setProperty('--gy', (y * 100).toFixed(1) + '%')
      el.classList.add('is-tilting')
    })
    on(el, 'pointerleave', () => {
      el.style.setProperty('--tx', '0deg')
      el.style.setProperty('--ty', '0deg')
      el.classList.remove('is-tilting')
    })
  })

  let last = performance.now()
  let wrapped: HTMLElement | null = null
  function loop() {
    // runs only for a moment after the pointer or the page moves
    const now = performance.now()
    raf = now < awakeUntil ? requestAnimationFrame(loop) : 0
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    const rects = mags.map((el) => el.getBoundingClientRect()) // read everything, then write
    // the ring wraps the pill the pointer is pulling hardest on, like a selection outline
    let best = -1
    let bestK = 0.2
    let tx = m.x
    let ty = m.y
    const a = 1 - Math.pow(0.82, dt * 60) // same trail at 60 or 120 Hz
    rects.forEach((r, i) => {
      // inside the pill or within a finger's width of it; nearer the centre wins
      const pad = 14
      if (m.x < r.left - pad || m.x > r.right + pad || m.y < r.top - pad || m.y > r.bottom + pad) return
      const k = 1.2 - Math.hypot(m.x - (r.left + r.width / 2), m.y - (r.top + r.height / 2)) / (r.width + r.height)
      if (k > bestK) {
        bestK = k
        best = i
      }
    })
    if (best >= 0) {
      const r = rects[best]
      tx = r.left + r.width / 2 + (m.x - r.left - r.width / 2) * 0.35
      ty = r.top + r.height / 2 + (m.y - r.top - r.height / 2) * 0.35
      ring.style.setProperty('--rw', `${(r.width + 12).toFixed(0)}px`)
      ring.style.setProperty('--rh', `${(r.height + 12).toFixed(0)}px`)
    }
    if ((best >= 0 ? mags[best] : null) !== wrapped) {
      wrapped = best >= 0 ? mags[best] : null
      ring.classList.toggle('is-wrap', Boolean(wrapped))
    }
    const px = m.rx, py = m.ry
    m.rx += (tx - m.rx) * a
    m.ry += (ty - m.ry) * a
    if (Math.abs(tx - m.rx) > 0.5 || Math.abs(ty - m.ry) > 0.5) {
      awakeUntil = Math.max(awakeUntil, now + 50)
      if (!raf) raf = requestAnimationFrame(loop)
    }
    const fx = (m.rx - px) / Math.max(dt * 60, 0.5), fy = (m.ry - py) / Math.max(dt * 60, 0.5)
    ring.style.transform = `translate3d(${m.rx.toFixed(1)}px,${m.ry.toFixed(1)}px,0)`
    // the ring stretches along the way it's moving, like ink being dragged
    const sp = wrapped ? 0 : Math.min(Math.hypot(fx, fy) * 2.2, 40)
    if (sp > 0.5) ring.style.setProperty('--ang', `${Math.atan2(fy, fx).toFixed(2)}rad`)
    ring.style.setProperty('--sx', (1 + sp / 120).toFixed(3))
    ring.style.setProperty('--sy', (1 - sp / 240).toFixed(3))
    dot.style.transform = `translate3d(${m.x}px,${m.y}px,0)`
    mags.forEach((el, i) => {
      const r = rects[i]
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const dx = m.x - cx
      const dy = m.y - cy
      const reach = Math.max(r.width, r.height) * 0.9 + 40
      const d = Math.hypot(dx, dy)
      const k = d < reach ? (1 - d / reach) * 0.35 : 0
      el.style.translate = k ? `${(dx * k).toFixed(1)}px ${(dy * k).toFixed(1)}px` : ''
    })
  }
  wake()
  offs.push(() => {
    cancelAnimationFrame(raf)
    ring.remove()
    dot.remove()
    document.documentElement.classList.remove('has-cursor')
  })
  return () => offs.forEach((f) => f())
}
