import { useEffect } from 'react'
import { Nav } from './sections/Nav'
import { Hero } from './sections/Hero'
import { Agent } from './sections/Agent'
import { Compare } from './sections/Compare'
import { About } from './sections/About'
import { Projects } from './sections/Projects'
import { Cv } from './sections/Cv'
import { Cta, Footer } from './sections/Closing'

export default function App() {
  // Reveal styles only apply once JS has run (class set here), so no-JS visitors see everything.
  useEffect(() => {
    document.documentElement.classList.add('js')
  }, [])
  return (
    <>
      <a className="skip" href="#guard">Skip to content</a>
      <Nav />
      <main>
        <Hero />
        <About />
        <Cv />
        <Agent />
        <Projects />
        <Compare />
        <Cta />
      </main>
      <Footer />
    </>
  )
}
