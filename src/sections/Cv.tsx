import { Eyebrow, Reveal, Scr } from '../lib/ui'
import { LANGUAGES, SITE, TRACKS, WORK } from '../content/site'

// TODO: Pagaya work bullets are empty in src/content/site.ts (WORK.bullets); add them there, not here.
const ROWS = [
  { when: `${WORK.dates?.replace('–today', '–now')}`, title: `${WORK.role}, ${WORK.org}`, text: WORK.bullets[0] ?? 'Backend engineer at Pagaya.' },
  { when: TRACKS[1].entries[0].dates ?? '', title: 'B.Sc. Computer Science & Entrepreneurship, Reichman University', text: 'GPA 92 after the first year. Combined CS and Entrepreneurship track.' },
  { when: 'Before', title: 'Combat ICT Officer, IDF', text: 'Led a team of 23 and delivered 10+ end-to-end technology projects. Still serving in the reserves as a Captain.' },
]

export function Cv() {
  return (
    <section className="sec" id="cv">
      <div className="wrap">
        <Reveal>
          <Eyebrow>05 · Background</Eyebrow>
          <h2 className="h2">Where I've <span className="accent">worked.</span></h2>
        </Reveal>
        <ul className="rows">
          {ROWS.map((r) => (
            <li className="row" key={r.title}>
              <span className="mono-cap">{r.when}</span>
              <h3 className="row-t">{r.title}</h3>
              <p className="gray">{r.text}</p>
            </li>
          ))}
        </ul>
        <p className="mono-cap dim">{LANGUAGES}</p>
        <a className="link-mono" href={SITE.cv}><Scr text="Download the full CV (PDF) ↗" /></a>
      </div>
    </section>
  )
}
