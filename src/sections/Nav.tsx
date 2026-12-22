import { useEffect, useState } from 'react'
import { SITE } from '../content/site'
import { Scr } from '../lib/ui'

/** Full-width bar at the top; past the first scroll it converges into a fixed centred pill. */
export function Nav() {
  const [pill, setPill] = useState(false)
  useEffect(() => {
    const on = () => setPill(scrollY > 48)
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])
  return (
    <header className={`nav ${pill ? 'is-pill' : ''}`}>
      <a className="nav-logo" href="#top" aria-label={`${SITE.name}, back to top`}>
        <span className="nav-mark" aria-hidden />
        <Scr text="YOAV DORY" />
      </a>
      <a className="btn btn-sm btn-green" href="#contact">
        <Scr text="Contact" />
      </a>
    </header>
  )
}
