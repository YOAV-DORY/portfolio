import { Scr } from '../lib/ui'
import { SITE } from '../content/site'

const CONTACTS = [
  { label: 'Email', value: SITE.email, href: `mailto:${SITE.email}` },
  { label: 'LinkedIn', value: 'linkedin.com/in/yoav-dory', href: SITE.linkedin },
  { label: 'GitHub', value: 'github.com/YOAV-DORY', href: SITE.github },
]

export function Cta() {
  return (
    <section className="cta-wrap" id="contact">
      <div className="cta">
        <div className="cta-in">
          <div className="cta-copy">
            <p className="eyebrow">06 · Contact</p>
            <h2 className="cta-h">Need a system that holds?</h2>
            <p className="cta-sub">Tell me what has to keep working. I answer every message.</p>
            <a className="btn" href={`mailto:${SITE.email}`}><Scr text="Write to me" /></a>
          </div>
          <ul className="cta-links">
            {CONTACTS.map((c) => (
              <li key={c.label}>
                <a href={c.href} {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
                  <span className="mono-cap">{c.label}</span>
                  <span className="cta-val">{c.value}</span>
                  <span aria-hidden>↗</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

const COLS = [
  { h: 'Work', l: [['About', '#about'], ['Background', '#cv'], ['Projects', '#projects']] },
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
