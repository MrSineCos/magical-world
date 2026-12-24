/**
 * Responsive AR-styled fallback for touch/small screens (< 768px) or when WebGL
 * is unavailable. Preserves all portfolio data in a crisp visor-inspired layout.
 */

import React from "react";
import PropTypes from "prop-types";

const MobileFallback = ({ profile, about, education, projects, reason }) => {
  const [tab, setTab] = React.useState("projects");

  return (
    <div className="mobile-ar">
      <header className="mobile-ar__header">
        <div className="ar-status-pill">
          <span className="ar-status-dot" />
          <span className="ar-mono">AR-LITE // PORTFOLIO</span>
        </div>
        <h1 className="mobile-ar__name">{profile.name}</h1>
        <p className="mobile-ar__role">{profile.title}</p>
        {reason && <p className="mobile-ar__note">{reason}</p>}
      </header>

      <nav className="mobile-ar__tabs" aria-label="Navigation tabs">
        <button
          type="button"
          className={`mobile-tab${tab === "projects" ? " mobile-tab--active" : ""}`}
          onClick={() => setTab("projects")}
        >
          Projects ({projects.length})
        </button>
        <button
          type="button"
          className={`mobile-tab${tab === "notebook" ? " mobile-tab--active" : ""}`}
          onClick={() => setTab("notebook")}
        >
          Journal
        </button>
        <button
          type="button"
          className={`mobile-tab${tab === "contact" ? " mobile-tab--active" : ""}`}
          onClick={() => setTab("contact")}
        >
          Contact
        </button>
      </nav>

      <main className="mobile-ar__content">
        {tab === "projects" && (
          <div className="mobile-grid">
            {projects.map((p) => (
              <article key={p.id} className="mobile-card" style={{ borderTopColor: p.accentColor }}>
                {p.banner && <img src={p.banner} alt={p.title} className="mobile-card__img" />}
                <div className="mobile-card__body">
                  <span className="folder-code">{p.code}</span>
                  <h2 className="mobile-card__title">{p.title}</h2>
                  <p className="mobile-card__desc">{p.description}</p>
                  {p.items && p.items.length > 0 && (
                    <ul className="journal-creations">
                      {p.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {p.url && (
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="folder-cta">
                      {p.urlLabel}
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {tab === "notebook" && (
          <div className="mobile-journal">
            <section className="journal-page mobile-journal-card">
              <h2 className="journal-page__title">{about.heading}</h2>
              <p className="journal-page__text">{about.description}</p>
              <ul className="journal-skills">
                {about.skills.map((s) => (
                  <li key={s} className="journal-skill-chip">
                    {s}
                  </li>
                ))}
              </ul>
              <blockquote className="journal-quote">
                “{about.quote}”
                <footer>— {about.quoteAuthor}</footer>
              </blockquote>
            </section>
            <section className="journal-page mobile-journal-card">
              <h2 className="journal-page__title">{education.heading}</h2>
              {education.entries.map((e) => (
                <div key={e.school} className="edu-card">
                  <h3 className="edu-card__school">{e.school}</h3>
                  <p className="edu-card__vn">{e.vietnameseName}</p>
                  <p className="edu-card__degree">{e.degree}</p>
                  <ul className="edu-card__list">
                    {e.focus.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          </div>
        )}

        {tab === "contact" && (
          <div className="contact-links">
            {profile.socials.map((item) => (
              <a
                key={item.id}
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noopener noreferrer" : undefined}
                className="contact-link-row"
              >
                <img src={item.icon} alt="" className="contact-link-icon" />
                <div className="contact-link-meta">
                  <span className="contact-link-label">{item.label}</span>
                  <span className="contact-link-value">{item.value}</span>
                </div>
                <span className="contact-link-arrow">↗</span>
              </a>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

MobileFallback.propTypes = {
  profile: PropTypes.object.isRequired,
  about: PropTypes.object.isRequired,
  education: PropTypes.object.isRequired,
  projects: PropTypes.array.isRequired,
  reason: PropTypes.string,
};

export default MobileFallback;
