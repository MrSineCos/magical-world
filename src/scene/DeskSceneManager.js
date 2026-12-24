/**
 * Core Three.js orchestrator for the 3D AR Desk Portfolio.
 * Manages:
 * - WebGL renderer, camera, cozy corner studio lighting
 * - Camera state machine (FREE_LOOK, NOTEBOOK_VIEW, PROJECT_VIEW, CONTACT_VIEW)
 * - Free mouse-move first-person look (no Pointer Lock)
 * - Center-screen AR raycaster for dot-reticle object detection in FREE_LOOK
 * - Pointer raycaster for direct 3D surface buttons on the Project Book & Contact Stand
 * - Click-and-drag horizontal 3D page turning while inspecting the Project Book
 * - Click-outside & Escape-to-return controls
 */

import * as THREE from "three";
import { DeskEnvironment } from "./DeskEnvironment";
import { ProjectBook } from "./ProjectBook";
import { NotebookObject } from "./NotebookObject";
import { DeskRobot } from "./DeskRobot";
import { BlueprintSelector } from "./BlueprintSelector";
import { ModuleSelector } from "./ModuleSelector";

const BASE_CAM_POS = new THREE.Vector3(0.02, 0.92, 1.24);
const BASE_YAW = 0.04;
const BASE_PITCH = -0.35;
const ROBOT_PATH_CAM_POS = new THREE.Vector3(0.02, 1.28, 0.98);
const ROBOT_PATH_BASE_YAW = 0.0;
const ROBOT_PATH_BASE_PITCH = -0.82;
const BLUEPRINT_CAM_POS = new THREE.Vector3(0.12, 0.89, 0.94);
const BLUEPRINT_BASE_YAW = 0.0;
const BLUEPRINT_BASE_PITCH = -0.03;
const BASE_FOV = 48;
const MIN_FOV = 20;

const FOCUS_READY_DELAY_MS = 450;
const DRAG_THRESHOLD_PX = 8;

export class DeskSceneManager {
  constructor(
    canvas,
    { profile, about, education, projects, aiAssistant, onStateChange, onTelemetry, onReady }
  ) {
    this.canvas = canvas;
    this.profile = profile;
    this.about = about;
    this.education = education;
    this.projects = projects;
    this.aiAssistant = aiAssistant;
    this.onStateChange = onStateChange;
    this.onTelemetry = onTelemetry;
    this.onReady = onReady;
    this.readyEmitted = false;

    // Core UI/interaction state
    this.mode = "FREE_LOOK"; // 'FREE_LOOK' | 'NOTEBOOK_VIEW' | 'PROJECT_VIEW' | 'CONTACT_VIEW' | 'ROBOT_PATH_MODE' | 'BLUEPRINT_SELECT_MODE' | 'MODULE_SELECT_MODE'
    this.selectedProjectIndex = 0;
    this.activeBlueprintId = aiAssistant?.defaultBlueprintId || "tank";
    this.modulesByBlueprint = {};
    (aiAssistant?.blueprints || []).forEach((bp) => {
      this.modulesByBlueprint[bp.id] = { ...(bp.defaultModules || {}) };
    });
    this.hoveredBlueprint = null;
    this.hoveredModuleAction = null;
    this.hoveredTarget = null;
    this.hoveredDocAction = null;
    this.lampOn = true;
    this.focusReady = false;
    this.focusTimer = null;

    // Free-look pointer state (normalized -1..1)
    this.pointerX = 0;
    this.pointerY = 0;
    // Subtle look/pan pointer state for Notebook & Project Book focus views
    this.focusPointerX = 0;
    this.focusPointerY = 0;
    this.smoothFocusX = 0;
    this.smoothFocusY = 0;
    this.mouseNdc = new THREE.Vector2(0, 0);
    this.yaw = BASE_YAW;
    this.pitch = BASE_PITCH;

    // Drag-to-flip state for Project Book
    this.dragState = {
      active: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastTime: 0,
      isDragging: false,
      direction: 0,
      velocity: 0,
    };
    this.suppressNextClick = false;

    // Camera transition state
    this.camPos = BASE_CAM_POS.clone();
    this.targetFov = BASE_FOV;
    this.currentFov = BASE_FOV;
    this.targetQuat = new THREE.Quaternion();
    this.freeLookQuat = new THREE.Quaternion();
    this.focusBaseQuat = new THREE.Quaternion();
    this.focusOffsetQuat = new THREE.Quaternion();
    this.focusEuler = new THREE.Euler(0, 0, 0, "YXZ");
    this.telemetryYaw = BASE_YAW;
    this.telemetryPitch = BASE_PITCH;
    this.lookHelperCam = new THREE.PerspectiveCamera();

    // Raycasters: center reticle in FREE_LOOK, pointer in diegetic focus views
    this.raycaster = new THREE.Raycaster();
    this.centerNdc = new THREE.Vector2(0, 0);
    this.deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.008);
    this.deskHitPoint = new THREE.Vector3();
    this.isDrawingRobotPath = false;

    // Loop bookkeeping
    this.rafId = null;
    this.disposed = false;
    this.lastTime = performance.now();
    this.elapsed = 0;
    this.lastTelemetryEmit = 0;

