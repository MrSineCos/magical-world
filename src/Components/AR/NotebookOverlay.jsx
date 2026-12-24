/**
 * Crisp reading overlay aligned over the top-down opened 3D Notebook.
 * Left page: About Me (bio, skills, quote).
 * Right page: Education (HCMUT) & Creations.
 */

import React from "react";
import PropTypes from "prop-types";

const NotebookOverlay = ({ visible, about, education, profile, onClose }) => {
  if (!visible) return null;

  return (
    <div className="overlay-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Sổ tay About Me và Education">
      <div className="notebook-spread" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="spread-close-btn"
          onClick={onClose}
          aria-label="Đóng sổ tay"
        >
          × Đóng sổ <kbd>Esc</kbd>
        </button>

        {/* Left Page: About Me */}
        <article className="journal-page journal-page--left">
          <div className="journal-page__meta">
            <span>01 // ABOUT ME</span>
            <span>{profile.name}</span>
          </div>
          <h2 className="journal-page__title">{about.heading}</h2>
          <p className="journal-page__sub">{about.subheading}</p>
          <div className="journal-page__rule" />

          <p className="journal-page__text">{about.description}</p>
          <p className="journal-page__text">{about.passion}</p>

          <h3 className="journal-page__section-title">Kỹ năng &amp; Công nghệ</h3>
          <ul className="journal-skills">
            {about.skills.map((skill) => (
              <li key={skill} className="journal-skill-chip">
                {skill}
              </li>
            ))}
          </ul>

          <blockquote className="journal-quote">
            “{about.quote}”
            <footer>— {about.quoteAuthor}</footer>
          </blockquote>
          <span className="journal-page__num">— 01 —</span>
        </article>

        {/* Center binding crease */}
        <div className="journal-spine" aria-hidden="true" />

        {/* Right Page: Education & Creations */}
        <article className="journal-page journal-page--right">
          <div className="journal-page__meta">
            <span>02 // EDUCATION</span>
            <span>HCMUT</span>
          </div>
          <h2 className="journal-page__title">{education.heading}</h2>
          <p className="journal-page__sub">Học vấn &amp; Định hướng nghiên cứu</p>
          <div className="journal-page__rule" />

          {education.entries.map((entry) => (
            <div key={entry.school} className="edu-card">
              <div className="edu-card__header">
                <span className="edu-card__badge">{entry.status}</span>
                <span className="edu-card__period">{entry.period}</span>
              </div>
              <h3 className="edu-card__school">{entry.school}</h3>
              <p className="edu-card__vn">{entry.vietnameseName}</p>
              <p className="edu-card__degree">{entry.degree}</p>
              <ul className="edu-card__list">
                {entry.focus.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}

          <h3 className="journal-page__section-title">{education.creationsHeading}</h3>
          <ul className="journal-creations">
            {education.creations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <span className="journal-page__num">— 02 —</span>
        </article>
      </div>
    </div>
  );
};

NotebookOverlay.propTypes = {
  visible: PropTypes.bool.isRequired,
  about: PropTypes.object.isRequired,
  education: PropTypes.object.isRequired,
  profile: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default NotebookOverlay;
