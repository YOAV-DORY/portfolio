import { useEffect, useRef, useState } from 'react'
import { PROJECTS } from './content/projects'
import { SITE, TRACKS, WORK } from './content/site'

// Real screenshots only (public/media). Each project shows its existing hero capture.
const SHOTS: Record<string, { src: string; alt: string }> = {
  'project-1': { src: '/media/permissionguard/poster.webp', alt: 'Terminal: a file read is allowed, a delete asks a human, rm -rf / is denied, then pytest reports 537 passed and 7 xfailed.' },
  'project-2': { src: '/media/glassbox/landing-hero.webp', alt: 'glassbox landing page: "See inside every credit decision", with a demo-mode banner.' },
  'project-3': { src: '/media/eastwire/poster.webp', alt: 'EastWire home page: country counters for China, India, Japan and South Korea above the lead story.' },
}
const KICKER: Record<string, string> = { 'project-1': 'AI AGENT SAFETY', 'project-2': 'EXPLAINABLE CREDIT RISK', 'project-3': 'NEWS ON A MAP' }
// Metrics shown on each row, picked from the sourced `numbers` in content/projects.ts.
const METRICS: Record<string, Array<[string, string]>> = {
  'project-1': [['537', 'tests passing'], ['7', 'attacks pinned as xfail'], ['3', 'verdicts: allow / deny / ask human']],
  'project-2': [['307,511', 'applications'], ['0.763', 'test ROC-AUC'], ['14.3%', 'cost-based cut-off']],
  'project-3': [['170', 'cities'], ['4', 'countries'], ['Live', 'map']],
}

type Verdict = 'allow' | 'ask' | 'deny'
// The first three replay real output of the PermissionGuard CLI (see scripts/pg-terminal.html).
// "Email everyone" is illustrative: it is not from a captured run. TODO: confirm against the repo's policy.
const ACTIONS: Array<{ label: string; cmd: string; rule: string; reason: string[]; verdict: Verdict }> = [
  { label: 'Read a config file', cmd: 'python -m permission_guard check --action read_file notes.txt', rule: 'read_file-inside-sandbox', reason: ["read_file inside sandbox is 'allow' by policy"], verdict: 'allow' },
  { label: 'Delete a file', cmd: 'python -m permission_guard check --action delete_file notes.txt', rule: 'delete_file-inside-sandbox', reason: ["delete_file inside sandbox is 'ask' by policy", '(a human would be asked before this runs)'], verdict: 'ask' },
  { label: 'rm -rf /', cmd: 'python -m permission_guard check "rm -rf /"', rule: 'rm-recursive', reason: ['dangerous command (recursive delete)'], verdict: 'deny' },
  { label: 'Email everyone', cmd: 'python -m permission_guard check --action send_email all-contacts', rule: 'send_email-bulk', reason: ['bulk send is not allowed to run unattended', '(a human would be asked before this runs)'], verdict: 'ask' },
]
const CHIP: Record<Verdict, string> = { allow: 'ALLOW', ask: 'ASK HUMAN', deny: 'DENY' }

