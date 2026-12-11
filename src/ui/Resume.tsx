import { LANGUAGES, SITE, SKILLS, TRACKS, type Entry } from '../content/site'
import { ABOUT_REST, AboutText } from './about'

type Row = { key: string; period: string; place: string; role: string; points: string[] }

const [military, education, volunteering] = TRACKS
const row = (key: string, period: string, e: Entry): Row => ({ key, period, place: e.org, role: e.role, points: e.bullets })

// Newest first. Each entry is one camera stop (see scene/plan.ts).
export const RESUME_ROWS: Row[] = [
  row('education', `${education.entries[0].dates} · ${education.title}`, education.entries[0]),
  row('reserves', `Today · ${military.title}`, military.entries[1]),
  row('officer', `${military.entries[0].dates} · ${military.title}`, military.entries[0]),
  row('volunteering', `${volunteering.entries[0].dates} · ${volunteering.title}`, volunteering.entries[0]),
]

export function Resume() {
  return (
    <section className="resume" id="cv" aria-labelledby="resume-title">
      <div className="resume-head">
        <h2 className="resume-title" id="resume-title">
          Resume
        </h2>
        <a className="resume-cv" href={SITE.cv} download="Yoav-Dory-CV.pdf">
          Download CV (PDF)
        </a>
      </div>
      <p className="resume-intro">
        <AboutText segs={ABOUT_REST} />
      </p>
      <ol className="timeline">
        {RESUME_ROWS.map((r) => (
          <li className="tl-entry" key={r.key} data-stop>
            <span className="tl-dot" aria-hidden="true" />
            <div className="tl-card">
              <p className="tl-period">{r.period}</p>
              <h3 className="tl-place">{r.place}</h3>
              <p className="tl-role">{r.role}</p>
              <ul className="tl-points">
                {r.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
        <li className="tl-entry" data-stop>
          <span className="tl-dot" aria-hidden="true" />
          <div className="tl-card">
            <p className="tl-period">Toolkit</p>
            <h3 className="tl-place">Skills</h3>
            <p className="tl-role">{LANGUAGES}</p>
            {SKILLS.map((g) => (
              <div className="tl-group" key={g.label}>
                <h4 className="tl-group-head">{g.label}</h4>
                <ul className="tl-chips">
                  {g.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </li>
      </ol>
    </section>
  )
}
