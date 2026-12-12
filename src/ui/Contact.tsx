import { useEffect, useRef } from 'react'
import { SITE } from '../content/site'

// The closing photo leans toward the cursor, like the one at the top.
function useLean() {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia('(pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    let tx = 0
    let ty = 0
    let x = 0
    let y = 0
    const tick = () => {
      x += (tx - x) * 0.08
      y += (ty - y) * 0.08
      el.style.setProperty('--lx', x.toFixed(3))
      el.style.setProperty('--ly', y.toFixed(3))
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(tick) : 0
    }
    const move = (e: PointerEvent) => {
      tx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1))
      ty = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1))
      if (!raf) raf = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      cancelAnimationFrame(raf)
    }
  }, [])
  return ref
}

export function Contact() {
  const lean = useLean()
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title" data-stop>
      <div className="ct-type" aria-hidden="true">
        <span>Say</span>
        <span>hello</span>
      </div>
      <div className="ct-grid">
      <figure className="ct-photo" aria-hidden="true" ref={lean}>
        <img className="ct-shadow" src="/img/yoav.webp" alt="" loading="lazy" decoding="async" />
        <div className="ct-tilt">
          <img
            className="ct-img"
            src="/img/yoav.webp"
            srcSet="/img/yoav.webp 800w, /img/yoav-1600.webp 1600w"
            sizes="(max-width: 760px) 92vw, min(78vh, 46vw)"
            alt=""
            loading="lazy"
            decoding="async"
          />
        </div>
        <svg className="ct-badge" viewBox="0 0 120 120">
          <defs>
            <path id="ct-ring" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
          </defs>
          <circle cx="60" cy="60" r="58" />
          <text>
            <textPath href="#ct-ring" textLength="272" lengthAdjust="spacing">Let's talk · Let's talk · </textPath>
          </text>
          <text className="ct-badge-mid" x="60" y="68" textAnchor="middle">
            ✦
          </text>
        </svg>
      </figure>
      <div className="contact-card">
      <p className="contact-status">
        <i aria-hidden="true" />
        {SITE.status}
      </p>
      <h2 className="contact-title" id="contact-title">
        Get in touch
      </h2>
      <p className="contact-body">
        Want to talk about one of the projects, swap ideas or build something together? Email is the fastest way to reach me.
      </p>
      <ul className="contact-links">
        <li>
          <a className="is-primary" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>
        </li>
        <li>
          <a href={SITE.github} target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
        </li>
        <li>
          <a href={SITE.linkedin} target="_blank" rel="noreferrer">
            LinkedIn ↗
          </a>
        </li>
        <li>
          <a href={SITE.cv} download="Yoav-Dory-CV.pdf">
            Download CV ↓
          </a>
        </li>
      </ul>
      <footer className="footer">
        <p>© 2026 Yoav Dory · Built with React and three.js</p>
        <p>
          Layout after{' '}
          <a href="https://github.com/dayinji/sen-3d-resume" target="_blank" rel="noreferrer">
            Sen Zheng's 3D résumé
          </a>{' '}
          (MIT)
        </p>
      </footer>
      </div>
      </div>
    </section>
  )
}
