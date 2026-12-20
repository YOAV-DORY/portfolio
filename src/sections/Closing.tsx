import { Scr } from '../lib/ui'
import { SITE } from '../content/site'

export function Cta() {
  return (
    <section className="cta-wrap" id="contact">
      <div className="cta">
        <div className="cta-in">
          <p className="eyebrow">Contact</p>
          <h2 className="cta-h">Need a system that holds?</h2>
          <p className="cta-sub">Tell me what has to keep working. I answer every message.</p>
          <a className="btn" href={`mailto:${SITE.email}`}><Scr text="Write to me" /></a>
        </div>
        <svg className="cta-line" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden>
          <circle cx="12" cy="100" r="6" fill="none" stroke="#fff" vectorEffect="non-scaling-stroke" />
          <path d="M18 100 H640 L720 20 H1000" fill="none" stroke="#fff" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </section>
  )
}

const COLS = [
  { h: 'Work', l: [['Projects', '#projects'], ['Process', '#process'], ['Background', '#cv']] },
  { h: 'Elsewhere', l: [['GitHub', SITE.github], ['LinkedIn', SITE.linkedin], ['CV (PDF)', SITE.cv]] },
]

export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-top">
        <div>
          <p className="foot-name">{SITE.name}</p>
          <p className="gray">Backend engineer at Pagaya. I build systems that decide, explain and hold.</p>
        </div>
        {COLS.map((c) => (
          <nav key={c.h} aria-label={c.h}>
            <p className="mono-cap">{c.h}</p>
            {c.l.map(([t, h]) => <a key={t} className="foot-link" href={h}><Scr text={t.toUpperCase()} /></a>)}
          </nav>
        ))}
      </div>
      <div className="wordmark" aria-hidden>YOAV DORY</div>
      <div className="foot-bot mono-cap">
        <span>© 2026 {SITE.name}</span>
        <span><a href={SITE.github}>GitHub</a> · <a href="https://yoavdory.pages.dev">yoavdory.pages.dev</a></span>
      </div>
    </footer>
  )
}
