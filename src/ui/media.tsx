import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { GalleryItem, Media } from '../content/projects'
import { BrowserFrame, PhoneFrame, Plain, TerminalFrame } from '../components/frames'
import { VideoSlot } from '../components/VideoSlot'
import { EnlargeButton, Zoomable } from '../components/Zoomable'
import { CodeCard } from '../visuals/CodeCard'
import { ResponsiveDiagram } from '../visuals/Diagrams'

const motionOk = () => window.matchMedia('(prefers-reduced-motion: no-preference)').matches

/** A project's main screen recording or screenshot sequence, in its device frame. */
export function HeroMedia({ media }: { media: Media }) {
  const frame = (node: ReactNode) => <div className="relative aspect-[16/10] overflow-hidden">{node}</div>
  if (media.kind === 'video') {
    const slot = frame(
      <>
        <VideoSlot src={media.src} poster={media.poster} alt={media.alt} startAt={media.frame === 'terminal' ? 4.5 : 0} />
        {media.frame === 'terminal' && <EnlargeButton src={media.poster} alt={media.alt} width={1280} height={912} className="md:hidden" />}
      </>,
    )
    return media.frame === 'terminal' ? <TerminalFrame title="~/PermissionGuard">{slot}</TerminalFrame> : <BrowserFrame url={media.url}>{slot}</BrowserFrame>
  }
  return <BrowserFrame url={media.url}>{frame(<Sequence frames={media.frames} />)}</BrowserFrame>
}

/** Screenshot sequence: cross-fades through real screenshots while visible (motion allowed). */
function Sequence({ frames }: { frames: Array<{ src: string; alt: string }> }) {
  const [index, setIndex] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el || !motionOk()) return
    let timer = 0
    const io = new IntersectionObserver(([e]) => {
      window.clearInterval(timer)
      if (e.isIntersecting) timer = window.setInterval(() => setIndex((i) => (i + 1) % frames.length), 3200)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearInterval(timer)
    }
  }, [frames.length])
  return (
    <>
      <div ref={root} className="sequence absolute inset-x-0 top-0 h-[114%]">
        {frames.map((f, i) => (
          <img
            key={f.src}
            src={f.src}
            alt={i === 0 ? f.alt : ''}
            aria-hidden={i === 0 ? undefined : true}
            width={1440}
            height={1026}
            loading="lazy"
            decoding="async"
            className={`absolute inset-0 size-full object-cover object-top ${i === index ? 'opacity-100' : 'opacity-0'}`}
          />
        ))}
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/60 px-2 py-1.5" aria-hidden="true">
        {frames.map((f, i) => (
          <span key={f.src} className={`h-[3px] rounded-full transition-all duration-500 ${i === index ? 'w-6 bg-tint' : 'w-2 bg-white/40'}`} />
        ))}
      </div>
    </>
  )
}

export function GalleryVisual({ item }: { item: GalleryItem }) {
  switch (item.kind) {
    case 'desktop': {
      const [w, h] = item.size ?? [1440, 900]
      const img = <Zoomable src={item.src} alt={item.alt} width={w} height={h} />
      return item.url ? <BrowserFrame url={item.url}>{img}</BrowserFrame> : <Plain>{img}</Plain>
    }
    case 'phone':
      return (
        <div className="flex items-center justify-center rounded-3xl border border-white/10 bg-white/[0.02] px-6 py-6">
          <PhoneFrame className="max-w-[220px]">
            <img src={item.src} alt={item.alt} width={780} height={1688} loading="lazy" decoding="async" className="block h-auto w-full" />
          </PhoneFrame>
        </div>
      )
    case 'diagram':
      return (
        <div className="flex items-center overflow-hidden rounded-2xl border border-white/10 bg-[#08080a]">
          <ResponsiveDiagram name={item.diagram} title={item.caption} />
        </div>
      )
    case 'code':
      return <CodeCard file={item.file} lang={item.lang} code={item.code} />
  }
}
