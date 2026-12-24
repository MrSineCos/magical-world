/**
 * Floating 3D line-art hologram blueprint selector for the AI Assistant Wall Screen.
 * Renders 3 interactive CAD wireframe models suspended in an arc in front of the viewer
 * during BLUEPRINT_SELECT_MODE, synchronized live with each project's selected modules:
 *  - Ares: Main Battle Tank (tank)
 *  - Atlas: Autonomous Rover (rover)
 *  - Zephyr: Solar Fixed-Wing UAV (solar-uav)
 */

import * as THREE from "three";
import { createBlueprintLabelTexture } from "./textures";

const SLOT_LAYOUT = [
  { pos: new THREE.Vector3(-0.34, 0.87, 0.04), baseRotY: 0.28 },
  { pos: new THREE.Vector3(0.12, 0.87, -0.02), baseRotY: 0.0 },
  { pos: new THREE.Vector3(0.58, 0.87, 0.04), baseRotY: -0.28 },
];

function addEdges(parent, geometry, mat, pos = [0, 0, 0], rot = [0, 0, 0], threshold = 18) {
  const edges = new THREE.EdgesGeometry(geometry, threshold);
  geometry.dispose();
  const lines = new THREE.LineSegments(edges, mat);
  lines.position.set(pos[0], pos[1], pos[2]);
  lines.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(lines);
  return lines;
}

function addSegments(parent, pairs, mat) {
  const positions = new Float32Array(pairs.length * 3);
  for (let i = 0; i < pairs.length; i++) {
    positions[i * 3] = pairs[i][0];
    positions[i * 3 + 1] = pairs[i][1];
    positions[i * 3 + 2] = pairs[i][2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const lines = new THREE.LineSegments(geo, mat);
  parent.add(lines);
  return lines;
}

function buildRingLoop(radius, segments, mat, y = 0) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  return new THREE.LineLoop(geo, mat);
}

function buildTankWireframe(primaryMat, accentMat, mods = {}) {
  const g = new THREE.Group();
  g.rotation.x = 0.22;

  const turretType = mods.turretType || "gun";
  const gunWeapon = mods.gunWeapon || "heavy-cannon";
  const missileWeapon = mods.missileWeapon || "guided-missile";
  const mobility = mods.mobility || "tracked";

  // Lower hull + sloped upper glacis
  addEdges(g, new THREE.BoxGeometry(0.24, 0.036, 0.115), primaryMat, [0, -0.015, 0]);
  addEdges(g, new THREE.BoxGeometry(0.2, 0.022, 0.1), primaryMat, [-0.01, 0.012, 0]);

  addSegments(
    g,
    [
      [0.09, 0.023, -0.05], [0.125, -0.002, -0.056],
      [0.09, 0.023, 0.05], [0.125, -0.002, 0.056],
      [0.125, -0.002, -0.056], [0.125, -0.002, 0.056],
      [-0.1, 0.023, -0.03], [-0.065, 0.023, -0.03],
      [-0.1, 0.023, 0], [-0.065, 0.023, 0],
      [-0.1, 0.023, 0.03], [-0.065, 0.023, 0.03],
    ],
    accentMat
  );

  // Mobility: Wheeled 8x8 vs Tracked
  [-0.068, 0.068].forEach((zSide) => {
    if (mobility === "wheeled") {
      [-0.095, -0.032, 0.032, 0.095].forEach((wx) => {
        addEdges(
          g,
          new THREE.CylinderGeometry(0.024, 0.024, 0.022, 10),
          primaryMat,
          [wx, -0.04, zSide],
          [Math.PI / 2, 0, 0],
          20
        );
      });
    } else {
      addEdges(g, new THREE.BoxGeometry(0.255, 0.038, 0.024), primaryMat, [0, -0.038, zSide]);
      addEdges(
        g,
        new THREE.CylinderGeometry(0.017, 0.017, 0.022, 10),
        accentMat,
        [-0.118, -0.032, zSide],
        [Math.PI / 2, 0, 0],
        22
      );
      addEdges(
        g,
        new THREE.CylinderGeometry(0.017, 0.017, 0.022, 10),
        accentMat,
        [0.118, -0.032, zSide],
        [Math.PI / 2, 0, 0],
        22
      );
      for (let i = 0; i < 6; i++) {
        const wx = -0.084 + i * 0.0335;
        addEdges(
          g,
          new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8),
          accentMat,
          [wx, -0.046, zSide],
          [Math.PI / 2, 0, 0],
          25
        );
      }
    }
  });

  // Turret & Armament
  if (turretType === "missile") {
    // Pedestal base
    addEdges(g, new THREE.BoxGeometry(0.095, 0.026, 0.082), primaryMat, [-0.008, 0.036, 0]);
    if (missileWeapon === "rocket") {
      // Angled MLRS Rocket Pod
      addEdges(
        g,
        new THREE.BoxGeometry(0.115, 0.046, 0.072),
        accentMat,
        [-0.006, 0.074, 0],
        [0, 0, 0.42]
      );
    } else {
      // Twin Guided Missile Tubes + top tracking radar dome
      addEdges(
        g,
        new THREE.CylinderGeometry(0.012, 0.012, 0.135, 8),
        accentMat,
        [0.012, 0.074, -0.022],
        [0, 0, Math.PI / 2 - 0.24],
        20
      );
      addEdges(
        g,
        new THREE.CylinderGeometry(0.012, 0.012, 0.135, 8),
        accentMat,
        [0.012, 0.074, 0.022],
        [0, 0, Math.PI / 2 - 0.24],
        20
      );
      addEdges(
        g,
        new THREE.SphereGeometry(0.018, 10, 6),
        primaryMat,
        [-0.036, 0.068, 0],
        [0, 0, 0],
        22
      );
    }
  } else {
    // Gun Turret
    addEdges(
      g,
      new THREE.CylinderGeometry(0.048, 0.068, 0.034, 6),
      primaryMat,
      [-0.008, 0.04, 0],
      [0, Math.PI / 6, 0],
      18
    );
    addEdges(
      g,
      new THREE.CylinderGeometry(0.014, 0.016, 0.014, 8),
      accentMat,
      [-0.02, 0.063, 0.022],
      [0, 0, 0],
      22
    );

    if (gunWeapon === "machine-gun") {
      // Dual heavy machine gun barrels + ammo feed box
      addEdges(g, new THREE.BoxGeometry(0.034, 0.024, 0.034), accentMat, [0.056, 0.042, 0]);
      addEdges(
        g,
        new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6),
        accentMat,
        [0.106, 0.046, -0.009],
        [0, 0, Math.PI / 2],
        22
      );
      addEdges(
        g,
        new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6),
        accentMat,
        [0.106, 0.046, 0.009],
        [0, 0, Math.PI / 2],
        22
      );
    } else {
      // Heavy Large-Bore Main Cannon
      addEdges(
        g,
        new THREE.CylinderGeometry(0.0065, 0.008, 0.145, 8),
        accentMat,
        [0.115, 0.042, 0],
        [0, 0, Math.PI / 2],
        22
      );
      addEdges(
        g,
        new THREE.CylinderGeometry(0.011, 0.011, 0.026, 8),
        accentMat,
        [0.118, 0.042, 0],
        [0, 0, Math.PI / 2],
        22
      );
    }
    addSegments(g, [[-0.048, 0.056, -0.026], [-0.056, 0.105, -0.026]], accentMat);
  }

  g.position.y = 0.01;
  return g;
}

