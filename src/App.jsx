/**
 * Application root for the 3D AR Desk Portfolio.
 * Notebook (About Me & Education), Project Folders, and Contact Stand details are
 * rendered diegetically directly onto the 3D surfaces — no separate modal boxes.
 */

import React from "react";

import { PROFILE, ABOUT, EDUCATION, PROJECTS, AI_ASSISTANT_DATA } from "./data/portfolioData";
import { DeskSceneManager } from "./scene/DeskSceneManager";
import ARHud from "./Components/AR/ARHud";
import ARBootOverlay from "./Components/AR/ARBootOverlay";
import MobileFallback from "./Components/AR/MobileFallback";

import "./styles.css";

const isWebGLSupported = () => {
  try {
    const testCanvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (testCanvas.getContext("webgl2") || testCanvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
};

const App = () => {
  const canvasRef = React.useRef(null);
  const managerRef = React.useRef(null);

  const [isCompact, setIsCompact] = React.useState(
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );
  const [webglError, setWebglError] = React.useState(false);

  const [sceneState, setSceneState] = React.useState({
    mode: "FREE_LOOK",
    hoveredTarget: null,
    selectedProjectIndex: 0,
    activeBlueprintId: AI_ASSISTANT_DATA.defaultBlueprintId,
    hoveredBlueprint: null,
    hoveredModuleAction: null,
    lampOn: true,
    focusReady: false,
    robotState: {
      mood: "normal",
      driveMode: "NORMAL",
      hasPath: false,
      isDrawing: false,
      pathLength: 0,
      maxPathLength: 2.6,
      isPathFull: false,
      isGazed: false,
    },
  });
  const [telemetry, setTelemetry] = React.useState({ azimuth: -2, elevation: -20, zoom: 1 });
  const [powerState, setPowerState] = React.useState({ level: 100, mode: "battery" });
  const [bootPhase, setBootPhase] = React.useState("loading"); // 'loading' | 'revealing' | 'ready'
  const [bootProgress, setBootProgress] = React.useState(0);
  const sceneReadyRef = React.useRef(false);

  React.useEffect(() => {
    if (isCompact || webglError || bootPhase !== "loading") return undefined;

    let rafId = null;
    const startTime = performance.now();
    const minDuration = 2500;

    const tick = (now) => {
      const elapsed = now - startTime;
      const timeRatio = Math.min(1, elapsed / minDuration);
      const eased = 1 - Math.pow(1 - timeRatio, 2.2);

      if (sceneReadyRef.current) {
        const nextPct = eased * 100;
        setBootProgress(nextPct);
        if (timeRatio >= 1) {
          setBootProgress(100);
          setBootPhase("revealing");
          return;
        }
      } else {
        setBootProgress(Math.min(92, eased * 92));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isCompact, webglError, bootPhase]);

  React.useEffect(() => {
    if (bootPhase !== "revealing") return undefined;

    const revealTimer = setTimeout(() => {
      setBootPhase("ready");
    }, 920);

    return () => clearTimeout(revealTimer);
  }, [bootPhase]);

  React.useEffect(() => {
    if (isCompact || webglError || powerState.mode !== "battery") return undefined;

    const timer = setInterval(() => {
      setPowerState((prev) => {
        if (prev.mode !== "battery") return prev;
        const nextLevel = Math.max(0, prev.level - 1);
        if (nextLevel === 0) {
          return { level: 0, mode: "switching" };
        }
        return { level: nextLevel, mode: "battery" };
      });
    }, 60000);

    return () => clearInterval(timer);
  }, [isCompact, webglError, powerState.mode]);

  React.useEffect(() => {
    if (powerState.mode !== "switching") return undefined;

    const switchTimer = setTimeout(() => {
      setPowerState({ level: 100, mode: "ac_power" });
    }, 1800);

    return () => clearTimeout(switchTimer);
  }, [powerState.mode]);

  React.useEffect(() => {
    const handleResize = () => {
      setIsCompact(window.innerWidth < 768);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  React.useEffect(() => {
    if (isCompact) return undefined;
    if (!isWebGLSupported()) {
      setWebglError(true);
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    try {
      const manager = new DeskSceneManager(canvas, {
        profile: PROFILE,
        about: ABOUT,
        education: EDUCATION,
        projects: PROJECTS,
        aiAssistant: AI_ASSISTANT_DATA,
        onStateChange: (next) => setSceneState(next),
        onTelemetry: (data) => setTelemetry(data),
        onReady: () => {
          sceneReadyRef.current = true;
        },
      });
      managerRef.current = manager;
      return () => {
        manager.dispose();
        managerRef.current = null;
      };
    } catch (err) {
      console.error("Failed to initialize 3D AR Desk:", err);
      setWebglError(true);
      return undefined;
    }
  }, [isCompact]);

  if (isCompact || webglError) {
    return (
      <MobileFallback
        profile={PROFILE}
        about={ABOUT}
        education={EDUCATION}
        projects={PROJECTS}
        reason={
          webglError
            ? "WebGL is not supported by this browser — displaying compact AR mode."
            : "Displaying compact AR mode optimized for smaller screens."
        }
      />
    );
  }

  return (
    <div id="ar-app">
      <canvas ref={canvasRef} className="desk-canvas" aria-label="3D AR Desk Workspace" />

      <ARHud
        mode={sceneState.mode}
        hoveredTarget={sceneState.hoveredTarget}
        projects={PROJECTS}
        selectedProjectIndex={sceneState.selectedProjectIndex}
        blueprints={AI_ASSISTANT_DATA.blueprints}
        activeBlueprintId={sceneState.activeBlueprintId}
        hoveredBlueprint={sceneState.hoveredBlueprint}
        hoveredModuleAction={sceneState.hoveredModuleAction}
        lampOn={sceneState.lampOn}
        telemetry={telemetry}
        powerState={powerState}
        robotState={sceneState.robotState}
        onResetRobotNormal={() => managerRef.current?.resetRobotToNormal()}
        isBootReady={bootPhase !== "loading"}
      />

      {bootPhase !== "ready" && (
        <ARBootOverlay phase={bootPhase} progress={bootProgress} />
      )}
    </div>
  );
};

export default App;
