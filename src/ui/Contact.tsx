import { SITE } from '../content/site'

export function Contact() {
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title" data-stop>
      <div className="contact-card">
      <p className="contact-status">
        <i aria-hidden="true" />
        {SITE.status}
      </p>
      <h2 className="contact-title" id="contact-title">
        Get in touch
      </h2>
      <p className="contact-body">
        Looking for a student developer or product role. If you are hiring, or want to talk about one of the projects, email is the fastest way to reach me.
      </p>
      <ul className="contact-links">
        <li>
          <a className="is-primary" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>
        </li>
        <li>
          <a href={SITE.github} target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
        </li>
        <li>
          <a href={SITE.linkedin} target="_blank" rel="noreferrer">
            LinkedIn ↗
          </a>
        </li>
        <li>
          <a href={SITE.cv} download="Yoav-Dory-CV.pdf">
            Download CV ↓
          </a>
        </li>
      </ul>
      <footer className="footer">
        <p>© 2026 Yoav Dory · Built with React and three.js</p>
        <p>
          Layout after{' '}
          <a href="https://github.com/dayinji/sen-3d-resume" target="_blank" rel="noreferrer">
            Sen Zheng's 3D résumé
          </a>{' '}
          (MIT)
        </p>
      </footer>
      </div>
    </section>
  )
}
