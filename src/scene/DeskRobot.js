/**
 * Interactive 3D Near-Hemisphere Desk Companion Robot with AR Path Following.
 * - Dome-shaped glossy shell with minimalist 2-eye OLED face:
 *     - "normal": "- -"
 *     - "fun":    "^ ^"
 *     - "angry":  slanted angry eyes (triggered only when AR path commands are
 *                 issued less than 20 seconds apart)
 * - Two drive modes:
 *     1. NORMAL: autonomous orthogonal roaming (X / Z axes) avoiding desk edges
 *        and all desk objects. Randomly shifts between "normal" and "fun".
 *     2. AR_PATH: follows a glowing cyan AR path drawn directly on the desk surface
 *        within desk bounds and a maximum path length limit.
 * - Immediately pauses in place whenever the user aims the AR reticle at it.
 */

import * as THREE from "three";
import { createRobotFaceTexture } from "./textures";

const ROBOT_RADIUS = 0.052;
const ROBOT_CLEARANCE = ROBOT_RADIUS + 0.022;

// Safe drivable & drawable area inside the wooden desktop
const DESK_SAFE_BOUNDS = {
  minX: -1.04,
  maxX: 1.12,
  minZ: -0.6,
  maxZ: 0.56,
};

// Outer physical desk surface bounds used to reject off-desk drawing
const DESK_SURFACE_BOUNDS = {
  minX: -1.52,
  maxX: 1.44,
  minZ: -0.92,
  maxZ: 0.72,
};

// Desk mat footprint (top surface at y = 0.008)
const MAT_BOUNDS = {
  minX: -0.62,
  maxX: 0.74,
  minZ: -0.28,
  maxZ: 0.44,
};

const MAX_PATH_LENGTH = 2.6;
const MIN_PATH_LENGTH = 0.09;
const MIN_POINT_SPACING = 0.036;
const ANGRY_COOLDOWN_MS = 20000;

// 2D desk obstacle footprints (keep robot and AR paths from clipping desk items)
const OBSTACLES = [
  // Lamp base
  { kind: "circle", x: -1.14, z: -0.58, r: 0.17 },
  // Potted succulent
  { kind: "circle", x: -1.32, z: -0.06, r: 0.12 },
  // Project book slanted wooden stand
  { kind: "box", minX: -0.89, maxX: -0.34, minZ: -0.57, maxZ: -0.09 },
  // Contact stand
  { kind: "box", minX: 0.64, maxX: 1.09, minZ: -0.58, maxZ: -0.28 },
  // ESP32 PCB
  { kind: "box", minX: 0.79, maxX: 1.06, minZ: -0.25, maxZ: 0.04 },
  // Ceramic coffee mug
  { kind: "circle", x: 0.98, z: 0.12, r: 0.09 },
  // Closed hardcover Notebook
  { kind: "box", minX: 0.27, maxX: 0.65, minZ: -0.04, maxZ: 0.4 },
];

// Four orthogonal desk directions (+X, -X, +Z, -Z)
const ORTHO_DIRS = [
  { dx: 1, dz: 0, yaw: Math.PI / 2 },
  { dx: -1, dz: 0, yaw: -Math.PI / 2 },
  { dx: 0, dz: 1, yaw: 0 },
  { dx: 0, dz: -1, yaw: Math.PI },
];

const MOOD_COLORS = {
  normal: "#4ef2ff",
  fun: "#3ef0b4",
  angry: "#ff5a5f",
};

const ROBOT_META = {
  type: "robot",
  id: "robot",
  title: "Dome Bot",
  subtitle: "Click to draw AR path",
};

