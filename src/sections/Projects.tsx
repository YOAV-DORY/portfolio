import { Connector, Eyebrow, Metric, Reveal, Scr } from '../lib/ui'
import { PROJECTS } from '../content/projects'

const VIEW: Record<string, { img: string; alt: string }> = {
  'project-1': { img: '/media/permissionguard/injection.webp', alt: 'Terminal recording of the prompt-injection demo: the guard blocks a piped script and an SSH key read.' },
  'project-2': { img: '/media/glassbox/desk-1440.webp', alt: 'glassbox decision desk: probability of default, approve under the cut-off, and the factors behind it.' },
  'project-3': { img: '/media/eastwire/map-1440.webp', alt: 'EastWire map page: city pins and clusters across Asia beside a list of stories.' },
}
const fmt = (n: { value: number; decimals?: number; suffix?: string }) => n.value.toLocaleString('en-US', { minimumFractionDigits: n.decimals ?? 0, maximumFractionDigits: n.decimals ?? 0 }) + (n.suffix ?? '')

export function Projects() {
  return (
    <section className="sec" id="projects">
      <div className="wrap">
        <Reveal>
          <Eyebrow>04 · Projects</Eyebrow>
          <h2 className="h2">Three systems, <span className="accent">in the open.</span></h2>
        </Reveal>
        <div className="proj-grid">
          {PROJECTS.map((p, i) => (
            <Reveal key={p.id} className="proj" delay={i * 100}>
              <div className="tags">{p.stack.slice(0, 3).map((t) => <span key={t} className="tag">{t.toUpperCase()}</span>)}</div>
              <div className="proj-shot"><img className={p.id === 'project-2' ? 'shot-light' : undefined} src={VIEW[p.id].img} alt={VIEW[p.id].alt} loading="lazy" decoding="async" /></div>
              <h3 className="h3">{p.title}</h3>
              <p className="gray">{p.pitch}</p>
              <div className="metrics">
                {p.numbers.slice(0, 2).map((n) => <Metric key={n.label} value={fmt(n)} label={n.label} />)}
              </div>
              <div className="proj-links">
                {p.links.map((l) => <a key={l.href} className="link-mono" href={l.href} target="_blank" rel="noreferrer"><Scr text={`${l.label} ↗`} /></a>)}
              </div>
              {p.note && <p className="note">{p.note}</p>}
            </Reveal>
          ))}
        </div>
      </div>
      <Connector className="conn-bottom" flip />
    </section>
  )
}
