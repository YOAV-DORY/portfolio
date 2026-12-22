import { Eyebrow, Reveal } from '../lib/ui'

// First person, built only from facts in src/content/site.ts.
export function About() {
  return (
    <section className="sec about" id="about">
      <div className="wrap">
        <Reveal>
          <Eyebrow>01 · About</Eyebrow>
          <p className="about-lead">
            I'm a <span className="accent">backend engineer at Pagaya</span>, working on integration and communication systems.
          </p>
          <p className="gray about-body">
            I'm studying Computer Science &amp; Entrepreneurship at Reichman University. Before that I was a Combat ICT Officer, where I led a team of 23 and delivered 10+ end-to-end projects. I still serve in the reserves as a Captain. On the side I build AI and security tools that decide, explain and hold.
          </p>
        </Reveal>
      </div>
    </section>
  )
}
