/**
 * AR Visor boot-up loading screen with vertical light-reveal opening animation.
 * - "loading": Displays minimal AR OS initialization progress (0% -> 100%).
 * - "revealing": Flashes a horizontal cyan-white light seam and slides the top
 *   and bottom shutters apart vertically to reveal the 3D desk workspace.
 */

import React from "react";
import PropTypes from "prop-types";

const getStatusMessage = (progress) => {
  if (progress < 42) return "MOUNTING 3D WORKSPACE...";
  if (progress < 86) return "CALIBRATING OPTICS & HUD...";
  return "OPTICS ONLINE";
};

const ARBootOverlay = ({ phase, progress }) => {
  const isRevealing = phase === "revealing";
  const pct = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      className={`ar-boot${isRevealing ? " ar-boot--revealing" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Initializing AR Visor"
    >
      <div className="ar-boot__curtain ar-boot__curtain--top" aria-hidden="true" />
      <div className="ar-boot__curtain ar-boot__curtain--bottom" aria-hidden="true" />
      <div className="ar-boot__seam" aria-hidden="true" />
      <div className="ar-boot__flare" aria-hidden="true" />

      <div className="ar-boot__panel">
        <svg
          className="ar-boot__visor-icon"
          viewBox="0 0 64 26"
          width="54"
          height="22"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6 6.5C6 4.5 7.6 3 9.6 3H54.4C56.4 3 58 4.5 58 6.5V16.5C58 19.8 55.3 22.5 52 22.5H40.5C38.6 22.5 36.8 21.6 35.7 20L33.8 17.3C32.9 16 31.1 16 30.2 17.3L28.3 20C27.2 21.6 25.4 22.5 23.5 22.5H12C8.7 22.5 6 19.8 6 16.5V6.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <line x1="14" y1="11.5" x2="26" y2="11.5" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.7" />
          <line x1="38" y1="11.5" x2="50" y2="11.5" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.7" />
        </svg>

        <div className="ar-boot__title">AR-VISOR OS // INITIALIZING</div>

        <div className="ar-boot__bar" aria-hidden="true">
          <div className="ar-boot__bar-fill" style={{ width: `${pct}%` }} />
        </div>

        <div className="ar-boot__meta">
          <span>{getStatusMessage(pct)}</span>
          <span>{String(pct).padStart(3, "0")}%</span>
        </div>
      </div>
    </div>
  );
};

ARBootOverlay.propTypes = {
  phase: PropTypes.oneOf(["loading", "revealing", "ready"]).isRequired,
  progress: PropTypes.number.isRequired,
};

export default ARBootOverlay;