function wrapAngleDiff(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function getSurfaceY(x, z) {
  if (
    x >= MAT_BOUNDS.minX &&
    x <= MAT_BOUNDS.maxX &&
    z >= MAT_BOUNDS.minZ &&
    z <= MAT_BOUNDS.maxZ
  ) {
    return 0.008;
  }
  return 0.0;
}

function isInsideDeskSurface(x, z) {
  return (
    x >= DESK_SURFACE_BOUNDS.minX &&
    x <= DESK_SURFACE_BOUNDS.maxX &&
    z >= DESK_SURFACE_BOUNDS.minZ &&
    z <= DESK_SURFACE_BOUNDS.maxZ
  );
}

function isPointBlocked(x, z, margin = ROBOT_CLEARANCE) {
  if (
    x < DESK_SAFE_BOUNDS.minX ||
    x > DESK_SAFE_BOUNDS.maxX ||
    z < DESK_SAFE_BOUNDS.minZ ||
    z > DESK_SAFE_BOUNDS.maxZ
  ) {
    return true;
  }

  for (let i = 0; i < OBSTACLES.length; i++) {
    const obs = OBSTACLES[i];
    if (obs.kind === "circle") {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const minR = obs.r + margin;
      if (dx * dx + dz * dz < minR * minR) return true;
    } else {
      if (
        x >= obs.minX - margin &&
        x <= obs.maxX + margin &&
        z >= obs.minZ - margin &&
        z <= obs.maxZ + margin
      ) {
        return true;
      }
    }
  }
  return false;
}

function clampAndPushOut(x, z, margin = ROBOT_CLEARANCE) {
  let cx = THREE.MathUtils.clamp(x, DESK_SAFE_BOUNDS.minX, DESK_SAFE_BOUNDS.maxX);
  let cz = THREE.MathUtils.clamp(z, DESK_SAFE_BOUNDS.minZ, DESK_SAFE_BOUNDS.maxZ);

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < OBSTACLES.length; i++) {
      const obs = OBSTACLES[i];
      if (obs.kind === "circle") {
        const dx = cx - obs.x;
        const dz = cz - obs.z;
        const dist = Math.hypot(dx, dz);
        const minR = obs.r + margin;
        if (dist < minR) {
          const nx = dist > 0.0001 ? dx / dist : 1;
          const nz = dist > 0.0001 ? dz / dist : 0;
          cx = obs.x + nx * minR;
          cz = obs.z + nz * minR;
        }
      } else {
        const minX = obs.minX - margin;
        const maxX = obs.maxX + margin;
        const minZ = obs.minZ - margin;
        const maxZ = obs.maxZ + margin;
        if (cx > minX && cx < maxX && cz > minZ && cz < maxZ) {
          const dl = cx - minX;
          const dr = maxX - cx;
          const dt = cz - minZ;
          const db = maxZ - cz;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) cx = minX;
          else if (m === dr) cx = maxX;
          else if (m === dt) cz = minZ;
          else cz = maxZ;
        }
      }
    }
    cx = THREE.MathUtils.clamp(cx, DESK_SAFE_BOUNDS.minX, DESK_SAFE_BOUNDS.maxX);
    cz = THREE.MathUtils.clamp(cz, DESK_SAFE_BOUNDS.minZ, DESK_SAFE_BOUNDS.maxZ);
  }

  return new THREE.Vector2(cx, cz);
}

export class DeskRobot {
  constructor(scene, { maxAnisotropy = 8, onStateChange } = {}) {
    this.scene = scene;
    this.maxAnisotropy = maxAnisotropy;
    this.onStateChange = onStateChange;

    this.interactables = [];

    // Core position & orientation (starts in open space on left-center desk mat)
    this.pos = new THREE.Vector3(-0.14, getSurfaceY(-0.14, 0.12), 0.12);
    this.yaw = 0; // +Z faces viewer
    this.targetYaw = 0;

    // Drive mode: "NORMAL" (orthogonal roam) | "AR_PATH" (following drawn path)
    this.driveMode = "NORMAL";
    this.isHovered = false;
    this.isGazed = false;
    this.isPathModeOpen = false;

    // Emotion state (automatically managed)
    this.mood = Math.random() < 0.55 ? "normal" : "fun";
    this.nextMoodSwitchIn = 5 + Math.random() * 4;
    this.lastCommandTime = null;
    this.angryUntil = 0;

    // Natural blinking state
    this.isBlinking = false;
    this.blinkTimer = 2.5 + Math.random() * 2.5;
    this.blinkDuration = 0;

    // Orthogonal roaming state
    this.dirIndex = 0;
    this.legRemaining = 0.28;
    this.turnPause = 0.25;
    this.chooseNextOrthoDirection(true);

    // AR path drawing & following state
    this.isDrawingPath = false;
    this.draftPoints = [];
    this.draftLength = 0;
    this.draftMaxReached = false;

    this.activePath = [];
    this.activePathLength = 0;
    this.pathIndex = 0;
    this.pathStepDir = 1; // +1 outbound, -1 return (1 round-trip then NORMAL)

    // Pre-built OLED face textures for instant zero-lag mood & blink swaps
    this.faceTextures = {
      normal: createRobotFaceTexture("normal", { blink: false, anisotropy: maxAnisotropy }),
      normalBlink: createRobotFaceTexture("normal", { blink: true, anisotropy: maxAnisotropy }),
      fun: createRobotFaceTexture("fun", { blink: false, anisotropy: maxAnisotropy }),
      funBlink: createRobotFaceTexture("fun", { blink: true, anisotropy: maxAnisotropy }),
      angry: createRobotFaceTexture("angry", { blink: false, anisotropy: maxAnisotropy }),
      angryBlink: createRobotFaceTexture("angry", { blink: true, anisotropy: maxAnisotropy }),
    };

    this.root = new THREE.Group();
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    scene.add(this.root);

    this.arPathGroup = new THREE.Group();
    scene.add(this.arPathGroup);
    this.pathTubeMesh = null;
    this.pathNodeMeshes = [];

    this.buildRobotMesh();
    this.buildAimMarker();
    this.applyFaceVisuals();
  }

