import Lenis from 'lenis'
import { gsap, MEDIA, ScrollTrigger } from './gsap'

// Smooth-scroll foundation (Lenis), only for wheel input and only with motion allowed. Touch and
// keyboard scrolling stay native, the native scrollbar stays, and reduced motion gets no smoothing.
// Lenis runs on GSAP's ticker (the site's one animation loop), and only while a smoothed scroll is
// actually moving, so an idle page has no running frame loop.

let lenis: Lenis | null = null
let ticking = false
let idleFrames = 0

export const getLenis = () => lenis

function tick(time: number) {
  if (!lenis) return
  lenis.raf(time * 1000)
  idleFrames = lenis.isScrolling ? 0 : idleFrames + 1
  if (idleFrames > 3) {
    ticking = false
    gsap.ticker.remove(tick)
  }
}

/** Start the frame loop (wheel input, programmatic scrollTo). */
export function wakeSmoothScroll() {
  if (!lenis || ticking) return
  ticking = true
  idleFrames = 0
  gsap.ticker.add(tick)
}

export function startSmoothScroll() {
  if (lenis || typeof window === 'undefined' || !window.matchMedia(MEDIA.motion).matches) return () => {}
  const html = document.documentElement
  // The site locks scrolling with overflow: hidden on <html> (intro, menu, dialogs). Lenis scrolls
  // programmatically and would ignore that, so it skips wheel input while a lock is on.
  const locked = () => html.classList.contains('intro-lock') || html.style.overflow === 'hidden'
  lenis = new Lenis({
    lerp: 0.11, // a little weight, never floaty
    smoothWheel: true,
    syncTouch: false,
    autoRaf: false,
    anchors: false, // App handles in-page links (it knows about the header and late layout)
    virtualScroll: () => !locked(),
    prevent: (node) => Boolean(node.closest?.('[data-lenis-prevent], dialog, #mobile-menu')),
  })
  lenis.on('scroll', ScrollTrigger.update)
  const onWheel = () => wakeSmoothScroll()
  window.addEventListener('wheel', onWheel, { passive: true })
  return () => {
    window.removeEventListener('wheel', onWheel)
    gsap.ticker.remove(tick)
    ticking = false
    lenis?.destroy()
    lenis = null
  }
}

/** Scroll to an element: smoothed through Lenis when it is active, native otherwise. */
export function scrollToElement(target: HTMLElement, { smooth, onDone }: { smooth: boolean; onDone?: () => void }) {
  const pad = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(target).scrollMarginTop) || 0)
  if (lenis && smooth) {
    lenis.scrollTo(target, { offset: -pad, duration: 1.1, onComplete: () => onDone?.() })
    wakeSmoothScroll()
    return
  }
  lenis?.scrollTo(target, { offset: -pad, immediate: true, force: true })
  if (!lenis) target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
  if (!smooth) onDone?.()
  else if ('onscrollend' in document.documentElement) window.addEventListener('scrollend', () => onDone?.(), { once: true })
  else window.setTimeout(() => onDone?.(), 900)
}
