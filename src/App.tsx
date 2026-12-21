import { useEffect } from 'react'
import { Nav } from './sections/Nav'
import { Hero } from './sections/Hero'
import { About } from './sections/About'
import { Projects } from './sections/Projects'
import { Cv } from './sections/Cv'
import { Links, Footer } from './sections/Closing'

export default function App() {
  // Reveal styles only apply once JS has run (class set here), so no-JS visitors see everything.
  useEffect(() => {
    document.documentElement.classList.add('js')
  }, [])
  return (
    <>
      <a className="skip" href="#about">Skip to content</a>
      <Nav />
      <main>
        <Hero />
        <About />
        <Cv />
        <Projects />
        <Links />
      </main>
      <Footer />
    </>
  )
}
