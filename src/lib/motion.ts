import { useEffect, useRef, useState } from 'react'

const GLYPHS = '01<>/\\|[]{}+-=*#%&$@'
const DIGITS = '0123456789'

/** True when the visitor asked for less motion. Always false on the server and on first render. */
export function useReducedMotion() {
  const [r, setR] = useState(false)
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setR(q.matches)
    f()
    q.addEventListener('change', f)
    return () => q.removeEventListener('change', f)
  }, [])
  return r
}

/** True below the tablet breakpoint: pinned sections and heavy effects fall back there. */
export function useCompact() {
  const [c, setC] = useState(false)
  useEffect(() => {
    const q = matchMedia('(max-width: 820px)')
    const f = () => setC(q.matches)
    f()
    q.addEventListener('change', f)
    return () => q.removeEventListener('change', f)
  }, [])
  return c
}

/**
 * The one scramble function: characters resolve left to right into `target`, the rest flicker.
 * Returns a cancel function. `set` receives each frame's text.
 */
export function scramble(target: string, set: (s: string) => void, ms = 700, numeric = false) {
  let raf = 0
  const t0 = performance.now()
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / ms)
    const fixed = Math.floor(k * target.length)
    let out = target.slice(0, fixed)
    for (let i = fixed; i < target.length; i++) {
      const c = target[i]
      out += c === ' ' || (numeric && !/\d/.test(c)) ? c : numeric ? DIGITS[Math.floor(Math.random() * 10)] : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
    }
    set(k >= 1 ? target : out)
    if (k < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  return () => cancelAnimationFrame(raf)
}

/** Scramble state for a piece of text. `run()` plays it; skipped under reduced motion. */
export function useScramble(text: string, ms = 700, numeric = false) {
  const [scr, setOut] = useState<string | null>(null)
  const cancel = useRef<() => void>(() => {})
  const reduced = useReducedMotion()
  useEffect(() => {
    return () => cancel.current()
  }, [text])
  const run = () => {
    if (reduced) return
    cancel.current()
    cancel.current = scramble(text, setOut, ms, numeric)
  }
  return [scr ?? text, run] as const
}

/** Fires once when the element first enters the viewport. */
export function useInView<T extends HTMLElement>(margin = '0px 0px -3% 0px') {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!('IntersectionObserver' in window)) return queueMicrotask(() => setSeen(true))
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { rootMargin: margin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [margin])
  return [ref, seen] as const
}

/** 0..1 progress through a tall section, for pinned scroll scenes. */
export function useSectionProgress<T extends HTMLElement>(enabled: boolean) {
  const ref = useRef<T>(null)
  const [p, setP] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let raf = 0
    const read = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const span = r.height - innerHeight
      setP(span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0)
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    read()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => {
      removeEventListener('scroll', on)
      removeEventListener('resize', on)
      cancelAnimationFrame(raf)
    }
  }, [enabled])
  return [ref, p] as const
}
