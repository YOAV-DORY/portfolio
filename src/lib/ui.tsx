import type { ReactNode } from 'react'
import { useInView, useScramble } from './motion'
import { useEffect } from 'react'

/** Text that scrambles into place on hover or focus. Wrap links and buttons' labels with it. */
export function Scr({ text, className }: { text: string; className?: string }) {
  const [out, run] = useScramble(text, 500)
  return (
    <span className={className} data-scr onMouseEnter={run} onFocus={run} aria-label={text}>
      <span aria-hidden>{out}</span>
    </span>
  )
}

/** A metric that decodes when it scrolls into view. */
export function Metric({ value, label }: { value: string; label: string }) {
  const [ref, seen] = useInView<HTMLDivElement>()
  const [out, run] = useScramble(value, 450, true)
  useEffect(() => {
    if (seen) run()
    // eslint-disable-next-line
  }, [seen])
  return (
    <div className="metric" ref={ref}>
      <div className="metric-v" aria-label={value}>
        <span aria-hidden>{out}</span>
      </div>
      <div className="metric-l">{label}</div>
    </div>
  )
}

/** Fade-and-rise reveal; content stays visible without JavaScript. */
export function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const [ref, seen] = useInView<HTMLDivElement>()
  return (
    <div ref={ref} className={`rv ${seen ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>
}

/** Technical-drawing connector: dashed line, small circle node at one end, diagonal elbow at the other. */
export function Connector({ className = '', flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg className={`connector ${flip ? 'flip' : ''} ${className}`} viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden>
      <circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
      <path d="M13 8 H300 L360 68 H400" fill="none" stroke="currentColor" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
