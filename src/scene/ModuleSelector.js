/**
 * Floating 3D AR hologram module configurator (MODULE_SELECT_MODE).
 * Suspends transparent, interactive 3D option cards on the right side of the AR view
 * so the left CAD viewport on the AI Wall Screen stays visible and updates live.
 */

import * as THREE from "three";
import { createModuleCardTexture, createModuleGroupHeaderTexture } from "./textures";

const CARD_W = 0.245;
const CARD_H = 0.064;
const COL_GAP = 0.024;
const ROW_STEP = 0.132;

function createRectOutline(w, h, mat) {
  const hw = w / 2;
  const hh = h / 2;
  const positions = new Float32Array([
    -hw, -hh, 0,  hw, -hh, 0,
     hw, -hh, 0,  hw,  hh, 0,
     hw,  hh, 0, -hw,  hh, 0,
    -hw,  hh, 0, -hw, -hh, 0,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new THREE.LineSegments(geo, mat);
}

export function getVisibleModuleGroups(blueprint, modules) {
  if (!blueprint?.moduleGroups) return [];
  return blueprint.moduleGroups.filter((g) => {
    if (!g.when) return true;
    return modules?.[g.when.key] === g.when.value;
  });
}

export class ModuleSelector {
  constructor(
    scene,
    blueprints = [],
    { activeBlueprintId = "tank", modulesByBlueprint = {}, maxAnisotropy = 8 } = {}
  ) {
    this.root = new THREE.Group();
    this.root.visible = false;
    // Positioned to the right-forward arc before the back wall screen so the left CAD stays visible
    this.panelGroup = new THREE.Group();
    this.panelGroup.position.set(0.45, 0.87, 0.08);
    this.panelGroup.rotation.y = -0.2;
    this.root.add(this.panelGroup);

    this.blueprints = blueprints;
    this.activeBlueprintId = activeBlueprintId;
    this.modulesByBlueprint = modulesByBlueprint;
    this.maxAnisotropy = maxAnisotropy;

    this.isOpen = false;
    this.openProgress = 0;
    this.hoveredActionId = null;

    this.cards = [];
    this.headerMaterials = [];
    this.interactables = [];

    this.rebuildCards();
    scene.add(this.root);
  }

  getActiveBlueprint() {
    return (
      this.blueprints.find((bp) => bp.id === this.activeBlueprintId) || this.blueprints[0]
    );
  }

  clearCards() {
    while (this.panelGroup.children.length > 0) {
      const child = this.panelGroup.children[0];
      this.panelGroup.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
    }
    this.cards = [];
    this.headerMaterials = [];
    this.interactables = [];
  }

  rebuildCards() {
    this.clearCards();

    const bp = this.getActiveBlueprint();
    if (!bp) return;
    const activeMods = this.modulesByBlueprint[bp.id] || bp.defaultModules || {};
    const visibleGroups = getVisibleModuleGroups(bp, activeMods);

    const totalRows = visibleGroups.length;
    const topY = ((totalRows - 1) * ROW_STEP) / 2 + 0.065;

    visibleGroups.forEach((group, rowIdx) => {
      const rowY = topY - rowIdx * ROW_STEP;

      // Group header label plane
      const headerMat = new THREE.MeshBasicMaterial({
        map: createModuleGroupHeaderTexture(group.label, this.maxAnisotropy),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const headerMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.044), headerMat);
      headerMesh.position.set(0, rowY + 0.052, 0);
      this.panelGroup.add(headerMesh);
      this.headerMaterials.push(headerMat);

      // Two option cards side-by-side
      const opts = group.options || [];
      opts.forEach((opt, colIdx) => {
        const xOffset =
          opts.length === 2
            ? (colIdx === 0 ? -1 : 1) * (CARD_W / 2 + COL_GAP / 2)
            : 0;
        const selected = activeMods[group.key] === opt.value;
        const actionId = `mod-${bp.id}-${group.key}-${String(opt.value)}`;
        const isHovered = this.hoveredActionId === actionId;

        const cardGroup = new THREE.Group();
        cardGroup.position.set(xOffset, rowY, 0);

        const faceMat = new THREE.MeshBasicMaterial({
          map: createModuleCardTexture(opt.label, {
            selected,
            hovered: isHovered,
            isDone: false,
            anisotropy: this.maxAnisotropy,
          }),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), faceMat);
        cardGroup.add(faceMesh);

        const borderMat = new THREE.LineBasicMaterial({
          color: isHovered ? "#a8fcff" : selected ? "#3ef0b4" : "#4ef2ff",
          transparent: true,
          opacity: 0,
        });
        const borderLines = createRectOutline(CARD_W + 0.008, CARD_H + 0.008, borderMat);
        borderLines.position.z = 0.002;
        cardGroup.add(borderLines);

        const actionMeta = {
          id: actionId,
          type: "set-module",
          groupKey: group.key,
          value: opt.value,
          groupLabel: group.label,
          optionLabel: opt.label,
          selected,
        };

        const hitbox = new THREE.Mesh(
          new THREE.BoxGeometry(CARD_W + 0.02, CARD_H + 0.024, 0.05),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitbox.userData.moduleAction = actionMeta;
        cardGroup.add(hitbox);
        this.interactables.push(hitbox);

        this.panelGroup.add(cardGroup);
        this.cards.push({
          actionMeta,
          cardGroup,
          basePos: new THREE.Vector3(xOffset, rowY, 0),
          faceMat,
          borderMat,
          hoverScale: 1,
          hoverZ: 0,
          isDone: false,
        });
      });
    });

    // Bottom DONE // RETURN hologram button
    const doneY = topY - totalRows * ROW_STEP + 0.01;
    const doneId = "mod-done";
    const doneHovered = this.hoveredActionId === doneId;
    const doneGroup = new THREE.Group();
    doneGroup.position.set(0, doneY, 0);

    const doneW = 0.28;
    const doneH = 0.058;
    const doneFaceMat = new THREE.MeshBasicMaterial({
      map: createModuleCardTexture("DONE // RETURN", {
        selected: false,
        hovered: doneHovered,
        isDone: true,
        anisotropy: this.maxAnisotropy,
      }),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const doneFace = new THREE.Mesh(new THREE.PlaneGeometry(doneW, doneH), doneFaceMat);
    doneGroup.add(doneFace);

    const doneBorderMat = new THREE.LineBasicMaterial({
      color: doneHovered ? "#ffffff" : "#3ef0b4",
      transparent: true,
      opacity: 0,
    });
    const doneBorder = createRectOutline(doneW + 0.008, doneH + 0.008, doneBorderMat);
    doneBorder.position.z = 0.002;
    doneGroup.add(doneBorder);

    const doneMeta = {
      id: doneId,
      type: "done",
      groupLabel: "MODULE CONFIG",
      optionLabel: "Done & Return",
      selected: false,
    };

    const doneHit = new THREE.Mesh(
      new THREE.BoxGeometry(doneW + 0.024, doneH + 0.024, 0.05),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    doneHit.userData.moduleAction = doneMeta;
    doneGroup.add(doneHit);
    this.interactables.push(doneHit);

    this.panelGroup.add(doneGroup);
    this.cards.push({
      actionMeta: doneMeta,
      cardGroup: doneGroup,
      basePos: new THREE.Vector3(0, doneY, 0),
      faceMat: doneFaceMat,
      borderMat: doneBorderMat,
      hoverScale: 1,
      hoverZ: 0,
      isDone: true,
    });
  }

  refreshCardTexture(card) {
    const isHovered = card.actionMeta.id === this.hoveredActionId;
    const label = card.isDone ? "DONE // RETURN" : card.actionMeta.optionLabel;
    const nextTex = createModuleCardTexture(label, {
      selected: Boolean(card.actionMeta.selected),
      hovered: isHovered,
      isDone: card.isDone,
      anisotropy: this.maxAnisotropy,
    });
    card.faceMat.map?.dispose();
    card.faceMat.map = nextTex;
    card.faceMat.needsUpdate = true;
  }

  refreshTextures() {
    this.rebuildCards();
  }

  setOpen(open) {
    this.isOpen = Boolean(open);
    if (this.isOpen) {
      this.root.visible = true;
    }
  }

  setContext(blueprintId, modulesByBlueprint) {
    this.activeBlueprintId = blueprintId;
    if (modulesByBlueprint) {
      this.modulesByBlueprint = modulesByBlueprint;
    }
    this.rebuildCards();
  }

  setHoveredActionId(actionId) {
    if (this.hoveredActionId === actionId) return;
    const prevId = this.hoveredActionId;
    this.hoveredActionId = actionId;
    this.cards.forEach((card) => {
      if (card.actionMeta.id === prevId || card.actionMeta.id === actionId) {
        this.refreshCardTexture(card);
      }
    });
  }

  update(dt, elapsed) {
    const targetOpen = this.isOpen ? 1 : 0;
    const openK = 1 - Math.exp(-9 * dt);
    this.openProgress += (targetOpen - this.openProgress) * openK;

    if (this.openProgress < 0.01 && !this.isOpen) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;

    const panelScale = Math.max(0.01, this.openProgress);
    this.panelGroup.scale.setScalar(panelScale);
    this.panelGroup.position.y = 0.87 + Math.sin(elapsed * 1.9) * 0.006;

    this.headerMaterials.forEach((m) => {
      m.opacity = this.openProgress * 0.92;
    });

    const hoverK = 1 - Math.exp(-12 * dt);
    this.cards.forEach((card) => {
      const isHovered = card.actionMeta.id === this.hoveredActionId;
      const isSelected = Boolean(card.actionMeta.selected);

      const targetScale = isHovered ? 1.09 : 1.0;
      const targetZ = isHovered ? 0.024 : 0;
      card.hoverScale += (targetScale - card.hoverScale) * hoverK;
      card.hoverZ += (targetZ - card.hoverZ) * hoverK;

      card.cardGroup.scale.setScalar(card.hoverScale);
      card.cardGroup.position.set(card.basePos.x, card.basePos.y, card.hoverZ);

      card.faceMat.opacity = this.openProgress * (isHovered ? 1.0 : 0.94);
      card.borderMat.color.set(
        isHovered ? "#ffffff" : isSelected || card.isDone ? "#3ef0b4" : "#4ef2ff"
      );
      card.borderMat.opacity = this.openProgress * (isHovered ? 1.0 : isSelected ? 0.9 : 0.55);
    });
  }

  dispose() {
    this.clearCards();
  }
}