  buildAimMarker() {
    this.aimMarkerGroup = new THREE.Group();
    this.aimMarkerGroup.visible = false;

    const ringGeo = new THREE.RingGeometry(0.012, 0.019, 28);
    this.aimRingMat = new THREE.MeshBasicMaterial({
      color: "#4ef2ff",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    const ring = new THREE.Mesh(ringGeo, this.aimRingMat);
    ring.rotation.x = -Math.PI / 2;
    this.aimMarkerGroup.add(ring);

    const dotGeo = new THREE.CircleGeometry(0.0045, 16);
    this.aimDotMat = new THREE.MeshBasicMaterial({
      color: "#4ef2ff",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const dot = new THREE.Mesh(dotGeo, this.aimDotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.0005;
    this.aimMarkerGroup.add(dot);

    this.scene.add(this.aimMarkerGroup);
  }

  updateAimMarker(worldPoint, visible) {
    if (!this.aimMarkerGroup) return;
    if (!visible || !worldPoint || !isInsideDeskSurface(worldPoint.x, worldPoint.z)) {
      this.aimMarkerGroup.visible = false;
      return;
    }

    const safePt = clampAndPushOut(worldPoint.x, worldPoint.z, ROBOT_RADIUS + 0.012);
    this.aimMarkerGroup.position.set(
      safePt.x,
      getSurfaceY(safePt.x, safePt.y) + 0.0085,
      safePt.y
    );
    this.aimMarkerGroup.visible = true;

    const color =
      this.isDrawingPath && this.draftMaxReached
        ? "#ffb84d"
        : this.isDrawingPath
          ? "#3ef0b4"
          : "#4ef2ff";
    this.aimRingMat.color.set(color);
    this.aimDotMat.color.set(color);
  }

  buildRobotMesh() {
    this.bodyGroup = new THREE.Group();
    this.root.add(this.bodyGroup);

    // Flat dark rubberized drive skirt resting right on the desk
    const baseMat = new THREE.MeshStandardMaterial({
      color: "#1b2226",
      roughness: 0.65,
      metalness: 0.25,
    });
    const baseCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(ROBOT_RADIUS * 0.96, ROBOT_RADIUS * 0.99, 0.011, 32),
      baseMat
    );
    baseCylinder.position.y = 0.0055;
    baseCylinder.castShadow = true;
    baseCylinder.receiveShadow = true;
    this.bodyGroup.add(baseCylinder);

    // Glowing mood-reactive LED ring right above the dark base skirt
    this.ledRingMat = new THREE.MeshBasicMaterial({
      color: MOOD_COLORS[this.mood],
      transparent: true,
      opacity: 0.9,
    });
    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(ROBOT_RADIUS * 0.965, 0.0024, 10, 40),
      this.ledRingMat
    );
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = 0.012;
    this.bodyGroup.add(ledRing);

    // Near-hemisphere glossy ceramic dome shell (phiLength = PI * 0.54)
    const shellMat = new THREE.MeshStandardMaterial({
      color: "#e6ecee",
      roughness: 0.28,
      metalness: 0.08,
    });
    const domeGeo = new THREE.SphereGeometry(
      ROBOT_RADIUS,
      36,
      24,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.54
    );
    const dome = new THREE.Mesh(domeGeo, shellMat);
    dome.position.y = 0.011;
    dome.castShadow = true;
    dome.receiveShadow = true;
    this.bodyGroup.add(dome);

    // Subtle dark bezel ring & curved OLED face visor on the front (+Z) of the dome.
    // SphereGeometry azimuth phi=PI/2 aligns cleanly with +Z.
    const visorPhiStart = Math.PI * 0.5 - 0.68;
    const visorPhiLength = 1.36;
    const visorThetaStart = 0.5;
    const visorThetaLength = 0.68;

    const bezelGeo = new THREE.SphereGeometry(
      ROBOT_RADIUS + 0.0008,
      24,
      14,
      visorPhiStart - 0.05,
      visorPhiLength + 0.1,
      visorThetaStart - 0.04,
      visorThetaLength + 0.08
    );
    const bezelMesh = new THREE.Mesh(
      bezelGeo,
      new THREE.MeshStandardMaterial({
        color: "#11191d",
        roughness: 0.22,
        metalness: 0.35,
      })
    );
    bezelMesh.position.y = 0.011;
    this.bodyGroup.add(bezelMesh);

    // Curved OLED display face with 2 expressive eyes
    const faceGeo = new THREE.SphereGeometry(
      ROBOT_RADIUS + 0.0014,
      24,
      14,
      visorPhiStart,
      visorPhiLength,
      visorThetaStart,
      visorThetaLength
    );
    this.faceMat = new THREE.MeshStandardMaterial({
      map: this.faceTextures.normal,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: this.faceTextures.normal,
      emissiveIntensity: 0.92,
      roughness: 0.18,
      metalness: 0.05,
    });
    const faceMesh = new THREE.Mesh(faceGeo, this.faceMat);
    faceMesh.position.y = 0.011;
    this.bodyGroup.add(faceMesh);

    // Subtle top sensor dot on the crown of the dome
    const crownDot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.008, 0.003, 16),
      baseMat
    );
    crownDot.position.y = 0.011 + ROBOT_RADIUS - 0.0005;
    this.bodyGroup.add(crownDot);

    // AR wireframe hover glow dome (matches Notebook / Project Book / Contact Stand)
    const hoverDomeGeo = new THREE.SphereGeometry(
      ROBOT_RADIUS + 0.0075,
      14,
      10,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.56
    );
    this.borderGlowMat = new THREE.MeshBasicMaterial({
      color: "#4ef2ff",
      transparent: true,
      opacity: 0,
      wireframe: true,
    });
    const hoverDome = new THREE.Mesh(hoverDomeGeo, this.borderGlowMat);
    hoverDome.position.y = 0.011;
    this.bodyGroup.add(hoverDome);

    // Forgiving invisible hitbox for smooth AR dot-reticle lock while moving
    const hitBox = new THREE.Mesh(
      new THREE.CylinderGeometry(ROBOT_RADIUS + 0.04, ROBOT_RADIUS + 0.04, 0.12, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.055;
    hitBox.userData.interactable = ROBOT_META;
    this.root.add(hitBox);

    this.root.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactable = ROBOT_META;
      }
    });
    this.interactables.push(hitBox);
  }

