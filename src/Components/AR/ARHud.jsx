/**
 * Full-screen AR Glasses Visor HUD overlay.
 * - Renders corner visor brackets, telemetry (AZ/EL), mode status & quick pills.
 * - Renders the center dot reticle that locks onto gazed 3D objects.
 * - Displays contextual object info (including active lifted project title on the shelf).
 */

import React from "react";
import PropTypes from "prop-types";

const MODE_LABELS = {
  FREE_LOOK: "FREE LOOK",
  NOTEBOOK_VIEW: "TOP-DOWN // JOURNAL",
  PROJECT_VIEW: "CLOSE-UP // DOSSIER",
  CONTACT_VIEW: "FOCUS // CONTACT",
  ROBOT_PATH_MODE: "AR PATH // ROBOT",
  BLUEPRINT_SELECT_MODE: "AR SELECT // BLUEPRINT",
  MODULE_SELECT_MODE: "AR CONFIG // MODULES",
};

const MOOD_LABELS = {
  normal: "Normal (- -)",
  fun: "Fun (^ ^)",
  angry: "Angry",
};

const ARHud = ({
  mode,
  hoveredTarget,
  projects,
  selectedProjectIndex,
  blueprints,
  activeBlueprintId,
  hoveredBlueprint,
  hoveredModuleAction,
  lampOn,
  telemetry,
  powerState,
  robotState,
  onResetRobotNormal,
  isBootReady = true,
}) => {
  const isFreeLook = mode === "FREE_LOOK";
  const isRobotPathMode = mode === "ROBOT_PATH_MODE";
  const isBlueprintMode = mode === "BLUEPRINT_SELECT_MODE";
  const isModuleMode = mode === "MODULE_SELECT_MODE";
  const activeProject = projects[selectedProjectIndex] || projects[0];
  const activeBlueprint =
    (blueprints || []).find((bp) => bp.id === activeBlueprintId) || (blueprints || [])[0];
  const isLocked =
    (isFreeLook && Boolean(hoveredTarget)) ||
    (isBlueprintMode && Boolean(hoveredBlueprint)) ||
    (isModuleMode && Boolean(hoveredModuleAction));
  const isProjectBookTarget = isFreeLook && hoveredTarget?.type === "project-book";
  const isNotebookTarget = isFreeLook && hoveredTarget?.type === "notebook";
  const isLampTarget = isFreeLook && hoveredTarget?.type === "lamp";
  const isContactTarget = isFreeLook && hoveredTarget?.type === "contact";
  const isRobotTarget = isFreeLook && hoveredTarget?.type === "robot";
  const isAIScreenBlueprintTarget = isFreeLook && hoveredTarget?.type === "ai-screen-blueprint";
  const isAIScreenModulesTarget = isFreeLook && hoveredTarget?.type === "ai-screen-modules";

  const azStr = `${telemetry.azimuth >= 0 ? "+" : ""}${String(telemetry.azimuth).padStart(2, "0")}°`;
  const elStr = `${telemetry.elevation >= 0 ? "+" : ""}${String(telemetry.elevation).padStart(2, "0")}°`;
  const zoomVal = telemetry.zoom || 1;
  const canZoom = isFreeLook || mode === "NOTEBOOK_VIEW" || mode === "PROJECT_VIEW";
  const showZoom = canZoom && zoomVal > 1.05;

  const powerMode = powerState?.mode || "battery";
  const batteryLevel = Math.max(0, Math.min(100, powerState?.level ?? 100));
  const isAcPower = powerMode === "ac_power";
  const isSwitching = powerMode === "switching";
  const isCritical = !isAcPower && batteryLevel <= 5;
  const isLow = !isAcPower && batteryLevel <= 20 && batteryLevel > 5;

  let dimOpacity = 0;
  if (isSwitching) {
    dimOpacity = 0.96;
  } else if (!isAcPower && batteryLevel <= 5 && batteryLevel > 0) {
    dimOpacity = Math.min(0.84, (6 - batteryLevel) * 0.165);
  }

  const powerClass = isAcPower
    ? "ar-power ar-power--ac"
    : isCritical
      ? "ar-power ar-power--critical"
      : isLow
        ? "ar-power ar-power--low"
        : "ar-power";
  const fillWidth = Math.max(0, Math.round((batteryLevel / 100) * 16));

  return (
    <div className={`ar-hud${isBootReady ? "" : " ar-hud--booting"}`} aria-hidden="false">
      {/* Subtle AR visor scanlines */}
      <div className="ar-visor-fx" aria-hidden="true" />

      {/* Rounded-corner AR glasses lens edge vignette */}
      <div className="ar-visor-lens" aria-hidden="true" />

      {/* Four corner visor frame brackets */}
      <div className="ar-bracket ar-bracket--tl" aria-hidden="true" />
      <div className="ar-bracket ar-bracket--tr" aria-hidden="true" />
      <div className="ar-bracket ar-bracket--bl" aria-hidden="true" />
      <div className="ar-bracket ar-bracket--br" aria-hidden="true" />

      {/* Top HUD bar */}
      <header className="ar-topbar">
        <div className="ar-topbar__left">
          <div className="ar-telemetry">
            <span>MODE: {MODE_LABELS[mode] || mode}</span>
            <span className="ar-sep">|</span>
            <span>AZ {azStr}</span>
            <span className="ar-sep">•</span>
            <span>EL {elStr}</span>
            {showZoom && (
              <>
                <span className="ar-sep">•</span>
                <span>ZOOM {zoomVal.toFixed(1)}x</span>
              </>
            )}
          </div>
        </div>

        <div className={powerClass} aria-label={isAcPower ? "AC External Power" : `AR Battery ${batteryLevel}%`}>
          {isAcPower ? (
            <>
              <svg
                className="ar-power__icon"
                viewBox="0 0 24 14"
                width="22"
                height="13"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 7H6M9 3.5V10.5M9 5H13.5C15.2 5 16.5 5.9 16.5 7C16.5 8.1 15.2 9 13.5 9H9M16.5 7H22"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M6.5 4.2V9.8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <span>AC POWER</span>
            </>
          ) : (
            <>
              <svg
                className="ar-power__icon"
                viewBox="0 0 26 14"
                width="24"
                height="13"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="1"
                  y="1.5"
                  width="20"
                  height="11"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <rect x="22.5" y="4.5" width="2.2" height="5" rx="0.8" fill="currentColor" />
                {fillWidth > 0 && (
                  <rect x="3" y="3.5" width={fillWidth} height="7" rx="1" fill="currentColor" />
                )}
              </svg>
              <span>{batteryLevel}%</span>
              {isCritical && <span className="ar-power__tag">LOW</span>}
            </>
          )}
        </div>
      </header>

      {/* Center AR Dot Reticle (active in FREE_LOOK, ROBOT_PATH_MODE, BLUEPRINT_SELECT_MODE, MODULE_SELECT_MODE) */}
      {(isFreeLook || isRobotPathMode || isBlueprintMode || isModuleMode) && (
        <div
          className={`ar-reticle${isLocked || isRobotPathMode ? " ar-reticle--locked" : ""}${
            isRobotPathMode && robotState?.isDrawing ? " ar-reticle--drawing" : ""
          }`}
          aria-hidden="true"
        >
          <span className="ar-reticle__dot" />
          <span className="ar-reticle__ring" />
          <span className="ar-reticle__tick ar-reticle__tick--t" />
          <span className="ar-reticle__tick ar-reticle__tick--b" />
          <span className="ar-reticle__tick ar-reticle__tick--l" />
          <span className="ar-reticle__tick ar-reticle__tick--r" />
        </div>
      )}

      {/* Drawn AR path length readout right beside the center AR reticle */}
      {isRobotPathMode && (
        <div
          className={`ar-reticle-meter${
            robotState?.isPathFull
              ? " ar-reticle-meter--full"
              : robotState?.isDrawing
                ? " ar-reticle-meter--drawing"
                : ""
          }`}
          aria-live="polite"
        >
          <span className="ar-reticle-meter__line" aria-hidden="true" />
          <span className="ar-reticle-meter__value">
            {(robotState?.pathLength ?? 0).toFixed(1)} /{" "}
            {(robotState?.maxPathLength ?? 2.6).toFixed(1)}m
            {robotState?.isPathFull ? " MAX" : ""}
          </span>
        </div>
      )}

      {/* Contextual Target Info Card floating right beside the reticle */}
      {isFreeLook && hoveredTarget && (
        <aside
          className={`ar-target-card${isProjectBookTarget ? " ar-target-card--shelf" : ""}`}
          role="status"
          aria-live="polite"
        >
          <div className="ar-target-card__connector" aria-hidden="true" />
          <div className="ar-target-card__body">
            {isProjectBookTarget && (
              <>
                <div className="ar-target-card__eyebrow">
                  <span>
                    PROJECT BOOK • {String(projects.length).padStart(2, "0")} ENTRIES
                  </span>
                </div>
                <h2 className="ar-target-card__title">Project Dossier</h2>
                <p className="ar-target-card__desc">{activeProject.tab}</p>
                <div className="ar-target-card__hint">Click to open</div>
              </>
            )}

            {isNotebookTarget && (
              <>
                <h2 className="ar-target-card__title">Personal Journal</h2>
                <p className="ar-target-card__desc">About Me &amp; Education</p>
                <div className="ar-target-card__hint">Click to open</div>
              </>
            )}

            {isLampTarget && (
              <>
                <div className="ar-target-card__eyebrow">
                  <span>DESK LAMP • {lampOn ? "ON" : "OFF"}</span>
                </div>
                <div className="ar-target-card__hint">Click to toggle</div>
              </>
            )}

            {isContactTarget && (
              <>
                <h2 className="ar-target-card__title">Contact</h2>
                <div className="ar-target-card__hint">Click to open</div>
              </>
            )}

            {isRobotTarget && (
              <>
                <div className="ar-target-card__eyebrow">
                  <span>
                    DESK ROBOT • {robotState?.driveMode === "AR_PATH" ? "AR PATH" : "NORMAL"}
                  </span>
                </div>
                <h2 className="ar-target-card__title">Dome Bot</h2>
                <p className="ar-target-card__desc">
                  Mood: {MOOD_LABELS[robotState?.mood] || "Normal (- -)"}
                </p>
                <div className="ar-target-card__hint">Click to draw AR path</div>
              </>
            )}

            {isAIScreenBlueprintTarget && (
              <>
                <div className="ar-target-card__eyebrow">
                  <span>PROJECT • {activeBlueprint?.code || "CAD-01"}</span>
                </div>
                <h2 className="ar-target-card__title">
                  Project: {activeBlueprint?.projectName || "Ares"}
                </h2>
                <p className="ar-target-card__desc">
                  CAD: {activeBlueprint?.name || "Main Battle Tank"}
                </p>
                <div className="ar-target-card__hint">Click to switch project</div>
              </>
            )}

            {isAIScreenModulesTarget && (
              <>
                <div className="ar-target-card__eyebrow">
                  <span>
                    LOADOUT • {String(activeBlueprint?.projectName || "ARES").toUpperCase()}
                  </span>
                </div>
                <h2 className="ar-target-card__title">Module Configuration</h2>
                <p className="ar-target-card__desc">
                  Customize {activeBlueprint?.projectName || "Ares"} modules
                </p>
                <div className="ar-target-card__hint">Click to configure modules</div>
              </>
            )}

            {hoveredTarget.type === "info" && (
              <>
                <h2 className="ar-target-card__title">{hoveredTarget.title}</h2>
                <p className="ar-target-card__desc">{hoveredTarget.subtitle}</p>
              </>
            )}
          </div>
        </aside>
      )}

      {/* Contextual Target Card when aiming at a floating 3D blueprint hologram */}
      {isBlueprintMode && hoveredBlueprint && (
        <aside className="ar-target-card" role="status" aria-live="polite">
          <div className="ar-target-card__connector" aria-hidden="true" />
          <div className="ar-target-card__body">
            <div className="ar-target-card__eyebrow">
              <span>
                {hoveredBlueprint.code} •{" "}
                {hoveredBlueprint.id === activeBlueprintId ? "ACTIVE" : "PROJECT"}
              </span>
            </div>
            <h2 className="ar-target-card__title">
              Project: {hoveredBlueprint.projectName || hoveredBlueprint.name}
            </h2>
            <p className="ar-target-card__desc">{hoveredBlueprint.name}</p>
            <div className="ar-target-card__hint">Click to display on screen</div>
          </div>
        </aside>
      )}

      {/* Contextual Target Card when aiming at a floating 3D module option hologram */}
      {isModuleMode && hoveredModuleAction && (
        <aside className="ar-target-card" role="status" aria-live="polite">
          <div className="ar-target-card__connector" aria-hidden="true" />
          <div className="ar-target-card__body">
            <div className="ar-target-card__eyebrow">
              <span>
                {hoveredModuleAction.groupLabel}
                {hoveredModuleAction.selected ? " • ACTIVE" : ""}
              </span>
            </div>
            <h2 className="ar-target-card__title">{hoveredModuleAction.optionLabel}</h2>
            <div className="ar-target-card__hint">
              {hoveredModuleAction.type === "done"
                ? "Click to return to Free Look"
                : "Click to apply live"}
            </div>
          </div>
        </aside>
      )}

      {/* Compact multi-line instructions in the bottom-right AR visor corner */}
      {isRobotPathMode && (
        <aside className="ar-robot-guide" aria-label="AR robot path instructions">
          <div className="ar-robot-guide__lines">
            <span>Hold click &amp; aim to draw</span>
            <span>Release to run</span>
            <span>Esc to cancel</span>
          </div>
          {robotState?.hasPath && (
            <button
              type="button"
              className="ar-robot-guide__btn"
              onClick={onResetRobotNormal}
            >
              Normal Roam
            </button>
          )}
        </aside>
      )}

      {isBlueprintMode && (
        <aside className="ar-robot-guide" aria-label="AR blueprint selection instructions">
          <div className="ar-robot-guide__lines">
            <span>Aim AR dot at project</span>
            <span>Click to display on screen</span>
            <span>Esc to cancel</span>
          </div>
        </aside>
      )}

      {isModuleMode && (
        <aside className="ar-robot-guide" aria-label="AR module configuration instructions">
          <div className="ar-robot-guide__lines">
            <span>Aim AR dot at module</span>
            <span>Click to apply live</span>
            <span>Esc to finish</span>
          </div>
        </aside>
      )}

      {/* Progressive low-battery dimming & AC power switchover overlay */}
      <div
        className={`ar-power-dim${isAcPower ? " ar-power-dim--recover" : ""}`}
        style={{ opacity: dimOpacity }}
        aria-hidden={!isSwitching}
      >
        {isSwitching && (
          <div className="ar-power-notice" role="status" aria-live="assertive">
            BATTERY DEPLETED // SWITCHING TO AC POWER...
          </div>
        )}
      </div>
    </div>
  );
};