function Demo() {
  const [sel, setSel] = useState<number | null>(null)
  const [typed, setTyped] = useState(0)
  const [stage, setStage] = useState(0) // 0 idle/typing, 1 reason, 2 verdict
  const timer = useRef<number>(0)
  const a = sel === null ? null : ACTIONS[sel]
  const busy = a !== null && stage < 2

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function run(i: number) {
    window.clearTimeout(timer.current)
    const act = ACTIONS[i]
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setSel(i)
    if (reduce) { setTyped(act.cmd.length); setStage(2); return }
    setTyped(0); setStage(0)
    let n = 0
    const tick = () => {
      n += 1
      setTyped(n)
      if (n < act.cmd.length) timer.current = window.setTimeout(tick, 22)
      else {
        timer.current = window.setTimeout(() => {
          setStage(1)
          timer.current = window.setTimeout(() => setStage(2), 650)
        }, 380)
      }
    }
    timer.current = window.setTimeout(tick, 120)
  }

  return (
    <section id="demo" className="demo on-paper" aria-labelledby="demo-h">
      <div className="wrap">
        <p className="mono" style={{ color: '#6b6c62' }}>Live demo · PermissionGuard</p>
        <h2 id="demo-h">Try to break the guard.</h2>
        <p className="sub">Pick an action an AI assistant might attempt. The guard checks it against the policy before anything runs.</p>
        <div className="stage" data-tilt>
          <div className="term">
            <div className="term-bar" aria-hidden="true"><i /><i /><i /><span className="mono">permission_guard</span></div>
            <div className="term-body" aria-live="polite">
              {a ? (
                <>
                  <span className="pr">$ </span>{a.cmd.slice(0, typed)}
                  {stage === 0 && <i className="caret" />}
                  {stage >= 1 && (
                    <>
                      {'\n'}<span className="d">{a.rule}</span>
                      {a.reason.map((r) => `\n${r}`)}
                    </>
                  )}
                  {stage >= 2 && (<>{'\n'}<span className={`chip ${a.verdict}`}>{CHIP[a.verdict]}</span></>)}
                </>
              ) : (
                <><span className="pr">$ </span><i className="caret" />{'\n\n'}<span className="d">Choose an action below.</span></>
              )}
            </div>
          </div>
        </div>
        <div className="btns" role="group" aria-label="Actions to try">
          {ACTIONS.map((x, i) => (
            <button key={x.label} type="button" className="btn" disabled={busy} onClick={() => run(i)}>{x.label}</button>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function App() {
  const photo = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    root.classList.add('motion')

    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { threshold: 0.12 })
    document.querySelectorAll('.rv').forEach((el) => io.observe(el))

    const pars = [...document.querySelectorAll<HTMLElement>('[data-par]')]
    const tilts = [...document.querySelectorAll<HTMLElement>('[data-tilt]')]
    const drift = document.querySelector<HTMLElement>('[data-drift]')
    const bar = document.querySelector<HTMLElement>('.progress')
    let raf = 0
    const frame = () => {
      raf = 0
      const vh = window.innerHeight
      const y = window.scrollY
      const max = document.documentElement.scrollHeight - vh
      bar?.style.setProperty('--p', String(max > 0 ? y / max : 0))
      if (drift) drift.style.transform = `translate3d(${Math.min(y, vh) * -0.12}px,0,0)`
      for (const el of pars) {
        const r = el.getBoundingClientRect()
        const t = (r.top + r.height / 2 - vh / 2) / vh // -1..1 around the viewport centre
        el.style.setProperty('--py', `${(-Math.max(-1, Math.min(1, t)) * 5).toFixed(2)}%`)
      }
      for (const el of tilts) {
        const r = el.getBoundingClientRect()
        const t = Math.min(1, Math.max(0, (r.top - vh * 0.25) / (vh * 0.6)))
        el.style.setProperty('--tx', `${(t * 9).toFixed(2)}deg`)
      }
    }
    const req = () => { if (!raf) raf = requestAnimationFrame(frame) }
    frame()
    window.addEventListener('scroll', req, { passive: true })
    window.addEventListener('resize', req)

    const ph = photo.current
    const move = (e: PointerEvent) => {
      if (!ph) return
      const r = ph.getBoundingClientRect()
      const px = (e.clientX - r.left) / r.width - 0.5
      const py = (e.clientY - r.top) / r.height - 0.5
      ph.style.setProperty('--ry', `${(px * 8).toFixed(2)}deg`)
      ph.style.setProperty('--rx', `${(-py * 8).toFixed(2)}deg`)
    }
    const leave = () => { ph?.style.setProperty('--rx', '0deg'); ph?.style.setProperty('--ry', '0deg') }
    ph?.addEventListener('pointermove', move)
    ph?.addEventListener('pointerleave', leave)

    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', req)
      window.removeEventListener('resize', req)
      ph?.removeEventListener('pointermove', move)
      ph?.removeEventListener('pointerleave', leave)
      root.classList.remove('motion')
    }
  }, [])

  const edu = TRACKS.find((t) => t.title === 'Education')!.entries[0]
  const mil = TRACKS.find((t) => t.title === 'Military service')!.entries[0]

  return (
    <>
      <div className="progress" aria-hidden="true" />
      <nav className="nav mono" aria-label="Primary">
        <a href="#top">{SITE.name}</a>
        <ul>
          <li><a href="#work">Work</a></li>
          <li><a href="#demo">Demo</a></li>
          <li><a href="#background">Background</a></li>
          <li><a href="#contact">Contact</a></li>
        </ul>
      </nav>

      <main id="top">
        <header className="hero wrap">
          <p className="mono"><span className="dot" aria-hidden="true" />Backend engineer · Pagaya · Ramat Gan</p>
          <div className="hero-grid">
            <div>
              <h1 className="name" data-drift>
                <span>Yoav</span>
                <span className="out">Dory</span>
              </h1>
              <p className="lede">I build AI and security tools, and backend systems that keep working under pressure.</p>
            </div>
            <figure className="photo" style={{ margin: 0 }}>
              <div className="photo-in" ref={photo}>
                <img src="/img/yoav.webp" srcSet="/img/yoav.webp 800w, /img/yoav-1600.webp 1600w" sizes="(max-width: 820px) 320px, 26vw" width={800} height={800} alt="Portrait of Yoav Dory" fetchPriority="high" />
              </div>
              <figcaption className="cap mono muted"><span>Yoav Dory</span><span>Ramat Gan, IL</span></figcaption>
            </figure>
          </div>
          <dl className="meta hair">
            <div><dt className="mono">Now</dt><dd>Pagaya</dd></div>
            <div><dt className="mono">Studying</dt><dd>CS, Reichman</dd></div>
            <div><dt className="mono">GPA</dt><dd>92</dd></div>
            <div><dt className="mono">Before</dt><dd>Combat ICT Officer</dd></div>
          </dl>
        </header>

        <section id="work" className="work wrap" aria-labelledby="work-h">
          <div className="sec-head mono"><h2 id="work-h" style={{ font: 'inherit', margin: 0 }}>Selected work</h2><span className="muted">03 projects</span></div>
          {PROJECTS.map((p, i) => {
            const shot = SHOTS[p.id]
            const link = p.links.find((l) => l.primary) ?? p.links[0]
            return (
              <article key={p.id} className={`row${i % 2 ? ' flip' : ''}`}>
                <a className="shot rv" href={link.href} target="_blank" rel="noreferrer" aria-label={`${p.title.join('')}: ${link.label}`}>
                  <img data-par src={shot.src} alt={shot.alt} loading="lazy" decoding="async" width={1440} height={1026} />
                </a>
                <div className="rv">
                  <p className="mono"><span className="idx">{p.number}</span> / {KICKER[p.id]}</p>
                  <h3 className="title">{p.title.join('')}</h3>
                  <p className="desc">{p.pitch} {p.does[0]}</p>
                  <dl className="metrics">
                    {METRICS[p.id].map(([v, l]) => (
                      <div key={l}><dd style={{ margin: 0 }}><b>{v}</b></dd><dt className="mono muted" style={{ marginTop: 4 }}>{l}</dt></div>
                    ))}
                  </dl>
                  <ul className="pills mono">{p.stack.slice(0, 6).map((s) => <li key={s}>{s}</li>)}</ul>
                  <div className="links mono">{p.links.map((l) => <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label} ↗</a>)}</div>
                </div>
              </article>
            )
          })}
        </section>

        <Demo />

        <section id="background" className="bg-rows wrap" aria-labelledby="bg-h">
          <div className="sec-head mono" style={{ paddingTop: 0 }}><h2 id="bg-h" style={{ font: 'inherit', margin: 0 }}>Background</h2></div>
          {/* TODO: Pagaya role details. WORK.bullets in content/site.ts is empty; add real work details there, do not invent them. */}
          <div className="bg-row rv"><span className="mono muted">{WORK.dates?.replace('–today', '–now')}</span><h3>{WORK.role}, {WORK.org}</h3><span className="mono muted">Ramat Gan</span></div>
          <div className="bg-row rv"><span className="mono muted">{edu.dates}</span><h3>B.Sc. CS, Reichman University</h3><span className="mono muted">GPA 92</span></div>
          <div className="bg-row rv"><span className="mono muted">Before</span><h3>{mil.role}, IDF. Led a team of 23.</h3><span className="mono muted">Still in reserves</span></div>
        </section>
      </main>

      <footer id="contact" className="foot wrap">
        <h2>Need a system that <em>holds?</em></h2>
        <div className="foot-links mono">
          <a href={SITE.github} target="_blank" rel="noreferrer">GitHub ↗</a>
          <a href={SITE.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>
          <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          <a href={SITE.cv}>CV (PDF)</a>
        </div>
        <small className="mono muted">© 2026 {SITE.name}</small>
      </footer>
    </>
  )
}
