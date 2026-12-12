import { useEffect, useRef } from 'react'
import { LANGUAGES, SITE, SKILLS, TRACKS, WORK, type Entry } from '../content/site'
import { ABOUT_REST, AboutText } from './about'

type Row = { key: string; period: string; place: string; role: string; points: string[] }

const [military, education, volunteering] = TRACKS
const row = (key: string, period: string, e: Entry): Row => ({ key, period, place: e.org, role: e.role, points: e.bullets })

// Newest first.
export const RESUME_ROWS: Row[] = [
  row('work', `Today · Work`, WORK),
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
              {r.points.length > 0 && (
                <ul className="tl-points">
                  {r.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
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

/** The CV opens over the page in a sheet from the right; its entries flip in as they scroll into it. */
export function CvPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) {
      if (!d.open) d.showModal()
      d.scrollTop = 0
      document.documentElement.classList.add('modal-open')
      const entries = Array.from(d.querySelectorAll<HTMLElement>('.tl-entry, .resume-head, .resume-intro'))
      entries.forEach((el) => el.classList.remove('is-in'))
      const io = new IntersectionObserver(
        (es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('is-in'), io.unobserve(e.target))),
        { root: d, rootMargin: '0px 0px -12% 0px' },
      )
      // after the sheet has started to slide in, so the first entries play rather than pop
      const t = window.setTimeout(() => entries.forEach((el) => io.observe(el)), 260)
      return () => {
        clearTimeout(t)
        io.disconnect()
      }
    } else if (d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="cv-panel"
      data-lenis-prevent
      aria-labelledby="resume-title"
      onClose={() => {
        document.documentElement.classList.remove('modal-open')
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close() // backdrop click
      }}
    >
      <button type="button" className="cv-close" aria-label="Close CV" onClick={() => ref.current?.close()}>
        ✕
      </button>
      <Resume />
    </dialog>
  )
}