  getState() {
    const length = this.isDrawingPath ? this.draftLength : this.activePathLength;
    return {
      mood: this.mood,
      driveMode: this.driveMode,
      hasPath: this.activePath.length >= 2,
      isDrawing: this.isDrawingPath,
      pathLength: Number(length.toFixed(2)),
      maxPathLength: MAX_PATH_LENGTH,
      isPathFull: this.isDrawingPath && this.draftMaxReached,
      isGazed: this.isGazed,
    };
  }

  emitRobotState() {
    this.onStateChange?.(this.getState());
  }

  pickRandomCalmMood() {
    return Math.random() < 0.52 ? "normal" : "fun";
  }

  setMood(nextMood) {
    if (this.mood === nextMood) return;
    this.mood = nextMood;
    this.applyFaceVisuals();
    this.emitRobotState();
  }

  applyFaceVisuals() {
    const key = this.isBlinking ? `${this.mood}Blink` : this.mood;
    const tex = this.faceTextures[key] || this.faceTextures.normal;
    if (this.faceMat) {
      this.faceMat.map = tex;
      this.faceMat.emissiveMap = tex;
      this.faceMat.needsUpdate = true;
    }
    if (this.ledRingMat) {
      this.ledRingMat.color.set(MOOD_COLORS[this.mood] || MOOD_COLORS.normal);
    }
  }

