import { Eyebrow, Reveal } from '../lib/ui'
import { LANGUAGES, SKILLS, TRACKS, WORK } from '../content/site'

// TODO: Pagaya work bullets are empty in src/content/site.ts (WORK.bullets); add them there, not here.
const [military, education] = TRACKS
const [idf, reserves] = military.entries
const [degree] = education.entries

const ROWS = [
  { when: '2026 – now', role: WORK.role, org: WORK.org, lines: WORK.bullets.length ? WORK.bullets.slice(0, 2) : ['Backend engineer working on integration and communication systems.'] },
  { when: degree.dates ?? '', role: degree.role, org: degree.org, lines: ['GPA 92 after the first year.', degree.bullets[1]] },
  { when: 'Reserves', role: reserves.role, org: reserves.org, lines: [reserves.bullets[0]] },
  { when: idf.dates ?? '', role: idf.role, org: idf.org, lines: [idf.bullets[1], idf.bullets[0]] },
]

export function Cv() {
  return (
    <section className="sec" id="cv">
      <div className="wrap">
        <Reveal>
          <Eyebrow>02 · Background</Eyebrow>
          <h2 className="h2 h2-sm">Work, study, <span className="accent">service.</span></h2>
        </Reveal>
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
      </div>
    </section>
  )
}