function buildRoverWireframe(primaryMat, accentMat, mods = {}) {
  const g = new THREE.Group();
  g.rotation.x = 0.2;

  const vision = mods.vision || "camera";
  const roboticArm = mods.roboticArm !== false;
  const solarPanel = mods.solarPanel !== false;

  // Main electronics chassis
  addEdges(g, new THREE.BoxGeometry(0.165, 0.048, 0.115), primaryMat, [0, 0.008, 0]);

  // Optional Upper Solar Panel deck with cell grid lines
  if (solarPanel) {
    addEdges(g, new THREE.BoxGeometry(0.175, 0.008, 0.142), accentMat, [-0.004, 0.042, 0]);
    const yTop = 0.047;
    const grid = [];
    for (let c = -2; c <= 2; c++) {
      const gx = -0.004 + c * 0.032;
      grid.push([gx, yTop, -0.068], [gx, yTop, 0.068]);
    }
    grid.push([-0.088, yTop, 0], [0.08, yTop, 0]);
    addSegments(g, grid, accentMat);
  } else {
    addEdges(g, new THREE.BoxGeometry(0.135, 0.01, 0.095), accentMat, [-0.005, 0.036, 0]);
  }

  // 6 wheels + rocker-bogie linkage struts
  const wheelXs = [-0.088, 0.0, 0.088];
  [-0.082, 0.082].forEach((zSide) => {
    const zChassis = zSide > 0 ? 0.058 : -0.058;
    const zArm = zSide > 0 ? 0.072 : -0.072;

    wheelXs.forEach((wx) => {
      addEdges(
        g,
        new THREE.CylinderGeometry(0.024, 0.024, 0.022, 10),
        primaryMat,
        [wx, -0.042, zSide],
        [Math.PI / 2, 0, 0],
        20
      );
    });

    addSegments(
      g,
      [
        [-0.088, -0.042, zArm], [-0.042, -0.004, zArm],
        [0.0, -0.042, zArm], [-0.042, -0.004, zArm],
        [-0.042, -0.004, zArm], [0.02, 0.006, zArm],
        [0.02, 0.006, zArm], [0.088, -0.042, zArm],
        [0.02, 0.006, zArm], [0.02, 0.006, zChassis],
        [-0.042, -0.004, zArm], [-0.042, -0.004, zChassis],
      ],
      accentMat
    );
  });

  // Mast + Vision Sensor (Optical Camera vs Infrared Dome)
  const mastY = solarPanel ? 0.07 : 0.064;
  addEdges(g, new THREE.CylinderGeometry(0.007, 0.009, 0.048, 6), primaryMat, [0.028, mastY, 0]);
  if (vision === "infrared") {
    addEdges(
      g,
      new THREE.SphereGeometry(0.024, 10, 8),
      accentMat,
      [0.028, mastY + 0.034, 0],
      [0, 0, 0],
      20
    );
  } else {
    addEdges(g, new THREE.BoxGeometry(0.026, 0.022, 0.058), accentMat, [0.032, mastY + 0.032, 0]);
  }

  // Optional 3-segment Robotic Arm + Gripper at front
  if (roboticArm) {
    addSegments(
      g,
      [
        [0.084, 0.016, 0], [0.125, 0.056, 0],
        [0.125, 0.056, 0], [0.165, 0.028, 0],
        [0.165, 0.028, 0], [0.184, 0.014, 0.012],
        [0.165, 0.028, 0], [0.184, 0.014, -0.012],
      ],
      accentMat
    );
    addEdges(g, new THREE.BoxGeometry(0.016, 0.016, 0.02), primaryMat, [0.086, 0.016, 0]);
  }

  // Rear telemetry antenna
  addSegments(g, [[-0.066, 0.042, -0.032], [-0.074, 0.114, -0.032]], accentMat);

  g.position.y = 0.004;
  return g;
}

