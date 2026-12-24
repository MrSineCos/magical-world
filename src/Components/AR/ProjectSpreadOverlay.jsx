/**
 * Crisp close-up reading overlay for the opened project folder spread on the desk mat.
 * Allows switching between projects seamlessly or opening the live/GitHub link.
 */

import React from "react";
import PropTypes from "prop-types";

const ProjectSpreadOverlay = ({
  visible,
  projects,
  selectedIndex,
  onSelectProject,
  onStepProject,
  onClose,
}) => {
  if (!visible) return null;
  const project = projects[selectedIndex] || projects[0];

  return (
    <div
      className="overlay-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Hồ sơ dự án ${project.title}`}
    >
      <div
        className="folder-spread"
        style={{ "--folder-accent": project.accentColor }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="spread-close-btn"
          onClick={onClose}
          aria-label="Cất tài liệu về kệ"
        >
          × Cất về kệ <kbd>Esc</kbd>
        </button>

        {/* Left Side: Visual Banner & Tags */}
        <div className="folder-page folder-page--left">
          <div className="folder-page__header">
            <span className="folder-code">{project.code}</span>
            <span className="folder-index">
              {String(selectedIndex + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
            </span>
          </div>
          <div className="folder-banner-wrap">
            <img src={project.banner} alt={`Ảnh minh họa ${project.title}`} className="folder-banner" />
          </div>
          <div className="folder-tags">
            {project.tags.map((tag) => (
              <span key={tag} className="folder-tag">
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="folder-crease" aria-hidden="true" />

        {/* Right Side: Project Dossier & Action */}
        <div className="folder-page folder-page--right">
          <span className="folder-label">PROJECT DOSSIER</span>
          <h2 className="folder-title">{project.title}</h2>
          <p className="folder-desc">{project.description}</p>

          <a
            href={project.url}
            target="_blank"
            rel="noopener noreferrer"
            className="folder-cta"
          >
            {project.urlLabel || "Xem dự án ↗"}
          </a>

          <div className="folder-nav">
            <button
              type="button"
              className="folder-nav-btn"
              onClick={() => onStepProject(-1)}
            >
              ← Tập trước
            </button>
            <div className="folder-dots">
              {projects.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  className={`folder-dot${idx === selectedIndex ? " folder-dot--active" : ""}`}
                  onClick={() => onSelectProject(idx)}
                  aria-label={`Mở ${p.tab}`}
                  title={p.tab}
                />
              ))}
            </div>
            <button
              type="button"
              className="folder-nav-btn"
              onClick={() => onStepProject(1)}
            >
              Tập sau →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

ProjectSpreadOverlay.propTypes = {
  visible: PropTypes.bool.isRequired,
  projects: PropTypes.array.isRequired,
  selectedIndex: PropTypes.number.isRequired,
  onSelectProject: PropTypes.func.isRequired,
  onStepProject: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default ProjectSpreadOverlay;