  setHovered(hovered) {
    this.isHovered = hovered;
  }

  setGazed(gazed) {
    if (this.isGazed === gazed) return;
    this.isGazed = gazed;
    this.emitRobotState();
  }

  setPathModeOpen(open) {
    this.isPathModeOpen = open;
    if (!open) {
      if (this.aimMarkerGroup) this.aimMarkerGroup.visible = false;
      if (this.isDrawingPath) {
        this.cancelPathDraw();
      }
    }
  }

  /**
   * Selects a valid orthogonal (+X, -X, +Z, -Z) travel direction with open clearance.
   */
  chooseNextOrthoDirection(allowSame = false) {
    const candidates = [];
    for (let i = 0; i < ORTHO_DIRS.length; i++) {
      const d = ORTHO_DIRS[i];
      // Measure open free distance in this axis direction
      let freeDist = 0;
      const step = 0.04;
      for (let dist = step; dist <= 0.72; dist += step) {
        if (isPointBlocked(this.pos.x + d.dx * dist, this.pos.z + d.dz * dist)) {
          break;
        }
        freeDist = dist;
      }
      if (freeDist >= 0.12) {
        const isPerp =
          ORTHO_DIRS[this.dirIndex].dx * d.dx + ORTHO_DIRS[this.dirIndex].dz * d.dz === 0;
        const weight =
          (isPerp ? 2.4 : allowSame && i === this.dirIndex ? 1.2 : 0.45) * (0.4 + freeDist);
        candidates.push({ index: i, freeDist, weight });
      }
    }

    if (candidates.length === 0) {
      // Fallback: gently push out of any tight corner and reverse
      const safe = clampAndPushOut(this.pos.x, this.pos.z);
      this.pos.x = safe.x;
      this.pos.z = safe.y;
      this.dirIndex = (this.dirIndex + 1) % ORTHO_DIRS.length;
      this.targetYaw = ORTHO_DIRS[this.dirIndex].yaw;
      this.legRemaining = 0.2;
      return;
    }

    const totalWeight = candidates.reduce((acc, c) => acc + c.weight, 0);
    let r = Math.random() * totalWeight;
    let chosen = candidates[0];
    for (let i = 0; i < candidates.length; i++) {
      r -= candidates[i].weight;
      if (r <= 0) {
        chosen = candidates[i];
        break;
      }
    }

    this.dirIndex = chosen.index;
    this.targetYaw = ORTHO_DIRS[this.dirIndex].yaw;
    const maxLeg = Math.min(0.62, chosen.freeDist - 0.04);
    const minLeg = Math.min(0.2, maxLeg);
    this.legRemaining = minLeg + Math.random() * Math.max(0.05, maxLeg - minLeg);
    this.turnPause = 0.16 + Math.random() * 0.18;
  }

  /**
   * Starts drawing a new AR path directly on the desk surface.
   * Returns true if the point lies inside the desk footprint.
   */
  beginPathDraw(worldPoint) {
    if (!worldPoint || !isInsideDeskSurface(worldPoint.x, worldPoint.z)) {
      return false;
    }
    const safePt = clampAndPushOut(worldPoint.x, worldPoint.z, ROBOT_RADIUS + 0.012);
    this.isDrawingPath = true;
    this.draftPoints = [safePt];
    this.draftLength = 0;
    this.draftMaxReached = false;
    this.rebuildArPathVisuals(this.draftPoints, true);
    this.emitRobotState();
    return true;
  }