function buildSolarUavWireframe(primaryMat, accentMat, mods = {}) {
  const g = new THREE.Group();
  g.rotation.x = 0.42;

  const reconCamera = mods.reconCamera !== false;
  const propulsion = mods.propulsion || "nose";

  // Slender fuselage along Z (nose at +Z, tail at -Z)
  addEdges(
    g,
    new THREE.CylinderGeometry(0.012, 0.02, 0.13, 8),
    primaryMat,
    [0, 0, 0.045],
    [Math.PI / 2, 0, 0],
    18
  );
  addEdges(
    g,
    new THREE.CylinderGeometry(0.008, 0.012, 0.125, 8),
    primaryMat,
    [0, 0.002, -0.078],
    [Math.PI / 2, 0, 0],
    18
  );

  // Tapered nose cone
  addEdges(
    g,
    new THREE.ConeGeometry(0.012, 0.03, 8),
    primaryMat,
    [0, 0, 0.122],
    [Math.PI / 2, 0, 0],
    18
  );

  // High-aspect fixed main wing (span 0.36m, chord 0.072m)
  const wingSpan = 0.36;
  const wingChord = 0.072;
  const wingY = 0.012;
  const wingZ = 0.018;
  addEdges(g, new THREE.BoxGeometry(wingSpan, 0.008, wingChord), primaryMat, [0, wingY, wingZ]);

  // Upper-surface solar cell array grid lines across both wings
  const panelTopY = wingY + 0.0055;
  const zFront = wingZ + wingChord * 0.38;
  const zBack = wingZ - wingChord * 0.38;
  const solarPairs = [];

  [-1, 1].forEach((side) => {
    const innerX = side * 0.024;
    const outerX = side * 0.168;
    const xMin = Math.min(innerX, outerX);
    const xMax = Math.max(innerX, outerX);

    solarPairs.push(
      [xMin, panelTopY, zFront], [xMax, panelTopY, zFront],
      [xMin, panelTopY, zBack], [xMax, panelTopY, zBack],
      [xMin, panelTopY, zFront], [xMin, panelTopY, zBack],
      [xMax, panelTopY, zFront], [xMax, panelTopY, zBack]
    );
    for (let r = 1; r <= 2; r++) {
      const zr = zBack + ((zFront - zBack) * r) / 3;
      solarPairs.push([xMin, panelTopY, zr], [xMax, panelTopY, zr]);
    }
    for (let c = 1; c < 6; c++) {
      const xc = xMin + ((xMax - xMin) * c) / 6;
      solarPairs.push([xc, panelTopY, zFront], [xc, panelTopY, zBack]);
    }
  });
  addSegments(g, solarPairs, accentMat);

  // Propulsion: Nose Prop vs Twin Wing Props
  if (propulsion === "twin-wing") {
    [-0.088, 0.088].forEach((px) => {
      addEdges(
        g,
        new THREE.CylinderGeometry(0.007, 0.009, 0.032, 6),
        primaryMat,
        [px, wingY, wingZ + wingChord / 2 + 0.014],
        [Math.PI / 2, 0, 0],
        18
      );
      addSegments(
        g,
        [
          [px - 0.026, wingY, wingZ + wingChord / 2 + 0.032],
          [px + 0.026, wingY, wingZ + wingChord / 2 + 0.032],
          [px, wingY - 0.016, wingZ + wingChord / 2 + 0.032],
          [px, wingY + 0.016, wingZ + wingChord / 2 + 0.032],
        ],
        accentMat
      );
    });
  } else {
    addSegments(
      g,
      [
        [-0.036, 0, 0.138], [0.036, 0, 0.138],
        [0, -0.018, 0.138], [0, 0.018, 0.138],
      ],
      accentMat
    );
  }

  // Optional Under-Fuselage Recon Camera Gimbal
  if (reconCamera) {
    addEdges(
      g,
      new THREE.SphereGeometry(0.016, 8, 6),
      accentMat,
      [0, -0.022, 0.055],
      [0, 0, 0],
      20
    );
  }

  // Horizontal tailplane + vertical fin
  addEdges(g, new THREE.BoxGeometry(0.118, 0.005, 0.032), primaryMat, [0, 0.012, -0.125]);
  addEdges(g, new THREE.BoxGeometry(0.005, 0.044, 0.034), primaryMat, [0, 0.028, -0.124]);

  g.position.y = 0.008;
  return g;
}

