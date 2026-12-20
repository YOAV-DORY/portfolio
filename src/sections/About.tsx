import { Eyebrow, Reveal } from '../lib/ui'

// First person, built only from facts in src/content/site.ts.
export function About() {
  return (
    <section className="sec about" id="about">
      <div className="wrap">
        <Reveal>
          <Eyebrow>01 · Who I am</Eyebrow>
          <p className="about-lead">
            I'm a <span className="accent">backend engineer at Pagaya</span> and a Computer Science &amp; Entrepreneurship student at Reichman University.
          </p>
        </Reveal>
        <Reveal delay={100} className="about-cols">
          <p className="gray">
            <b>What I'm good at.</b> Systems that have to keep working. As a Combat ICT Officer I led a team of 23 and delivered 10+ end-to-end projects. Now I build AI and security tools that decide, explain and hold.
          </p>
          <p className="gray">
            <b>What I'm looking for.</b> Problems where reliability matters. If you have something that has to keep working, I'd like to hear about it.
          </p>
        </Reveal>
      </div>
    </section>
  )
}