  /**
   * Appends a point to the AR path while enforcing desk bounds, obstacle clearance,
   * and the maximum path length rule.
   */
  appendPathPoint(worldPoint) {
    if (!this.isDrawingPath || !worldPoint) return false;
    if (!isInsideDeskSurface(worldPoint.x, worldPoint.z)) return false;
    if (this.draftMaxReached) return false;

    const safePt = clampAndPushOut(worldPoint.x, worldPoint.z, ROBOT_RADIUS + 0.012);
    const prev = this.draftPoints[this.draftPoints.length - 1];
    const segLen = prev.distanceTo(safePt);
    if (segLen < MIN_POINT_SPACING) return false;

    if (this.draftLength + segLen >= MAX_PATH_LENGTH) {
      const remaining = MAX_PATH_LENGTH - this.draftLength;
      if (remaining > 0.01) {
        const clamped = prev
          .clone()
          .add(safePt.clone().sub(prev).normalize().multiplyScalar(remaining));
        this.draftPoints.push(clamped);
        this.draftLength = MAX_PATH_LENGTH;
      }
      this.draftMaxReached = true;
      this.rebuildArPathVisuals(this.draftPoints, true);
      this.emitRobotState();
      return true;
    }

    this.draftPoints.push(safePt);
    this.draftLength += segLen;
    this.rebuildArPathVisuals(this.draftPoints, true);
    this.emitRobotState();
    return true;
  }

  cancelPathDraw() {
    this.isDrawingPath = false;
    this.draftPoints = [];
    this.draftLength = 0;
    this.draftMaxReached = false;
    this.rebuildArPathVisuals(this.activePath, false);
    this.emitRobotState();
  }

  /**
   * Commits the drawn AR path when pointer is released.
   * Applies the < 20s angry emotion rule when commands are issued too frequently.
   */
  finishPathDraw() {
    if (!this.isDrawingPath) return false;
    this.isDrawingPath = false;

    if (this.draftPoints.length < 2 || this.draftLength < MIN_PATH_LENGTH) {
      this.draftPoints = [];
      this.draftLength = 0;
      this.draftMaxReached = false;
      this.rebuildArPathVisuals(this.activePath, false);
      this.emitRobotState();
      return false;
    }

    // Commit path and switch to AR_PATH drive mode
    this.activePath = this.draftPoints.map((p) => p.clone());
    this.activePathLength = this.draftLength;
    this.driveMode = "AR_PATH";
    this.pathIndex = 0;
    this.pathStepDir = 1;

    // Emotion rule:
    // - Angry ONLY when consecutive AR path commands are < 20s apart
    // - Otherwise random between "normal" and "fun"
    const now = performance.now();
    const isRapidCommand =
      this.lastCommandTime !== null && now - this.lastCommandTime < ANGRY_COOLDOWN_MS;
    this.lastCommandTime = now;

    if (isRapidCommand) {
      this.angryUntil = now + ANGRY_COOLDOWN_MS;
      this.mood = "angry";
    } else {
      this.angryUntil = 0;
      this.mood = this.pickRandomCalmMood();
      this.nextMoodSwitchIn = 5.5 + Math.random() * 4.5;
    }
    this.applyFaceVisuals();

    this.draftPoints = [];
    this.draftLength = 0;
    this.draftMaxReached = false;
    this.rebuildArPathVisuals(this.activePath, false);
    this.emitRobotState();
    return true;
  }

  /**
   * Clears the AR path and returns the robot to autonomous orthogonal roaming.
   */
  clearPathAndResumeNormal() {
    this.isDrawingPath = false;
    this.draftPoints = [];
    this.draftLength = 0;
    this.draftMaxReached = false;
    this.activePath = [];
    this.activePathLength = 0;
    this.driveMode = "NORMAL";
    this.angryUntil = 0;
    this.mood = this.pickRandomCalmMood();
    this.nextMoodSwitchIn = 5 + Math.random() * 4;
    this.applyFaceVisuals();
    this.clearArPathVisuals();
    this.chooseNextOrthoDirection(false);
    this.emitRobotState();
  }

  /**
   * Called automatically when the robot finishes one complete outbound + return
   * trip along the AR path. Clears the AR hologram path and resumes autonomous
   * orthogonal roaming while preserving any active angry cooldown timer.
   */
  completeArPathAndResumeNormal() {
    this.activePath = [];
    this.activePathLength = 0;
    this.pathIndex = 0;
    this.pathStepDir = 1;
    this.driveMode = "NORMAL";
    this.clearArPathVisuals();
    this.chooseNextOrthoDirection(false);
    this.emitRobotState();
  }

