import { useEffect, useRef, useState } from 'react'
import { PROJECTS, type Project } from '../content/projects'
import { GalleryVisual, HeroMedia } from './media'

const fmt = (n: Project['numbers'][number]) =>
  n.value.toLocaleString('en-US', { minimumFractionDigits: n.decimals ?? 0, maximumFractionDigits: n.decimals ?? 0 }) + (n.suffix ?? '')

// Darker version of each project's tint, readable as text on the paper cards.
const INK: Record<string, string> = { '#7ee2a8': '#1f8a57', '#8fa2ff': '#3c4fc4', '#ff5f7e': '#c8284c' }

// What each live scene shows, in a line under it.
const SCENE_CAPTION: Record<string, string> = {
  'project-1': 'Every tool call meets the gate: allowed, denied or put to a human, and every decision is chained into the audit log',
  'project-2': 'Each applicant at their default risk against the 14.3% cut-off, with the reasons behind one decision',
  'project-3': 'Stories pinned to 170 cities in China, India, South Korea and Japan, each traced back to its source',
}

const cover = (p: Project) => (p.hero.kind === 'video' ? p.hero.poster : p.hero.frames[0].src)

export function Works({ onOpen }: { onOpen: (id: string) => void }) {
  return (
    <section className="works" id="projects" aria-labelledby="works-title">
      <div className="wk-gallery" data-works>
        <div className="wk-gallery-sticky">
          <h2 className="wk-gallery-title" id="works-title">
            Projects
          </h2>
          <canvas className="wk-scene" data-wk-scene aria-hidden="true" />
          <ol className="wk-track" data-track>
            {PROJECTS.map((p) => (
              <li
                className="wk-card"
                key={p.id}
                data-card={p.id}
                style={{ ['--tint' as string]: p.tint, ['--tint-ink' as string]: INK[p.tint] ?? 'var(--sn-accent)' }}
              >
                <div className="wk-visual" data-visual={p.id} data-cursor="Open" aria-hidden="true" onClick={() => onOpen(p.id)}>
                  <p className="wk-visual-cap">
                    <span>{p.number}</span>
                    {SCENE_CAPTION[p.id]}
                  </p>
                </div>
                <div className="wk-card-body">
                <div className="wk-card-top">
                  <div>
                    <span className="wk-card-no">{p.number} / 0{PROJECTS.length}</span>
                    <h3 className="wk-card-title" id={`wk-${p.id}-t`}>
                      {p.title[0]}
                      <em>{p.title[1]}</em>
                    </h3>
                    <span className="wk-card-tagline">{p.pitch}</span>
                  </div>
                  <button type="button" className="wk-card-cover" data-cursor="Open" tabIndex={-1} aria-hidden="true" onClick={() => onOpen(p.id)} aria-label={`Open ${p.title.join('')}`}>
                    <img src={cover(p)} alt="" width={1280} height={912} loading="lazy" decoding="async" />
                  </button>
                </div>
                <ul className="wk-list">
                  {p.numbers.map((n) => (
                    <li className="wk-line" key={n.label}>
                      <span className="wk-line-name">{n.label}</span>
                      <span className="wk-line-num">{fmt(n)}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" className="wk-open" aria-describedby={`wk-${p.id}-t`} onClick={() => onOpen(p.id)}>
                  Open the project <span aria-hidden="true">→</span>
                </button>
                <div className="wk-foot">
                  <p className="wk-foot-line">
                    <span className="wk-foot-label">Stack</span>
                    {p.stack.join(' · ')}
                  </p>
                  <p className="wk-foot-line">
                    <span className="wk-foot-label">Links</span>
                    {p.links.map((l) => (
                      <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
                        {l.label}
                      </a>
                    ))}
                  </p>
                </div>
                </div>
              </li>
            ))}
          </ol>
          <div className="wk-progress" aria-hidden="true">
            <div className="wk-progress-fill" data-progress />
          </div>
          <p className="wk-hint" aria-hidden="true">
            Keep scrolling
          </p>
        </div>
      </div>
    </section>
  )
}

/** Full-screen project view: the screen recording, what it does, the numbers, the gallery. */
export function ProjectDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [shown, setShown] = useState<string | null>(null)
  const p = PROJECTS.find((x) => x.id === (id ?? shown))

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (id) {
      setShown(id)
      if (!d.open) d.showModal()
      d.scrollTop = 0
      document.documentElement.classList.add('modal-open')
    } else if (d.open) {
      d.close()
    }
  }, [id])

  return (
    <dialog
      ref={ref}
      className="wk-detail"
      data-lenis-prevent
      aria-labelledby="wk-detail-title"
      onClose={() => {
        document.documentElement.classList.remove('modal-open')
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close() // backdrop click
      }}
      style={p ? { ['--tint' as string]: p.tint } : undefined}
    >
      {p && (
        <>
          <button type="button" className="wk-detail-close" aria-label="Close project" onClick={() => ref.current?.close()}>
            ✕
          </button>
          <div className="wk-detail-banner">
            <HeroMedia media={p.hero} />
          </div>
          <article className="wk-detail-article">
            <header className="wk-detail-head">
              <p className="wk-detail-no">PROJECT {p.number}</p>
              <h2 className="wk-detail-title" id="wk-detail-title">
                {p.title[0]}
                <em>{p.title[1]}</em>
              </h2>
              <p className="wk-detail-sub">{p.pitch}</p>
              <div className="wk-detail-links">
                {p.links.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className={l.primary ? 'is-primary' : undefined}>
                    {l.label} ↗
                  </a>
                ))}
              </div>
              <ul className="wk-detail-tags" aria-label="Stack">
                {p.stack.map((s) => (
                  <li className="wk-badge" key={s}>
                    {s}
                  </li>
                ))}
              </ul>
            </header>
            {p.note && <p className="wk-note">{p.note}</p>}
            <section className="wk-sec">
              <h3 className="wk-sec-head">What it does</h3>
              <ul className="wk-does">
                {p.does.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </section>
            <section className="wk-sec">
              <h3 className="wk-sec-head">In numbers</h3>
              <ul className="wk-nums">
                {p.numbers.map((n) => (
                  <li key={n.label}>
                    <strong>{fmt(n)}</strong>
                    <span>{n.label}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="wk-sec">
              <h3 className="wk-sec-head">Inside the project</h3>
              <ul className="wk-gallery-list">
                {p.gallery.map((g, i) => (
                  <li key={i}>
                    <figure>
                      <GalleryVisual item={g} />
                      <figcaption>{g.caption}</figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </section>
          </article>
        </>
      )}
    </dialog>
  )
}