ARHud.propTypes = {
  mode: PropTypes.string.isRequired,
  hoveredTarget: PropTypes.shape({
    type: PropTypes.string,
    id: PropTypes.string,
    title: PropTypes.string,
    subtitle: PropTypes.string,
  }),
  projects: PropTypes.array.isRequired,
  selectedProjectIndex: PropTypes.number.isRequired,
  blueprints: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      code: PropTypes.string.isRequired,
      projectName: PropTypes.string,
      name: PropTypes.string.isRequired,
      shortName: PropTypes.string,
      summary: PropTypes.string,
    })
  ),
  activeBlueprintId: PropTypes.string,
  hoveredBlueprint: PropTypes.shape({
    id: PropTypes.string,
    code: PropTypes.string,
    projectName: PropTypes.string,
    name: PropTypes.string,
    summary: PropTypes.string,
  }),
  hoveredModuleAction: PropTypes.shape({
    id: PropTypes.string,
    type: PropTypes.string,
    groupLabel: PropTypes.string,
    optionLabel: PropTypes.string,
    selected: PropTypes.bool,
  }),
  lampOn: PropTypes.bool.isRequired,
  telemetry: PropTypes.shape({
    azimuth: PropTypes.number.isRequired,
    elevation: PropTypes.number.isRequired,
    zoom: PropTypes.number,
  }).isRequired,
  powerState: PropTypes.shape({
    level: PropTypes.number.isRequired,
    mode: PropTypes.oneOf(["battery", "switching", "ac_power"]).isRequired,
  }).isRequired,
  robotState: PropTypes.shape({
    mood: PropTypes.oneOf(["normal", "fun", "angry"]),
    driveMode: PropTypes.oneOf(["NORMAL", "AR_PATH"]),
    hasPath: PropTypes.bool,
    isDrawing: PropTypes.bool,
    pathLength: PropTypes.number,
    maxPathLength: PropTypes.number,
    isPathFull: PropTypes.bool,
    isGazed: PropTypes.bool,
  }),
  onResetRobotNormal: PropTypes.func,
  isBootReady: PropTypes.bool,
};

export default ARHud;
