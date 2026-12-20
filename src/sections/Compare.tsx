import { Eyebrow, Reveal } from '../lib/ui'

// Claims use only facts from src/content/site.ts and src/content/projects.ts.
const ROWS = [
  { label: 'Proof', me: '537 tests, sourced numbers.', meSub: 'PermissionGuard runs 537 passing tests in CI. Every figure here comes from a repo or its README.', them: 'Claims with nothing to check' },
  { label: 'Evidence', me: 'Real screenshots.', meSub: 'Live products and terminal recordings captured from the repos, not decorated mockups.', them: 'Mockups of imagined products' },
  { label: 'Systems', me: 'Systems that decide and explain.', meSub: 'An allow/deny/ask gate, SHAP reason codes on every credit decision, a source shown for every story.', them: 'Static pages that only describe' },
  { label: 'Experience', me: 'Production and reserves duty.', meSub: 'Backend engineer at Pagaya. Combat ICT Officer who led a team of 23 and still serves in the reserves.', them: 'Coursework only' },
]

export function Compare() {
  return (
    <section className="sec" id="compare">
      <div className="wrap">
        <Reveal>
          <Eyebrow>05 · Comparison</Eyebrow>
          <h2 className="h2">
            Built to be <span className="accent">checked.</span>
          </h2>
        </Reveal>
        <div className="cmp" role="table" aria-label="Me compared with a typical portfolio">
          <div className="cmp-row cmp-head" role="row">
            <span role="columnheader" />
            <span role="columnheader" className="mono-cap">Me</span>
            <span role="columnheader" className="mono-cap red">Typical portfolio</span>
          </div>
          {ROWS.map((r, i) => (
            <Reveal key={r.label} delay={i * 80}>
              <div className="cmp-row" role="row">
                <span role="rowheader" className="mono-cap">{r.label}</span>
                <div role="cell" className="cmp-me"><b>{r.me}</b><p>{r.meSub}</p></div>
                <div role="cell" className="cmp-them"><span aria-hidden>×</span> {r.them}</div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