    this.initRendererAndScene();
    this.initLights();
    this.initObjects();
    this.bindEvents();
    this.refreshOnFontsReady();
    this.emitState();

    this.animate = this.animate.bind(this);
    this.animate();
  }

  initRendererAndScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#231f1d");
    this.scene.fog = new THREE.FogExp2("#231f1d", 0.14);

    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, w / h, 0.05, 18);
    this.camera.position.copy(this.camPos);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  initLights() {
    const hemi = new THREE.HemisphereLight("#ffe8cc", "#263338", 0.65);
    this.scene.add(hemi);

    const fill = new THREE.DirectionalLight("#dbeeff", 0.74);
    fill.position.set(1.8, 2.2, 2.0);
    fill.castShadow = false;
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight("#7ce8f5", 0.34);
    rim.position.set(1.4, 1.3, -1.6);
    this.scene.add(rim);
  }

  initObjects() {
    const maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy() || 8, 16);

    this.deskEnv = new DeskEnvironment(
      this.scene,
      this.profile,
      this.aiAssistant,
      maxAnisotropy
    );
    this.blueprintSelector = new BlueprintSelector(
      this.scene,
      this.aiAssistant?.blueprints || [],
      {
        activeId: this.activeBlueprintId,
        modulesByBlueprint: this.modulesByBlueprint,
        maxAnisotropy,
      }
    );
    this.moduleSelector = new ModuleSelector(
      this.scene,
      this.aiAssistant?.blueprints || [],
      {
        activeBlueprintId: this.activeBlueprintId,
        modulesByBlueprint: this.modulesByBlueprint,
        maxAnisotropy,
      }
    );
    this.projectBook = new ProjectBook(this.scene, this.projects, {
      maxAnisotropy,
      onPageChange: (nextIndex) => {
        this.selectedProjectIndex = nextIndex;
        this.emitState();
      },
    });
    this.notebook = new NotebookObject(this.scene, {
      profile: this.profile,
      about: this.about,
      education: this.education,
      maxAnisotropy,
    });
    this.robot = new DeskRobot(this.scene, {
      maxAnisotropy,
      onStateChange: () => this.emitState(),
    });

    this.interactableMeshes = [
      ...this.deskEnv.interactables,
      ...this.projectBook.interactables,
      ...this.notebook.interactables,
      ...this.robot.interactables,
    ];
  }

  refreshOnFontsReady() {
    if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
      const caveatLoads = [
        document.fonts.load("600 54px 'Caveat'").catch(() => {}),
        document.fonts.load("500 38px 'Caveat'").catch(() => {}),
      ];
      Promise.all([document.fonts.ready, ...caveatLoads]).then(() => {
        if (this.disposed) return;
        this.notebook.refreshTextures();
        this.projectBook.refreshTextures();
        this.deskEnv.refreshContactTexture();
        this.deskEnv.refreshAIScreenTexture();
        this.blueprintSelector.refreshTextures();
        this.moduleSelector.refreshTextures();
      });
    }
  }

  updateMouseNdc(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
    this.mouseNdc.set(nx, -ny);
    return { nx, ny };
  }

  bindEvents() {
    this.handleResize = () => {
      if (this.disposed) return;
      const w = this.canvas.parentElement?.clientWidth || window.innerWidth;
      const h = this.canvas.parentElement?.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };

    this.handleMouseMove = (e) => {
      const { nx, ny } = this.updateMouseNdc(e.clientX, e.clientY);
      if (
        this.mode === "FREE_LOOK" ||
        this.mode === "ROBOT_PATH_MODE" ||
        this.mode === "BLUEPRINT_SELECT_MODE" ||
        this.mode === "MODULE_SELECT_MODE"
      ) {
        this.pointerX = nx;
        this.pointerY = ny;
      } else if (
        (this.mode === "NOTEBOOK_VIEW" || this.mode === "PROJECT_VIEW") &&
        !this.dragState.isDragging
      ) {
        this.focusPointerX = nx;
        this.focusPointerY = ny;
      }
    };

    this.handleWheel = (e) => {
      const zoomable =
        this.mode === "FREE_LOOK" ||
        this.mode === "NOTEBOOK_VIEW" ||
        this.mode === "PROJECT_VIEW";
      if (!zoomable || this.dragState.isDragging) return;
      e.preventDefault();
      const delta = THREE.MathUtils.clamp(e.deltaY, -120, 120) / 100;
      this.targetFov = THREE.MathUtils.clamp(this.targetFov + delta * 3.2, MIN_FOV, BASE_FOV);
    };

    this.handlePointerDown = (e) => {
      if (e.button !== 0 || e.target !== this.canvas) return;
      if (this.mode === "ROBOT_PATH_MODE") {
        this.raycaster.setFromCamera(this.centerNdc, this.camera);
        const hit = this.raycaster.ray.intersectPlane(this.deskPlane, this.deskHitPoint);
        if (hit && this.robot.beginPathDraw(this.deskHitPoint)) {
          this.isDrawingRobotPath = true;
          this.canvas.style.cursor = "crosshair";
        }
        return;
      }
      if (this.mode !== "PROJECT_VIEW") return;

      this.updateMouseNdc(e.clientX, e.clientY);
      this.raycaster.setFromCamera(this.mouseNdc, this.camera);
      const surfaceHits = this.raycaster.intersectObjects(
        this.projectBook.getActiveDocumentSurfaces(),
        false
      );
      if (surfaceHits.length === 0) return;

      this.dragState = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastTime: performance.now(),
        isDragging: false,
        direction: 0,
        velocity: 0,
      };
    };

    this.handlePointerMove = (e) => {
      if (!this.dragState.active || this.mode !== "PROJECT_VIEW") return;

      const dx = e.clientX - this.dragState.startX;
      const rect = this.canvas.getBoundingClientRect();
      const verticalBias = THREE.MathUtils.clamp(
        ((e.clientY - rect.top) / rect.height - 0.5) * 2,
        -1,
        1
      );

      if (!this.dragState.isDragging && Math.abs(dx) > DRAG_THRESHOLD_PX) {
        this.dragState.isDragging = true;
        // Dragging right-to-left (dx < 0) turns forward (+1); left-to-right (dx > 0) turns back (-1)
        this.dragState.direction = dx < 0 ? 1 : -1;
        this.hoveredDocAction = null;
        this.projectBook.setHoveredAction(null);
        this.projectBook.beginDragFlip(this.dragState.direction, verticalBias);
        this.canvas.style.cursor = "grabbing";
      }

      if (this.dragState.isDragging) {
        const dragSpanPx = THREE.MathUtils.clamp(rect.width * 0.34, 240, 440);
        const signedDx = this.dragState.direction === 1 ? -dx : dx;
        const fraction = THREE.MathUtils.clamp(signedDx / dragSpanPx, 0, 1);

        const now = performance.now();
        const dtSec = Math.max((now - this.dragState.lastTime) / 1000, 0.008);
        const stepDx = e.clientX - this.dragState.lastX;
        const signedStep = this.dragState.direction === 1 ? -stepDx : stepDx;
        this.dragState.velocity = signedStep / dragSpanPx / dtSec;
        this.dragState.lastX = e.clientX;
        this.dragState.lastTime = now;

        this.projectBook.updateDragFlip(fraction, verticalBias);
      }
    };

    this.handlePointerUp = () => {
      if (this.isDrawingRobotPath) {
        this.isDrawingRobotPath = false;
        const committed = this.robot.finishPathDraw();
        this.suppressNextClick = true;
        if (committed && this.mode === "ROBOT_PATH_MODE") {
          this.closeFocus();
        }
        return;
      }
      if (!this.dragState.active) return;
      const wasDragging = this.dragState.isDragging;
      const releaseVelocity = this.dragState.velocity;

      this.dragState.active = false;
      this.dragState.isDragging = false;

      if (wasDragging) {
        this.projectBook.endDragFlip(releaseVelocity);
        this.suppressNextClick = true;
        this.canvas.style.cursor = "grab";
      }
    };

    this.handleClick = (e) => {
      if (e.target !== this.canvas) return;
      if (this.suppressNextClick) {
        this.suppressNextClick = false;
        return;
      }

      this.updateMouseNdc(e.clientX, e.clientY);

      if (this.mode === "FREE_LOOK") {
        if (!this.hoveredTarget) return;
        switch (this.hoveredTarget.type) {
          case "project-book":
            this.openProjectBook();
            break;
          case "notebook":
            this.openNotebook();
            break;
          case "lamp":
            this.toggleLamp();
            break;
          case "contact":
            this.openContact();
            break;
          case "robot":
            this.openRobotPathMode();
            break;
          case "ai-screen-blueprint":
            this.openBlueprintSelectMode();
            break;
          case "ai-screen-modules":
            this.openModuleSelectMode();
            break;
          default:
            break;
        }
        return;
      }

      if (this.mode === "BLUEPRINT_SELECT_MODE") {
        if (this.hoveredBlueprint) {
          this.selectBlueprint(this.hoveredBlueprint.id);
        } else {
          this.closeFocus();
        }
        return;
      }

      if (this.mode === "MODULE_SELECT_MODE") {
        if (this.hoveredModuleAction) {
          if (this.hoveredModuleAction.type === "done") {
            this.closeFocus();
          } else if (this.hoveredModuleAction.type === "set-module") {
            this.applyModuleSelection(
              this.hoveredModuleAction.groupKey,
              this.hoveredModuleAction.value
            );
          }
        } else {
          this.closeFocus();
        }
        return;
      }

      if (this.mode === "PROJECT_VIEW") {
        this.raycaster.setFromCamera(this.mouseNdc, this.camera);
        const actionHits = this.raycaster.intersectObjects(
          this.projectBook.getActiveDocumentActions(),
          false
        );
        if (actionHits.length > 0) {
          const action = actionHits[0].object.userData.docAction;
          if (action.type === "project-open-url" && action.url) {
            window.open(action.url, "_blank", "noopener,noreferrer");
          }
          return;
        }

        // Clicking outside the opened project book closes it back onto the stand
        const surfaceHits = this.raycaster.intersectObjects(
          this.projectBook.getActiveDocumentSurfaces(),
          false
        );
        if (surfaceHits.length === 0) {
          this.closeFocus();
        }
        return;
      }

      if (this.mode === "NOTEBOOK_VIEW") {
        this.raycaster.setFromCamera(this.mouseNdc, this.camera);
        const surfaceHits = this.raycaster.intersectObjects(
          this.notebook.getSurfaceMeshes(),
          false
        );
        if (surfaceHits.length === 0) {
          this.closeFocus();
        }
        return;
      }

      if (this.mode === "CONTACT_VIEW") {
        this.raycaster.setFromCamera(this.mouseNdc, this.camera);
        const actionHits = this.raycaster.intersectObjects(
          this.deskEnv.getContactActionMeshes(),
          false
        );
        if (actionHits.length > 0) {
          const action = actionHits[0].object.userData.docAction;
          if (action.type === "contact-link" && action.href) {
            if (action.external) {
              window.open(action.href, "_blank", "noopener,noreferrer");
            } else {
              window.location.href = action.href;
            }
          } else if (action.type === "contact-copy-email" && action.email) {
            try {
              navigator.clipboard?.writeText(action.email);
            } catch {
              // Ignore clipboard errors in restricted contexts
            }
            this.deskEnv.flashContactCopied();
          }
          return;
        }

        const surfaceHits = this.raycaster.intersectObjects(
          this.deskEnv.getContactSurfaceMeshes(),
          false
        );
        if (surfaceHits.length === 0) {
          this.closeFocus();
        }
      }
    };

    this.handleKeyDown = (e) => {
      if (e.key === "Escape" && this.mode !== "FREE_LOOK") {
        this.closeFocus();
      }
    };

    window.addEventListener("resize", this.handleResize);
    window.addEventListener("mousemove", this.handleMouseMove, { passive: true });
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("pointermove", this.handlePointerMove, { passive: true });
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
    this.canvas.addEventListener("click", this.handleClick);
    window.addEventListener("keydown", this.handleKeyDown);
  }

  emitState() {
    this.onStateChange?.({
      mode: this.mode,
      hoveredTarget: this.hoveredTarget,
      selectedProjectIndex: this.selectedProjectIndex,
      activeBlueprintId: this.activeBlueprintId,
      hoveredBlueprint: this.hoveredBlueprint,
      hoveredModuleAction: this.hoveredModuleAction,
      lampOn: this.lampOn,
      focusReady: this.focusReady,
      robotState: this.robot ? this.robot.getState() : null,
    });
  }

  scheduleFocusReady() {
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.focusReady = false;
    this.emitState();
    this.focusTimer = setTimeout(() => {
      if (this.disposed || this.mode === "FREE_LOOK") return;
      this.focusReady = true;
      this.emitState();
    }, FOCUS_READY_DELAY_MS);
  }

  resetFocusPointer() {
    this.focusPointerX = 0;
    this.focusPointerY = 0;
    this.smoothFocusX = 0;
    this.smoothFocusY = 0;
  }

  openNotebook() {
    this.mode = "NOTEBOOK_VIEW";
    this.targetFov = BASE_FOV;
    this.resetFocusPointer();
    this.hoveredTarget = null;
    this.hoveredDocAction = null;
    this.dragState.active = false;
    this.dragState.isDragging = false;
    this.notebook.setOpen(true);
    this.notebook.setHovered(false);
    this.projectBook.setOpen(false);
    this.projectBook.setHovered(false);
    this.projectBook.setHoveredAction(null);
    this.deskEnv.setContactHovered(false);
    this.deskEnv.setContactOpen(false);
    this.deskEnv.setAIScreenHoverZone(null);
    this.deskEnv.setAIScreenModeOpen(null);
    this.blueprintSelector.setOpen(false);
    this.blueprintSelector.setHoveredBlueprint(null);
    this.moduleSelector.setOpen(false);
    this.moduleSelector.setHoveredActionId(null);
    this.hoveredBlueprint = null;
    this.hoveredModuleAction = null;
    this.isDrawingRobotPath = false;
    this.robot.setHovered(false);
    this.robot.setGazed(false);
    this.robot.setPathModeOpen(false);
    this.robot.updateAimMarker(null, false);
    this.canvas.style.cursor = "default";
    this.scheduleFocusReady();
  }

  openProjectBook() {
    this.mode = "PROJECT_VIEW";
    this.targetFov = BASE_FOV;
    this.resetFocusPointer();
    this.hoveredTarget = null;
    this.hoveredDocAction = null;
    this.dragState.active = false;
    this.dragState.isDragging = false;
    this.notebook.setOpen(false);
    this.notebook.setHovered(false);
    this.projectBook.setOpen(true);
    this.projectBook.setHovered(false);
    this.deskEnv.setContactHovered(false);
    this.deskEnv.setContactOpen(false);
    this.deskEnv.setAIScreenHoverZone(null);
    this.deskEnv.setAIScreenModeOpen(null);
    this.blueprintSelector.setOpen(false);
    this.blueprintSelector.setHoveredBlueprint(null);
    this.moduleSelector.setOpen(false);
    this.moduleSelector.setHoveredActionId(null);
    this.hoveredBlueprint = null;
    this.hoveredModuleAction = null;
    this.isDrawingRobotPath = false;
    this.robot.setHovered(false);
    this.robot.setGazed(false);
    this.robot.setPathModeOpen(false);
    this.robot.updateAimMarker(null, false);
    this.canvas.style.cursor = "grab";
    this.scheduleFocusReady();
  }

  openContact() {
    this.mode = "CONTACT_VIEW";
    this.targetFov = BASE_FOV;
    this.hoveredTarget = null;
    this.hoveredDocAction = null;
    this.dragState.active = false;
    this.dragState.isDragging = false;
    this.notebook.setOpen(false);
    this.projectBook.setOpen(false);
    this.projectBook.setHoveredAction(null);
    this.deskEnv.setContactHovered(false);
    this.deskEnv.setContactOpen(true);
    this.deskEnv.setAIScreenHoverZone(null);
    this.deskEnv.setAIScreenModeOpen(null);
    this.blueprintSelector.setOpen(false);
    this.blueprintSelector.setHoveredBlueprint(null);
    this.moduleSelector.setOpen(false);
    this.moduleSelector.setHoveredActionId(null);
    this.hoveredBlueprint = null;
    this.hoveredModuleAction = null;
    this.isDrawingRobotPath = false;
    this.robot.setHovered(false);
    this.robot.setGazed(false);
    this.robot.setPathModeOpen(false);
    this.robot.updateAimMarker(null, false);
    this.canvas.style.cursor = "default";
    this.scheduleFocusReady();
  }

  openRobotPathMode() {
    this.mode = "ROBOT_PATH_MODE";
    this.targetFov = BASE_FOV;
    this.resetFocusPointer();
    this.hoveredTarget = null;
    this.hoveredDocAction = null;
    this.dragState.active = false;
    this.dragState.isDragging = false;
    this.isDrawingRobotPath = false;
    this.notebook.setOpen(false);
    this.notebook.setHovered(false);
    this.projectBook.setOpen(false);
    this.projectBook.setHovered(false);
    this.projectBook.setHoveredAction(null);
    this.deskEnv.setContactHovered(false);
    this.deskEnv.setContactOpen(false);
    this.deskEnv.setAIScreenHoverZone(null);
    this.deskEnv.setAIScreenModeOpen(null);
    this.blueprintSelector.setOpen(false);
    this.blueprintSelector.setHoveredBlueprint(null);
    this.moduleSelector.setOpen(false);
    this.moduleSelector.setHoveredActionId(null);
    this.hoveredBlueprint = null;
    this.hoveredModuleAction = null;
    this.robot.setHovered(false);
    this.robot.setGazed(false);
    this.robot.setPathModeOpen(true);
    this.canvas.style.cursor = "crosshair";
    this.scheduleFocusReady();
  }

  openBlueprintSelectMode() {
    this.mode = "BLUEPRINT_SELECT_MODE";
    this.targetFov = BASE_FOV;
    this.resetFocusPointer();
    this.hoveredTarget = null;
    this.hoveredDocAction = null;
    this.hoveredBlueprint = null;
    this.hoveredModuleAction = null;
    this.dragState.active = false;
    this.dragState.isDragging = false;
    this.isDrawingRobotPath = false;
    this.notebook.setOpen(false);
    this.notebook.setHovered(false);
    this.projectBook.setOpen(false);
    this.projectBook.setHovered(false);
    this.projectBook.setHoveredAction(null);
    this.deskEnv.setContactHovered(false);
    this.deskEnv.setContactOpen(false);
    this.deskEnv.setAIScreenHoverZone(null);
    this.deskEnv.setAIScreenModeOpen("blueprint");
    this.moduleSelector.setOpen(false);
    this.moduleSelector.setHoveredActionId(null);
    this.blueprintSelector.setHoveredBlueprint(null);
    this.blueprintSelector.setOpen(true);
    this.robot.setHovered(false);
    this.robot.setGazed(false);
    this.robot.setPathModeOpen(false);
    this.robot.updateAimMarker(null, false);
    this.canvas.style.cursor = "crosshair";
    this.scheduleFocusReady();
  }

  openModuleSelectMode() {
    this.mode = "MODULE_SELECT_MODE";
    this.targetFov = BASE_FOV;
    this.resetFocusPointer();
    this.hoveredTarget = null;
    this.hoveredDocAction = null;
    this.hoveredBlueprint = null;
    this.hoveredModuleAction = null;
    this.dragState.active = false;
    this.dragState.isDragging = false;
    this.isDrawingRobotPath = false;
    this.notebook.setOpen(false);
    this.notebook.setHovered(false);
    this.projectBook.setOpen(false);
    this.projectBook.setHovered(false);
    this.projectBook.setHoveredAction(null);
    this.deskEnv.setContactHovered(false);
    this.deskEnv.setContactOpen(false);
    this.deskEnv.setAIScreenHoverZone(null);
    this.deskEnv.setAIScreenModeOpen("modules");
    this.blueprintSelector.setOpen(false);
    this.blueprintSelector.setHoveredBlueprint(null);
    this.moduleSelector.setContext(this.activeBlueprintId, this.modulesByBlueprint);
    this.moduleSelector.setHoveredActionId(null);
    this.moduleSelector.setOpen(true);
    this.robot.setHovered(false);
    this.robot.setGazed(false);
    this.robot.setPathModeOpen(false);
    this.robot.updateAimMarker(null, false);
    this.canvas.style.cursor = "crosshair";
    this.scheduleFocusReady();
  }

  selectBlueprint(blueprintId) {
    this.activeBlueprintId = blueprintId;
    this.deskEnv.setActiveBlueprint(blueprintId);
    this.blueprintSelector.setActiveBlueprint(blueprintId);
    this.moduleSelector.setContext(blueprintId, this.modulesByBlueprint);
    this.closeFocus();
  }

  applyModuleSelection(groupKey, value) {
    const bpId = this.activeBlueprintId;
    const nextMods = {
      ...(this.modulesByBlueprint[bpId] || {}),
      [groupKey]: value,
    };
    this.modulesByBlueprint[bpId] = nextMods;
    this.deskEnv.setBlueprintModules(bpId, nextMods);
    this.blueprintSelector.updateBlueprintModules(bpId, nextMods);
    this.moduleSelector.setContext(bpId, this.modulesByBlueprint);
    this.emitState();
  }

  resetRobotToNormal() {
    this.robot?.clearPathAndResumeNormal();
    if (this.mode === "ROBOT_PATH_MODE") {
      this.closeFocus();
    }
  }

  closeFocus() {
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.mode = "FREE_LOOK";
    this.targetFov = BASE_FOV;
    this.resetFocusPointer();
    this.focusReady = false;
    this.hoveredDocAction = null;
    this.hoveredBlueprint = null;
    this.hoveredModuleAction = null;
    this.dragState.active = false;
    this.dragState.isDragging = false;
    this.isDrawingRobotPath = false;
    this.suppressNextClick = false;
    this.notebook.setOpen(false);
    this.projectBook.setOpen(false);
    this.projectBook.setHoveredAction(null);
    this.deskEnv.setHoveredContactAction(null);
    this.deskEnv.setContactHovered(false);
    this.deskEnv.setContactOpen(false);
    this.deskEnv.setAIScreenHoverZone(null);
    this.deskEnv.setAIScreenModeOpen(null);
    this.blueprintSelector.setOpen(false);
    this.blueprintSelector.setHoveredBlueprint(null);
    this.moduleSelector.setOpen(false);
    this.moduleSelector.setHoveredActionId(null);
    this.robot.setHovered(false);
    this.robot.setGazed(false);
    this.robot.setPathModeOpen(false);
    this.robot.updateAimMarker(null, false);
    this.canvas.style.cursor = "crosshair";
    this.emitState();
  }

  toggleLamp() {
    this.lampOn = !this.lampOn;
    this.deskEnv.setLampOn(this.lampOn);
    this.emitState();
  }

  updateRaycast() {
    if (this.mode === "FREE_LOOK") {
      this.raycaster.setFromCamera(this.centerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactableMeshes, false);

      let nextTarget = null;
      if (hits.length > 0 && hits[0].object.userData.interactable) {
        nextTarget = hits[0].object.userData.interactable;
      }

      const prevId = this.hoveredTarget?.id || null;
      const nextId = nextTarget?.id || null;

      if (prevId !== nextId) {
        this.hoveredTarget = nextTarget;
        const isRobot = nextTarget?.type === "robot";
        this.projectBook.setHovered(nextTarget?.type === "project-book");
        this.notebook.setHovered(nextTarget?.type === "notebook");
        this.deskEnv.setContactHovered(nextTarget?.type === "contact");
        this.deskEnv.setAIScreenHoverZone(
          nextTarget?.type === "ai-screen-blueprint"
            ? "blueprint"
            : nextTarget?.type === "ai-screen-modules"
              ? "modules"
              : null
        );
        this.robot.setHovered(isRobot);
        this.robot.setGazed(isRobot);
        this.canvas.style.cursor =
          nextTarget && nextTarget.type !== "info" ? "pointer" : "crosshair";
        this.emitState();
      }
      return;
    }

    if (this.hoveredTarget !== null) {
      this.hoveredTarget = null;
      this.projectBook.setHovered(false);
      this.notebook.setHovered(false);
      this.deskEnv.setContactHovered(false);
      this.deskEnv.setAIScreenHoverZone(null);
      this.robot.setHovered(false);
      this.robot.setGazed(false);
      this.emitState();
    }

    if (this.mode === "BLUEPRINT_SELECT_MODE") {
      this.raycaster.setFromCamera(this.centerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.blueprintSelector.interactables, false);
      const nextBp = hits.length > 0 ? hits[0].object.userData.blueprint : null;
      const prevBpId = this.hoveredBlueprint?.id || null;
      const nextBpId = nextBp?.id || null;

      if (prevBpId !== nextBpId) {
        this.hoveredBlueprint = nextBp;
        this.blueprintSelector.setHoveredBlueprint(nextBpId);
        this.canvas.style.cursor = nextBp ? "pointer" : "crosshair";
        this.emitState();
      }
      return;
    }

    if (this.mode === "MODULE_SELECT_MODE") {
      this.raycaster.setFromCamera(this.centerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.moduleSelector.interactables, false);
      const nextAction = hits.length > 0 ? hits[0].object.userData.moduleAction : null;
      const prevActionId = this.hoveredModuleAction?.id || null;
      const nextActionId = nextAction?.id || null;

      if (prevActionId !== nextActionId) {
        this.hoveredModuleAction = nextAction;
        this.moduleSelector.setHoveredActionId(nextActionId);
        this.canvas.style.cursor = nextAction ? "pointer" : "crosshair";
        this.emitState();
      }
      return;
    }

    if (this.mode === "PROJECT_VIEW") {
      if (this.dragState.isDragging) {
        this.canvas.style.cursor = "grabbing";
        return;
      }

      this.raycaster.setFromCamera(this.mouseNdc, this.camera);
      const actionHits = this.raycaster.intersectObjects(
        this.projectBook.getActiveDocumentActions(),
        false
      );
      const nextAction = actionHits.length > 0 ? actionHits[0].object.userData.docAction : null;
      const prevActionId = this.hoveredDocAction?.id || null;
      const nextActionId = nextAction?.id || null;

      if (prevActionId !== nextActionId) {
        this.hoveredDocAction = nextAction;
        this.projectBook.setHoveredAction(nextActionId);
      }

      if (nextAction) {
        this.canvas.style.cursor = "pointer";
      } else {
        const surfaceHits = this.raycaster.intersectObjects(
          this.projectBook.getActiveDocumentSurfaces(),
          false
        );
        this.canvas.style.cursor = surfaceHits.length > 0 ? "grab" : "default";
      }
      return;
    }

    if (this.mode === "CONTACT_VIEW") {
      this.raycaster.setFromCamera(this.mouseNdc, this.camera);
      const actionHits = this.raycaster.intersectObjects(
        this.deskEnv.getContactActionMeshes(),
        false
      );
      const nextAction = actionHits.length > 0 ? actionHits[0].object.userData.docAction : null;
      const prevActionId = this.hoveredDocAction?.id || null;
      const nextActionId = nextAction?.id || null;

      if (prevActionId !== nextActionId) {
        this.hoveredDocAction = nextAction;
        this.deskEnv.setHoveredContactAction(nextActionId);
        this.canvas.style.cursor = nextAction ? "pointer" : "default";
      }
    }
  }

  updateCamera(dt, elapsed) {
    const k = 1 - Math.exp(-6.5 * dt);
    const fovK = 1 - Math.exp(-10 * dt);
    this.currentFov += (this.targetFov - this.currentFov) * fovK;
    if (Math.abs(this.camera.fov - this.currentFov) > 0.005) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.mode === "FREE_LOOK") {
      const aspect = THREE.MathUtils.clamp(this.camera.aspect || 16 / 9, 1.0, 2.1);
      const pitchRange = 0.72;
      const yawRange = pitchRange * aspect;
      const targetYaw = BASE_YAW - this.pointerX * yawRange;
      const targetPitch = THREE.MathUtils.clamp(
        BASE_PITCH - this.pointerY * pitchRange,
        -1.08,
        0.38
      );

      this.yaw += (targetYaw - this.yaw) * k;
      this.pitch += (targetPitch - this.pitch) * k;
      this.telemetryYaw = this.yaw;
      this.telemetryPitch = this.pitch;

      const swayX = Math.sin(elapsed * 0.6) * 0.008;
      const swayY = Math.cos(elapsed * 0.85) * 0.006;

      const targetCamPos = new THREE.Vector3(
        BASE_CAM_POS.x + swayX,
        BASE_CAM_POS.y + swayY,
        BASE_CAM_POS.z
      );
      this.camera.position.lerp(targetCamPos, k);

      this.freeLookQuat.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
      this.camera.quaternion.slerp(this.freeLookQuat, k);
    } else if (this.mode === "NOTEBOOK_VIEW" || this.mode === "PROJECT_VIEW") {
      const isNotebook = this.mode === "NOTEBOOK_VIEW";
      const center = isNotebook
        ? this.notebook.getSpreadCenter()
        : this.projectBook.getSpreadCenter();
      const baseHeight = isNotebook ? 0.54 : 0.56;
      const baseZOffset = isNotebook ? 0.015 : 0.08;

      this.smoothFocusX += (this.focusPointerX - this.smoothFocusX) * k;
      this.smoothFocusY += (this.focusPointerY - this.smoothFocusY) * k;

      const zoomRatio = THREE.MathUtils.clamp(
        (BASE_FOV - this.currentFov) / (BASE_FOV - MIN_FOV),
        0,
        1
      );

      // Rotate camera in place like FREE_LOOK (local yaw/pitch, zero roll)
      const maxYaw = THREE.MathUtils.lerp(0.14, 0.4, zoomRatio);
      const maxPitch = THREE.MathUtils.lerp(0.1, 0.28, zoomRatio);
      const deltaYaw = -this.smoothFocusX * maxYaw;
      const deltaPitch = -this.smoothFocusY * maxPitch;

      const basePitch = -Math.atan2(baseHeight - center.y, baseZOffset);
      this.focusEuler.set(basePitch, 0, 0, "YXZ");
      this.focusBaseQuat.setFromEuler(this.focusEuler);
      this.focusEuler.set(deltaPitch, deltaYaw, 0, "YXZ");
      this.focusOffsetQuat.setFromEuler(this.focusEuler);
      this.targetQuat.copy(this.focusBaseQuat).multiply(this.focusOffsetQuat);

      this.telemetryYaw = deltaYaw;
      this.telemetryPitch = basePitch + deltaPitch;

      const targetCamPos = new THREE.Vector3(center.x, baseHeight, center.z + baseZOffset);
      this.camera.position.lerp(targetCamPos, k);
      this.camera.quaternion.slerp(this.targetQuat, k);
    } else if (this.mode === "CONTACT_VIEW") {
      const { cameraPos, lookAt } = this.deskEnv.getContactViewPose();

      this.lookHelperCam.position.copy(cameraPos);
      this.lookHelperCam.up.set(0, 1, 0);
      this.lookHelperCam.lookAt(lookAt);
      this.targetQuat.copy(this.lookHelperCam.quaternion);

      this.camera.position.lerp(cameraPos, k);
      this.camera.quaternion.slerp(this.targetQuat, k);
    } else if (this.mode === "ROBOT_PATH_MODE") {
      const aspect = THREE.MathUtils.clamp(this.camera.aspect || 16 / 9, 1.0, 2.1);
      const pitchRange = 0.62;
      const yawRange = pitchRange * aspect;
      const targetYaw = ROBOT_PATH_BASE_YAW - this.pointerX * yawRange;
      const targetPitch = THREE.MathUtils.clamp(
        ROBOT_PATH_BASE_PITCH - this.pointerY * pitchRange,
        -1.38,
        -0.25
      );

      this.yaw += (targetYaw - this.yaw) * k;
      this.pitch += (targetPitch - this.pitch) * k;
      this.telemetryYaw = this.yaw;
      this.telemetryPitch = this.pitch;

      const swayX = Math.sin(elapsed * 0.6) * 0.006;
      const swayY = Math.cos(elapsed * 0.85) * 0.005;
      const targetCamPos = new THREE.Vector3(
        ROBOT_PATH_CAM_POS.x + swayX,
        ROBOT_PATH_CAM_POS.y + swayY,
        ROBOT_PATH_CAM_POS.z
      );
      this.camera.position.lerp(targetCamPos, k);

      this.freeLookQuat.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
      this.camera.quaternion.slerp(this.freeLookQuat, k);
    } else if (
      this.mode === "BLUEPRINT_SELECT_MODE" ||
      this.mode === "MODULE_SELECT_MODE"
    ) {
      const aspect = THREE.MathUtils.clamp(this.camera.aspect || 16 / 9, 1.0, 2.1);
      const pitchRange = 0.45;
      const yawRange = pitchRange * aspect;
      const targetYaw = BLUEPRINT_BASE_YAW - this.pointerX * yawRange;
      const targetPitch = THREE.MathUtils.clamp(
        BLUEPRINT_BASE_PITCH - this.pointerY * pitchRange,
        -0.55,
        0.45
      );

      this.yaw += (targetYaw - this.yaw) * k;
      this.pitch += (targetPitch - this.pitch) * k;
      this.telemetryYaw = this.yaw;
      this.telemetryPitch = this.pitch;

      const swayX = Math.sin(elapsed * 0.6) * 0.005;
      const swayY = Math.cos(elapsed * 0.85) * 0.004;
      const targetCamPos = new THREE.Vector3(
        BLUEPRINT_CAM_POS.x + swayX,
        BLUEPRINT_CAM_POS.y + swayY,
        BLUEPRINT_CAM_POS.z
      );
      this.camera.position.lerp(targetCamPos, k);

      this.freeLookQuat.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
      this.camera.quaternion.slerp(this.freeLookQuat, k);
    }
  }

  animate() {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    this.updateCamera(dt, this.elapsed);
    if (this.mode === "ROBOT_PATH_MODE") {
      this.camera.updateMatrixWorld();
      this.raycaster.setFromCamera(this.centerNdc, this.camera);
      const hit = this.raycaster.ray.intersectPlane(this.deskPlane, this.deskHitPoint);
      this.robot.updateAimMarker(hit ? this.deskHitPoint : null, true);
      if (this.isDrawingRobotPath && hit) {
        this.robot.appendPathPoint(this.deskHitPoint);
      }
    }
    this.deskEnv.update(dt, this.elapsed);
    this.blueprintSelector.update(dt, this.elapsed);
    this.moduleSelector.update(dt, this.elapsed);
    this.projectBook.update(dt);
    this.notebook.update(dt);
    const robotPaused =
      this.mode === "NOTEBOOK_VIEW" ||
      this.mode === "PROJECT_VIEW" ||
      this.mode === "CONTACT_VIEW";
    this.robot.update(dt, this.elapsed, { paused: robotPaused });
    this.updateRaycast();

    this.renderer.render(this.scene, this.camera);

    if (!this.readyEmitted) {
      this.readyEmitted = true;
      this.onReady?.();
    }

    if (this.onTelemetry && now - this.lastTelemetryEmit > 90) {
      this.lastTelemetryEmit = now;
      const azimuth = Math.round(THREE.MathUtils.radToDeg(-this.telemetryYaw));
      const elevation = Math.round(THREE.MathUtils.radToDeg(this.telemetryPitch));
      const zoom = Number((BASE_FOV / this.currentFov).toFixed(1));
      this.onTelemetry({ azimuth, elevation, zoom });
    }
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.deskEnv?.dispose();
    this.blueprintSelector?.dispose();
    this.moduleSelector?.dispose();
    this.projectBook?.dispose();
    this.robot?.dispose();

    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("mousemove", this.handleMouseMove);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerUp);
    this.canvas.removeEventListener("click", this.handleClick);
    window.removeEventListener("keydown", this.handleKeyDown);

    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
    this.renderer.dispose();
  }
}