  clearArPathVisuals() {
    if (this.pathTubeMesh) {
      this.arPathGroup.remove(this.pathTubeMesh);
      this.pathTubeMesh.geometry?.dispose();
      this.pathTubeMesh.material?.dispose();
      this.pathTubeMesh = null;
    }
    this.pathNodeMeshes.forEach((m) => {
      this.arPathGroup.remove(m);
      m.geometry?.dispose();
      m.material?.dispose();
    });
    this.pathNodeMeshes = [];
  }

  rebuildArPathVisuals(points2D, isDraft) {
    this.clearArPathVisuals();
    if (!points2D || points2D.length === 0) return;

    const lineColor =
      isDraft && this.draftMaxReached
        ? "#ffb84d"
        : !isDraft && this.mood === "angry"
          ? "#ff6b6b"
          : "#4ef2ff";

    const pts3D = points2D.map(
      (p) => new THREE.Vector3(p.x, getSurfaceY(p.x, p.y) + 0.007, p.y)
    );

    if (pts3D.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(pts3D, false, "centripetal", 0.35);
      const tubularSegments = Math.min(180, Math.max(16, pts3D.length * 6));
      const tubeGeo = new THREE.TubeGeometry(curve, tubularSegments, 0.0042, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: lineColor,
        transparent: true,
        opacity: isDraft ? 0.92 : 0.72,
      });
      this.pathTubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      this.arPathGroup.add(this.pathTubeMesh);
    }

