import { lazy, Suspense, useEffect, useRef } from 'react'
import { FEATURES } from './content/site'
import { pauseOffscreen } from './lib/offscreen'
import { MEDIA, ScrollTrigger } from './motion/gsap'
import { scrollToElement, startSmoothScroll } from './motion/smooth'
import { Contact, Footer } from './sections/Contact'
import { Cv } from './sections/Cv'
import { Hero } from './sections/Hero'
import { Nav } from './sections/Nav'
import { Projects } from './sections/Projects'
import { Tunnel } from './sections/Tunnel'

// Optional game section: off for v1, kept behind FEATURES.play and split into its own chunk.
const Play = FEATURES.play ? lazy(() => import('./sections/Play')) : null

export default function App() {
  const main = useRef<HTMLElement>(null)

  // Any height change (an accordion row opening, a late image) moves every trigger below it, so
  // ScrollTrigger re-measures once the layout has settled.
  useEffect(() => {
    // The first callback counts too: content-visibility sections swap their placeholder size for the
    // real one around first paint, after the triggers were first measured.
    let timer = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
    })
    if (main.current) ro.observe(main.current)
    return () => {
      ro.disconnect()
      window.clearTimeout(timer)
    }
  }, [])

  // Smooth wheel scrolling (Lenis), with motion allowed only.
  useEffect(() => startSmoothScroll(), [])

  // In-page links scroll here (through Lenis when it is on) instead of CSS scroll-behavior, which
  // fights ScrollTrigger's measurements. The scroll waits a frame so a mobile menu can close and
  // unlock scrolling first; focus then moves to the section for keyboard and screen-reader users.
  // Late layout (content-visibility sections getting their real height, pin spacers) can move the
  // target while the scroll runs, so it is re-aligned once the scroll ends.
  useEffect(() => {
    const align = (target: HTMLElement, smooth: boolean) => {
      let tries = 0
      const settle = () => {
        const pad = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(target).scrollMarginTop) || 0)
        if (Math.abs(target.getBoundingClientRect().top - pad) > 3 && tries++ < 3) {
          scrollToElement(target, { smooth: false })
          requestAnimationFrame(() => requestAnimationFrame(settle))
        }
      }
      scrollToElement(target, { smooth, onDone: settle })
    }
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = (e.target as Element | null)?.closest?.('a[href^="#"]')
      const id = link?.getAttribute('href')?.slice(1)
      const target = id ? document.getElementById(id) : null
      if (!target) return
      e.preventDefault()
      requestAnimationFrame(() => {
        align(target, window.matchMedia(MEDIA.motion).matches)
        history.pushState(null, '', `#${id}`)
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
        target.focus({ preventScroll: true })
      })
    }
    // A fresh load with a hash: the browser jumped before pins and placeholders existed, so land it
    // again once the page has loaded and ScrollTrigger has measured.
    const onLoad = () => {
      const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null
      if (!target) return
      window.setTimeout(() => {
        ScrollTrigger.refresh()
        align(target, false)
      }, 300)
    }
    if (document.readyState === 'complete') onLoad()
    else window.addEventListener('load', onLoad, { once: true })
    document.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('click', onClick)
      window.removeEventListener('load', onLoad)
    }
  }, [])

  // Infinite CSS animations (marquees, the status ping) only run while on screen.
  useEffect(() => {
    const offs = Array.from(document.querySelectorAll('[data-pause-offscreen]'), (el) => pauseOffscreen(el))
    return () => offs.forEach((off) => off())
  }, [])

  // Images are lazy so the first paint stays light, but a fast scroller can outrun lazy loading. Once
  // the page has loaded and the browser is idle, the rest are fetched in the background.
  useEffect(() => {
    const warm = () =>
      document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => {
        img.loading = 'eager'
      })
    const idle = (fn: () => void) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(fn, { timeout: 4000 }) : window.setTimeout(fn, 1500))
    const onLoad = () => window.setTimeout(() => idle(warm), 1200)
    if (document.readyState === 'complete') onLoad()
    else window.addEventListener('load', onLoad, { once: true })
    return () => window.removeEventListener('load', onLoad)
  }, [])

  return (
    <>
      <Nav />
      <main ref={main}>
        <Hero />
        <Cv />
        <Tunnel />
        <Projects />
        {Play && (
          <Suspense fallback={null}>
            <Play />
          </Suspense>
        )}
        <Contact />
      </main>
      <Footer />
    </>
  )
}
