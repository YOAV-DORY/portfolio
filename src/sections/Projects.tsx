import { Connector, Eyebrow, Metric, Reveal, Scr } from '../lib/ui'
import { PROJECTS } from '../content/projects'

const fmt = (n: { value: number; decimals?: number; suffix?: string }) => n.value.toLocaleString('en-US', { minimumFractionDigits: n.decimals ?? 0, maximumFractionDigits: n.decimals ?? 0 }) + (n.suffix ?? '')

// Short copy for the columns; full claims stay in src/content/projects.ts.
const VIEW: Record<string, { img?: string; alt?: string; blurb: string; note?: string }> = {
  'project-1': { img: '/media/permissionguard/injection.webp', alt: 'Terminal recording of the prompt-injection demo: the guard blocks a piped script and an SSH key read.', blurb: 'A permission layer between an AI assistant and its tools. Every action is allowed, denied, or put to a human.' },
  'project-2': { blurb: 'A credit-risk model you can see inside. Every approve or decline comes with its reasons.', note: 'Student project on public data; the live demo uses synthetic applicants.' },
  'project-3': { img: '/media/eastwire/map-1440.webp', alt: 'EastWire map page: city pins and clusters across Asia beside a list of stories.', blurb: 'English-language news from China, India, South Korea and Japan, on a map, with every source shown.' },
}

const GLASSBOX_CODE = [
  ['def ', 'cost_based_threshold', '(lgd, margin):'],
  ['    return ', 'margin / (margin + lgd)', ''],
  ['', '', ''],
  ['def ', 'decide', '(p_default, threshold):'],
  ['    return ', '"approve" if p_default < threshold', ''],
  ['           ', 'else "decline"', ''],
]

function CodeShot() {
  return (
    <div className="codeshot" role="img" aria-label="glassbox decision.py: the lending policy is a cost-based threshold, margin divided by margin plus loss given default, and approve when the probability of default is below it.">
      <p className="mono-cap">src/credit_risk/decision.py</p>
      <pre aria-hidden>
        {GLASSBOX_CODE.map((l, i) => (
          <span key={i} className="cl">{l[0]}<b>{l[1]}</b>{l[2]}{'\n'}</span>
        ))}
      </pre>
    </div>
  )
}

export function Projects() {
  return (
    <section className="sec" id="projects">
      <div className="wrap">
        <Reveal>
          <Eyebrow>03 · Projects</Eyebrow>
          <h2 className="h2 h2-sm">Three projects, <span className="accent">in the open.</span></h2>
        </Reveal>
        <div className="proj-grid">
          {PROJECTS.map((p, i) => {
            const v = VIEW[p.id]
            return (
              <Reveal key={p.id} className="proj" delay={i * 100}>
                <div className="proj-shot">{v.img ? <img src={v.img} alt={v.alt} loading="lazy" decoding="async" /> : <CodeShot />}</div>
                <h3 className="h3">{p.title}</h3>
                <p className="gray">{v.blurb}</p>
                <div className="metrics">
                  {p.numbers.slice(0, 2).map((n) => <Metric key={n.label} value={fmt(n)} label={n.label} />)}
                </div>
                <div className="proj-links">
                  {p.links.map((l) => <a key={l.href} className="link-mono" href={l.href} target="_blank" rel="noreferrer"><Scr text={`${l.label} ↗`} /></a>)}
                </div>
                {v.note && <p className="note">{v.note}</p>}
              </Reveal>
            )
          })}
        </div>
      </div>
      <Connector className="conn-bottom" flip />
    </section>
  )
}