export class BlueprintSelector {
  constructor(
    scene,
    blueprints = [],
    { activeId = "tank", modulesByBlueprint = {}, maxAnisotropy = 8 } = {}
  ) {
    this.root = new THREE.Group();
    this.root.visible = false;
    this.blueprints = blueprints;
    this.activeId = activeId;
    this.modulesByBlueprint = modulesByBlueprint;
    this.hoveredId = null;
    this.maxAnisotropy = maxAnisotropy;

    this.isOpen = false;
    this.openProgress = 0;
    this.slots = [];
    this.interactables = [];

    this.buildSlots();
    scene.add(this.root);
  }

  buildModelForSlot(bp, primaryMat, accentMat) {
    const mods = this.modulesByBlueprint[bp.id] || bp.defaultModules || {};
    if (bp.id === "tank") {
      return buildTankWireframe(primaryMat, accentMat, mods);
    }
    if (bp.id === "rover") {
      return buildRoverWireframe(primaryMat, accentMat, mods);
    }
    return buildSolarUavWireframe(primaryMat, accentMat, mods);
  }

  buildSlots() {
    this.blueprints.forEach((bp, idx) => {
      const layout = SLOT_LAYOUT[idx] || {
        pos: new THREE.Vector3((idx - 1) * 0.44, 0.87, 0.02),
        baseRotY: 0,
      };

      const slotGroup = new THREE.Group();
      slotGroup.position.copy(layout.pos);
      slotGroup.rotation.y = layout.baseRotY;

      const primaryMat = new THREE.LineBasicMaterial({
        color: "#4ef2ff",
        transparent: true,
        opacity: 0,
      });
      const accentMat = new THREE.LineBasicMaterial({
        color: "#3ef0b4",
        transparent: true,
        opacity: 0,
      });
      const ringMat = new THREE.LineBasicMaterial({
        color: "#4ef2ff",
        transparent: true,
        opacity: 0,
      });

      const modelGroup = new THREE.Group();
      modelGroup.add(this.buildModelForSlot(bp, primaryMat, accentMat));
      slotGroup.add(modelGroup);

      const outerRing = buildRingLoop(0.145, 40, ringMat, -0.105);
      const innerRing = buildRingLoop(0.112, 32, accentMat, -0.105);
      slotGroup.add(outerRing);
      slotGroup.add(innerRing);

      const labelMat = new THREE.MeshBasicMaterial({
        map: createBlueprintLabelTexture(bp, {
          active: bp.id === this.activeId,
          hovered: false,
          anisotropy: this.maxAnisotropy,
        }),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const labelMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.07), labelMat);
      labelMesh.position.set(0, -0.165, 0.02);
      slotGroup.add(labelMesh);

      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.34, 0.32),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(0, -0.02, 0);
      hitbox.userData.blueprintId = bp.id;
      hitbox.userData.blueprint = bp;
      slotGroup.add(hitbox);
      this.interactables.push(hitbox);

      this.root.add(slotGroup);
      this.slots.push({
        blueprint: bp,
        layout,
        slotGroup,
        modelGroup,
        primaryMat,
        accentMat,
        ringMat,
        labelMat,
        hoverScale: 1,
        spinAngle: 0,
      });
    });
  }

  updateBlueprintModules(blueprintId, modules) {
    this.modulesByBlueprint[blueprintId] = { ...(modules || {}) };
    const slot = this.slots.find((s) => s.blueprint.id === blueprintId);
    if (!slot) return;

    while (slot.modelGroup.children.length > 0) {
      const child = slot.modelGroup.children[0];
      slot.modelGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    slot.modelGroup.add(this.buildModelForSlot(slot.blueprint, slot.primaryMat, slot.accentMat));
  }

  refreshSlotLabel(slot) {
    const nextTex = createBlueprintLabelTexture(slot.blueprint, {
      active: slot.blueprint.id === this.activeId,
      hovered: slot.blueprint.id === this.hoveredId,
      anisotropy: this.maxAnisotropy,
    });
    slot.labelMat.map?.dispose();
    slot.labelMat.map = nextTex;
    slot.labelMat.needsUpdate = true;
  }

  refreshTextures() {
    this.slots.forEach((slot) => this.refreshSlotLabel(slot));
  }

  setOpen(open) {
    this.isOpen = Boolean(open);
    if (this.isOpen) {
      this.root.visible = true;
    }
  }

  setActiveBlueprint(id) {
    if (this.activeId === id) return;
    this.activeId = id;
    this.slots.forEach((slot) => this.refreshSlotLabel(slot));
  }

  setHoveredBlueprint(id) {
    if (this.hoveredId === id) return;
    this.hoveredId = id;
    this.slots.forEach((slot) => this.refreshSlotLabel(slot));
  }

  update(dt, elapsed) {
    const targetOpen = this.isOpen ? 1 : 0;
    const openK = 1 - Math.exp(-8.5 * dt);
    this.openProgress += (targetOpen - this.openProgress) * openK;

    if (this.openProgress < 0.01 && !this.isOpen) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;

    const hoverK = 1 - Math.exp(-10 * dt);

    this.slots.forEach((slot, idx) => {
      const isHovered = slot.blueprint.id === this.hoveredId;
      const isActive = slot.blueprint.id === this.activeId;

      const targetScale = (isHovered ? 1.15 : 1.0) * Math.max(0.01, this.openProgress);
      slot.hoverScale += (targetScale - slot.hoverScale) * hoverK;
      slot.slotGroup.scale.setScalar(slot.hoverScale);

      slot.slotGroup.position.y =
        slot.layout.pos.y + Math.sin(elapsed * 2.1 + idx * 1.4) * 0.012;

      const spinSpeed = isHovered ? 0.65 : 0.3;
      slot.spinAngle += dt * spinSpeed;
      slot.modelGroup.rotation.y = slot.spinAngle;

      const primaryColor = isHovered ? "#8efaff" : isActive ? "#4ff7cb" : "#4ef2ff";
      const accentColor = isHovered ? "#ffffff" : isActive ? "#3ef0b4" : "#3ef0b4";
      slot.primaryMat.color.set(primaryColor);
      slot.accentMat.color.set(accentColor);
      slot.ringMat.color.set(isHovered ? "#8efaff" : isActive ? "#3ef0b4" : "#4ef2ff");

      slot.primaryMat.opacity = this.openProgress * (isHovered ? 0.98 : isActive ? 0.86 : 0.72);
      slot.accentMat.opacity = this.openProgress * (isHovered ? 1.0 : isActive ? 0.92 : 0.78);
      slot.ringMat.opacity = this.openProgress * (isHovered ? 0.85 : isActive ? 0.65 : 0.36);
      slot.labelMat.opacity = this.openProgress * (isHovered ? 1.0 : 0.88);
    });
  }

  dispose() {
    this.slots.forEach((slot) => {
      slot.labelMat.map?.dispose();
    });
  }
}
