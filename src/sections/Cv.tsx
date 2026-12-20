import { Eyebrow, Metric, Reveal, Scr } from '../lib/ui'
import { LANGUAGES, SITE, SKILLS, TRACKS, WORK } from '../content/site'

// TODO: Pagaya work bullets are empty in src/content/site.ts (WORK.bullets); add them there, not here.
const [military, education, volunteering] = TRACKS
const [idf, reserves] = military.entries
const [degree] = education.entries
const [youth] = volunteering.entries

const ROWS = [
  { when: '2026 – now', role: WORK.role, org: WORK.org, lines: WORK.bullets.length ? WORK.bullets.slice(0, 3) : ['Backend engineer working on integration and communication systems.'] },
  { when: 'Reserves', role: reserves.role, org: reserves.org, lines: reserves.bullets },
  { when: degree.dates ?? '', role: degree.role, org: degree.org, lines: [degree.bullets[0], degree.bullets[1], 'Psychometric score: 713.'] },
  { when: idf.dates ?? '', role: idf.role, org: idf.org, lines: idf.bullets.slice(0, 3) },
  { when: youth.dates ?? '', role: youth.role, org: youth.org, lines: youth.bullets },
]

const NUMBERS = [
  { value: '23', label: 'people led as a Combat ICT Officer' },
  { value: '10+', label: 'end-to-end projects delivered' },
  { value: '92', label: 'GPA after the first year' },
  { value: '537', label: 'tests passing in PermissionGuard' },
]

export function Cv() {
  return (
    <section className="sec" id="cv">
      <div className="wrap">
        <Reveal>
          <Eyebrow>02 · Background</Eyebrow>
          <h2 className="h2">Where I've <span className="accent">worked and learned.</span></h2>
        </Reveal>
        <div className="numstrip">
          {NUMBERS.map((n) => (
            <Metric key={n.label} value={n.value} label={n.label} />
          ))}
        </div>
        <ul className="rows">
          {ROWS.map((r) => (
            <li key={r.role + r.org}>
              <Reveal className="row">
                <span className="mono-cap">{r.when}</span>
                <div>
                  <h3 className="row-t">{r.role}</h3>
                  <p className="mono-cap row-org">{r.org}</p>
                </div>
                <ul className="row-lines gray">
                  {r.lines.map((l) => <li key={l}>{l}</li>)}
                </ul>
              </Reveal>
            </li>
          ))}
        </ul>
        <Reveal className="skills">
          <p className="mono-cap">Skills</p>
          <div className="skill-grid">
            {SKILLS.map((s) => (
              <div key={s.label}>
                <p className="skill-h">{s.label}</p>
                <div className="tags">{s.items.map((t) => <span key={t} className="tag">{t.toUpperCase()}</span>)}</div>
              </div>
            ))}
          </div>
        </Reveal>
        <p className="mono-cap dim">{LANGUAGES}</p>
        <a className="link-mono cv-dl" href={SITE.cv}><Scr text="Download the full CV (PDF) ↗" /></a>
      </div>
    </section>
  )
}
