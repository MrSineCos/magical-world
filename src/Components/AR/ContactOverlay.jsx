/**
 * AR Glass Contact & Social Links overlay.
 */

import React from "react";
import PropTypes from "prop-types";

const ContactOverlay = ({ visible, profile, onClose }) => {
  const [copied, setCopied] = React.useState(false);

  if (!visible) return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="overlay-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Thông tin liên hệ"
    >
      <div className="contact-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="spread-close-btn" onClick={onClose} aria-label="Đóng">
          × Đóng <kbd>Esc</kbd>
        </button>

        <div className="contact-card__eyebrow">CONTACT // CHANNELS</div>
        <h2 className="contact-card__name">{profile.name}</h2>
        <p className="contact-card__role">
          {profile.title} — {profile.location}
        </p>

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

        <button type="button" className="contact-copy-btn" onClick={handleCopyEmail}>
          {copied ? "✓ Đã sao chép email!" : `Sao chép email: ${profile.email}`}
        </button>
      </div>
    </div>
  );
};

ContactOverlay.propTypes = {
  visible: PropTypes.bool.isRequired,
  profile: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default ContactOverlay;