    // Start & end AR holographic waypoint rings
    const markerIndices = pts3D.length === 1 ? [0] : [0, pts3D.length - 1];
    markerIndices.forEach((idx, mIdx) => {
      const p = pts3D[idx];
      const ringGeo = new THREE.RingGeometry(0.014, 0.022, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: mIdx === 0 ? "#3ef0b4" : lineColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, p.y + 0.001, p.z);
      this.arPathGroup.add(ring);
      this.pathNodeMeshes.push(ring);
    });
  }

  updateEmotionTimers(dt) {
    // Natural blink animation
    if (this.isBlinking) {
      this.blinkDuration -= dt;
      if (this.blinkDuration <= 0) {
        this.isBlinking = false;
        this.applyFaceVisuals();
      }
    } else {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.isBlinking = true;
        this.blinkDuration = 0.13;
        this.blinkTimer = 2.6 + Math.random() * 3.4;
        this.applyFaceVisuals();
      }
    }

    // Cool down angry emotion after 20s without a rapid command
    if (this.mood === "angry") {
      if (performance.now() >= this.angryUntil) {
        this.setMood(this.pickRandomCalmMood());
        this.nextMoodSwitchIn = 5 + Math.random() * 4;
        if (this.activePath.length >= 2 && !this.isDrawingPath) {
          this.rebuildArPathVisuals(this.activePath, false);
        }
      }
      return;
    }

    // Random shifts between "normal" (- -) and "fun" (^ ^) while roaming or on calm AR path
    this.nextMoodSwitchIn -= dt;
    if (this.nextMoodSwitchIn <= 0) {
      this.nextMoodSwitchIn = 4.5 + Math.random() * 5.0;
      this.setMood(this.pickRandomCalmMood());
    }
  }

  updateNormalDrive(dt) {
    if (this.turnPause > 0) {
      this.turnPause -= dt;
      return;
    }

    // Wait until mostly aligned with the chosen orthogonal axis before advancing
    const yawErr = Math.abs(wrapAngleDiff(this.targetYaw, this.yaw));
    if (yawErr > 0.18) {
      return;
    }

    const dir = ORTHO_DIRS[this.dirIndex];
    const speed = this.mood === "fun" ? 0.185 : 0.145;
    const stepDist = speed * dt;
    const nextX = this.pos.x + dir.dx * stepDist;
    const nextZ = this.pos.z + dir.dz * stepDist;

    // Look slightly ahead to stop cleanly before obstacles or desk edges
    const probeX = nextX + dir.dx * 0.03;
    const probeZ = nextZ + dir.dz * 0.03;

    if (isPointBlocked(probeX, probeZ) || this.legRemaining <= 0) {
      this.chooseNextOrthoDirection(false);
      return;
    }

    this.pos.x = nextX;
    this.pos.z = nextZ;
    this.legRemaining -= stepDist;
  }

  updateArPathDrive(dt) {
    if (this.activePath.length < 2) {
      this.driveMode = "NORMAL";
      return;
    }

    const target = this.activePath[this.pathIndex];
    const dx = target.x - this.pos.x;
    const dz = target.y - this.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.018) {
      let nextIdx = this.pathIndex + this.pathStepDir;
      if (nextIdx >= this.activePath.length) {
        this.pathStepDir = -1;
        nextIdx = Math.max(0, this.activePath.length - 2);
      } else if (nextIdx < 0) {
        this.completeArPathAndResumeNormal();
        return;
      }
      this.pathIndex = nextIdx;
      return;
    }

    this.targetYaw = Math.atan2(dx, dz);
    const speed = this.mood === "angry" ? 0.24 : this.mood === "fun" ? 0.21 : 0.175;
    const move = Math.min(dist, speed * dt);
    this.pos.x += (dx / dist) * move;
    this.pos.z += (dz / dist) * move;
  }

  update(dt, elapsed, { paused = false } = {}) {
    this.updateEmotionTimers(dt);

    // Stand completely still when:
    // - user aims AR reticle directly at robot in FREE_LOOK (ready for command)
    // - user is in ROBOT_PATH_MODE waiting to draw or actively drawing a path
    // - a book or contact card is open in focus view
    const shouldHoldStill = paused || this.isGazed || this.isDrawingPath || this.isPathModeOpen;

    if (!shouldHoldStill) {
      if (this.driveMode === "AR_PATH") {
        this.updateArPathDrive(dt);
      } else {
        this.updateNormalDrive(dt);
      }
    }

    // Smooth yaw turn
    const yawDiff = wrapAngleDiff(this.targetYaw, this.yaw);
    const turnK = 1 - Math.exp(-10 * dt);
    this.yaw += yawDiff * turnK;

    // Smoothly track desk / desk mat elevation
    const targetY = getSurfaceY(this.pos.x, this.pos.z);
    const yK = 1 - Math.exp(-14 * dt);
    this.pos.y += (targetY - this.pos.y) * yK;

    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;

    // Subtle expressive body motion
    let bobY = 0;
    let shakeX = 0;
    let tiltZ = 0;
    if (!shouldHoldStill) {
      if (this.mood === "fun") {
        bobY = Math.abs(Math.sin(elapsed * 9.5)) * 0.0038;
        tiltZ = Math.sin(elapsed * 9.5) * 0.045;
      } else if (this.mood === "angry") {
        shakeX = Math.sin(elapsed * 42) * 0.0018;
        tiltZ = Math.sin(elapsed * 30) * 0.032;
      } else {
        bobY = Math.sin(elapsed * 4.5) * 0.0008;
      }
    } else if (this.mood === "angry") {
      shakeX = Math.sin(elapsed * 34) * 0.0011;
    }

    this.bodyGroup.position.set(shakeX, bobY, 0);
    this.bodyGroup.rotation.z = tiltZ;

    // Smooth AR hover wireframe glow
    const glowK = 1 - Math.exp(-9 * dt);
    const targetGlow = this.isHovered && !this.isPathModeOpen ? 0.55 : 0;
    this.borderGlowMat.opacity += (targetGlow - this.borderGlowMat.opacity) * glowK;

    // Subtle pulse on AR path tube when active
    if (this.pathTubeMesh && !this.isDrawingPath) {
      this.pathTubeMesh.material.opacity = 0.58 + 0.16 * Math.sin(elapsed * 3.8);
    }

    // Subtle breathing pulse on the desk AR aim marker
    if (this.aimMarkerGroup && this.aimMarkerGroup.visible) {
      const s = 1 + 0.08 * Math.sin(elapsed * 6);
      this.aimMarkerGroup.scale.set(s, 1, s);
    }
  }

  dispose() {
    this.clearArPathVisuals();
    if (this.aimMarkerGroup) {
      this.scene.remove(this.aimMarkerGroup);
      this.aimMarkerGroup.traverse((obj) => {
        obj.geometry?.dispose();
        obj.material?.dispose();
      });
      this.aimMarkerGroup = null;
    }
    Object.values(this.faceTextures).forEach((t) => t?.dispose());
  }
}
