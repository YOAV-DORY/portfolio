import { Scr } from '../lib/ui'
import { SITE } from '../content/site'

const LINKS = [
  { label: 'LinkedIn', value: 'linkedin.com/in/yoav-dory', href: SITE.linkedin },
  { label: 'CV (PDF)', value: 'Download', href: SITE.cv },
  { label: 'GitHub', value: 'github.com/YOAV-DORY', href: SITE.github },
  { label: 'Email', value: SITE.email, href: `mailto:${SITE.email}` },
]

export function Links() {
  return (
    <section className="cta-wrap" id="contact">
      <div className="cta">
        <div className="cta-in">
          <p className="eyebrow">04 · Links</p>
          <ul className="cta-links">
            {LINKS.map((c) => (
              <li key={c.label}>
                <a href={c.href} {...(c.href.startsWith('http') || c.href.endsWith('.pdf') ? { target: '_blank', rel: 'noreferrer' } : {})}>
                  <span className="mono-cap">{c.label}</span>
                  <span className="cta-val"><Scr text={c.value} /></span>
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

export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-top">
        <p className="foot-name">{SITE.name}</p>
        <p className="gray">Backend engineer at Pagaya.</p>
      </div>
      <div className="wordmark" aria-hidden>YOAV DORY</div>
      <div className="foot-bot mono-cap">
        <span>© 2026 {SITE.name}</span>
        <span>yoavdory.pages.dev</span>
      </div>
    </footer>
  )
}
