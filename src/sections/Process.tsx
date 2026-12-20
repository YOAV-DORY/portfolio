import { Eyebrow } from '../lib/ui'
import { useCompact, useReducedMotion, useSectionProgress } from '../lib/motion'

const STAGES = [
  { name: 'Understand', tags: ['SOURCES', 'THREAT MODEL'], text: 'Read the rules before the code. EastWire starts from 61 publisher domains reviewed, 16 allowed.', stat: '61', statL: 'domains reviewed', img: '/media/eastwire/sources-1440.webp', alt: 'EastWire sources page listing where the news comes from and the terms checked for each source.' },
  { name: 'Design the gate', tags: ['POLICY', 'FAIL CLOSED'], text: 'Decide what is allowed, what asks a human, what is denied. Unknown programs are denied by default.', stat: '3', statL: 'verdicts: allow, ask, deny', img: '/media/permissionguard/poster.webp', alt: 'Terminal showing PermissionGuard allowing a read, asking about a delete and denying rm -rf.' },
  { name: 'Build', tags: ['PYTHON', 'JAVA', 'REACT'], text: 'Keep the core small. The glassbox lending policy is two lines of maths, explained per decision with SHAP.', stat: '0.763', statL: 'test ROC-AUC', img: '/media/glassbox/desk-1440.webp', alt: 'glassbox decision desk showing probability of default and the factors raising and lowering risk.' },
  { name: 'Prove it', tags: ['PYTEST', 'CI', 'XFAIL'], text: 'Tests, CI on two operating systems, and known attacks pinned as xfail so nothing is hidden.', stat: '537', statL: 'tests passing', img: '/media/permissionguard/injection.webp', alt: 'Terminal recording of the prompt-injection demo in which the guard blocks both attacks.' },
]

function Panel({ s, i }: { s: (typeof STAGES)[number]; i: number }) {
  return (
    <>
      <span className="spine-name mono-cap" aria-hidden>0{i + 1} · {s.name}</span>
      <div className="panel-body">
        <p className="mono-cap">Stage 0{i + 1}</p>
        <h3 className="h3">{s.name}</h3>
        <div className="tags">{s.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
        <p className="panel-text">{s.text}</p>
        <div className="datacard">
          <div className="iso"><img src={s.img} alt={s.alt} loading="lazy" decoding="async" /></div>
          <div className="stat">
            <div className="metric-v">{s.stat}</div>
            <div className="metric-l">{s.statL}</div>
          </div>
        </div>
      </div>
    </>
  )
}

export function Process() {
  const compact = useCompact()
  const reduced = useReducedMotion()
  const pinned = !compact && !reduced
  const [ref, p] = useSectionProgress<HTMLElement>(pinned)
  const active = Math.min(STAGES.length - 1, Math.floor(p * STAGES.length))
  return (
    <section className={`proc ${pinned ? 'is-pinned' : ''}`} id="process" ref={ref}>
      <div className="proc-stick">
        <div className="wrap proc-head">
          <Eyebrow>03 · How I build</Eyebrow>
          <h2 className="h2">Four stages, <span className="accent">no skipping.</span></h2>
        </div>
        <div className="proc-track">
          {STAGES.map((s, i) => (
            <article key={s.name} className={`panel ${pinned ? (i < active ? 'past' : i === active ? 'now' : i === active + 1 ? 'next' : 'later') : 'now'}`} aria-label={s.name}>
              <Panel s={s} i={i} />
            </article>
          ))}
        </div>
        <div className="proc-prog wrap" aria-hidden>
          {STAGES.map((s, i) => <i key={s.name} className={i === active ? 'on' : ''} />)}
        </div>
      </div>
    </section>
  )
}
