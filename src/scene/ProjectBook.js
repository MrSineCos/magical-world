/**
 * Interactive 3D Project Book resting on a compact slanted wooden stand.
 * - Combines all projects into a single hardcover portfolio book (2 pages per project).
 * - Keeps the slanted wooden desk stand so additional books can be added later.
 * - Clicking opens the book smoothly onto the center desk mat.
 * - While open, click-and-drag horizontally bends and flips a realistic double-sided
 *   3D page mesh to turn between projects.
 */

import * as THREE from "three";
import {
  createWoodTexture,
  createProjectBookCoverTexture,
  createFolderTabTexture,
  createFolderInsideLeftTexture,
  createFolderInsideRightTexture,
  FOLDER_BTN_REGIONS,
} from "./textures";

const BOOK_W = 0.31;
const BOOK_H = 0.39;
const BOOK_T = 0.028;

const PAGE_W = BOOK_W - 0.018;
const PAGE_H = BOOK_H - 0.018;
const SPINE_INSET = 0.009;

const TAB_W = 0.026;
const TAB_H = 0.066;
const TAB_D = 0.0024;
const TAB_SEG_X = 4;
const TAB_SEG_Y = 4;

const SHEET_SEG_X = 28;
const SHEET_SEG_Y = 8;

const BOOK_META = {
  type: "project-book",
  id: "project-book",
  title: "Project Dossier",
  subtitle: "Click to open • Drag to flip",
};

/**
 * Builds a subdivided PlaneGeometry with left edge anchored at x = 0 (the spine)
 * and right edge at x = width, optionally mirroring U horizontally for back-face UVs.
 */
function createTurnSheetGeometry(width, height, segX, segY, flipU = false) {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    // Shift x from [-width/2, +width/2] to [0, width] so spine sits at x = 0
    pos.setX(i, pos.getX(i) + width / 2);
    if (flipU) {
      uv.setX(i, 1 - uv.getX(i));
    }
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export class ProjectBook {
  constructor(scene, projects, { maxAnisotropy = 8, onPageChange } = {}) {
    this.projects = projects;
    this.maxAnisotropy = maxAnisotropy;
    this.onPageChange = onPageChange;

    this.currentIndex = 0;
    this.isHovered = false;
    this.isOpen = false;
    this.hoveredActionId = null;

    this.openAngle = 0;
    this.liftAmount = 0;
    this.pullAmount = 0;
    this.flip = null;

    this.interactables = [];
    this.surfaceMeshes = [];
    this.actionMeshes = [];

    this.leftTextures = [];
    this.rightTextures = [];
    this.tabFrontTextures = [];
    this.tabBackTextures = [];
    this.rightTabs = [];
    this.leftTabs = [];
    this.rightTabFrontMats = [];
    this.rightTabBackMats = [];
    this.leftTabFrontMats = [];
    this.leftTabBackMats = [];
    this.bannerImages = new Array(projects.length).fill(null);

    // Compact slanted wooden stand at the left desk corner (ready for future books)
    this.standGroup = new THREE.Group();
    this.standGroup.position.set(-0.62, 0, -0.34);
    this.standGroup.rotation.y = 0.42;
    scene.add(this.standGroup);

    this.worldRoot = new THREE.Group();
    scene.add(this.worldRoot);

    this.buildStand();
    this.initPageTextures();
    this.buildBook();
    this.buildTurningSheet();
    this.applySpreadTextures(this.currentIndex);
  }

  buildStand() {
    const woodMat = new THREE.MeshStandardMaterial({
      map: createWoodTexture({
        base: "#5b3b24",
        dark: "#3b2515",
        light: "#785135",
        repeatX: 1,
        repeatY: 1,
      }),
      roughness: 0.62,
      metalness: 0.06,
    });

    const width = 0.44;
    const depth = 0.28;
    const baseH = 0.022;
    const sideH = 0.22;

    const base = new THREE.Mesh(new THREE.BoxGeometry(width, baseH, depth), woodMat);
    base.position.y = baseH / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    this.standGroup.add(base);

    const sideGeo = new THREE.BoxGeometry(0.02, sideH, depth);
    [-width / 2 + 0.01, width / 2 - 0.01].forEach((x) => {
      const side = new THREE.Mesh(sideGeo, woodMat);
      side.position.set(x, baseH + sideH / 2, 0);
      side.castShadow = true;
      side.receiveShadow = true;
      this.standGroup.add(side);
    });

    // Slanted backrest support so the book leans naturally
    const back = new THREE.Mesh(new THREE.BoxGeometry(width, sideH * 0.9, 0.018), woodMat);
    back.position.set(0, baseH + (sideH * 0.9) / 2, -depth / 2 + 0.024);
    back.rotation.x = -0.18;
    back.castShadow = true;
    this.standGroup.add(back);

    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(width, 0.068, 0.018), woodMat);
    frontLip.position.set(0, baseH + 0.034, depth / 2 - 0.009);
    frontLip.castShadow = true;
    this.standGroup.add(frontLip);

    this.standGlowMat = new THREE.MeshBasicMaterial({
      color: "#4ef2ff",
      transparent: true,
      opacity: 0.22,
    });
    const glowBar = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.04, 0.007, 0.008),
      this.standGlowMat
    );
    glowBar.position.set(0, baseH + 0.069, depth / 2 - 0.004);
    this.standGroup.add(glowBar);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.12, 0.52, depth + 0.14),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.26, 0);
    hitBox.userData.interactable = BOOK_META;
    this.standGroup.add(hitBox);
    this.interactables.push(hitBox);
  }

  getTabY(idx) {
    const count = Math.max(this.projects.length, 1);
    if (count === 1) return 0;
    const usableSpan = PAGE_H - TAB_H - 0.022;
    const step = Math.min(0.078, usableSpan / (count - 1));
    const topY = ((count - 1) * step) / 2;
    return topY - idx * step;
  }

  initPageTextures() {
    const total = this.projects.length;
    this.projects.forEach((project, idx) => {
      this.leftTextures[idx] = createFolderInsideLeftTexture(
        project,
        null,
        idx,
        total,
        this.maxAnisotropy
      );
      this.rightTextures[idx] = createFolderInsideRightTexture(
        project,
        idx,
        total,
        this.maxAnisotropy
      );
      this.tabFrontTextures[idx] = createFolderTabTexture(
        project.code,
        project.tab,
        project.accentColor,
        { side: "front", anisotropy: this.maxAnisotropy }
      );
      this.tabBackTextures[idx] = createFolderTabTexture(
        project.code,
        project.tab,
        project.accentColor,
        { side: "back", anisotropy: this.maxAnisotropy }
      );

      // Load real banner image asynchronously when provided
      if (project.banner) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          this.bannerImages[idx] = img;
          const updated = createFolderInsideLeftTexture(
            project,
            img,
            idx,
            total,
            this.maxAnisotropy
          );
          const prevTex = this.leftTextures[idx];
          this.leftTextures[idx] = updated;

          if (this.insideLeftMat && this.insideLeftMat.map === prevTex) {
            this.insideLeftMat.map = updated;
            this.insideLeftMat.needsUpdate = true;
          }
          if (this.backTurnMat && this.backTurnMat.map === prevTex) {
            this.backTurnMat.map = updated;
            this.backTurnMat.needsUpdate = true;
          }
          prevTex?.dispose();
        };
        img.src = project.banner;
      }
    });
  }

  buildBook() {
    this.bookGroup = new THREE.Group();

    const coverBaseMat = new THREE.MeshStandardMaterial({
      color: "#142a2f",
      roughness: 0.72,
      metalness: 0.08,
    });
    const spineMat = new THREE.MeshStandardMaterial({ color: "#0f1e22", roughness: 0.8 });
    const paperMat = new THREE.MeshStandardMaterial({ color: "#f2eadb", roughness: 0.92 });

    // Back hardcover (fixed base when laid flat on desk)
    const backCover = new THREE.Mesh(
      new THREE.BoxGeometry(BOOK_W, BOOK_H, BOOK_T * 0.28),
      coverBaseMat
    );
    backCover.position.set(0, 0, -BOOK_T * 0.36);
    backCover.castShadow = true;
    backCover.receiveShadow = true;
    this.bookGroup.add(backCover);
    this.surfaceMeshes.push(backCover);

    // Paper block thickness visible on the stand (sits strictly underneath rightSheet)
    const paperBlock = new THREE.Mesh(
      new THREE.BoxGeometry(BOOK_W - 0.016, BOOK_H - 0.016, BOOK_T * 0.32),
      paperMat
    );
    paperBlock.position.set(0.002, 0, -0.0014);
    this.bookGroup.add(paperBlock);

    // Right static dossier page (sits cleanly above paperBlock)
    this.rightSheetMat = new THREE.MeshStandardMaterial({
      map: this.rightTextures[0],
      roughness: 0.94,
      metalness: 0.0,
      emissive: new THREE.Color("#2a241d"),
      emissiveIntensity: 0.16,
    });
    this.rightSheet = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W, PAGE_H), this.rightSheetMat);
    this.rightSheet.position.set(0.002, 0, 0.00365);
    this.rightSheet.receiveShadow = true;
    this.bookGroup.add(this.rightSheet);
    this.surfaceMeshes.push(this.rightSheet);

    // Single interactive 3D CTA button ("Open Project ↗") aligned with FOLDER_BTN_REGIONS.openUrl
    const cta = FOLDER_BTN_REGIONS.openUrl;
    const ctaMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cta.cw * PAGE_W, cta.ch * PAGE_H),
      new THREE.MeshBasicMaterial({
        color: "#4ef2ff",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    ctaMesh.position.set(
      (cta.cx - 0.5) * PAGE_W + 0.002,
      (0.5 - cta.cy) * PAGE_H,
      0.0041
    );
    ctaMesh.userData.docAction = {
      id: "project-open-url",
      type: "project-open-url",
      url: this.projects[0]?.url || "",
    };
    this.openUrlMesh = ctaMesh;
    this.bookGroup.add(ctaMesh);
    this.actionMeshes.push(ctaMesh);

    // Spine along left edge
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.015, BOOK_H, BOOK_T * 0.96), spineMat);
    spine.position.set(-BOOK_W / 2, 0, -0.001);
    this.bookGroup.add(spine);

    // Front cover pivot hinged along left spine at z = +0.0042 so when opened flat (-PI),
    // insideLeft rests at z = +0.0036 (level with rightSheet).
    this.frontPivot = new THREE.Group();
    this.frontPivot.position.set(-BOOK_W / 2, 0, 0.0042);

    // Staggered vertical project tabs attached to their respective page stacks:
    // - rightTabs sit on bookGroup (right edge for current & upcoming projects)
    // - leftTabs sit on frontPivot (flip cleanly to left edge for turned projects)
    const tabGeo = new THREE.BoxGeometry(TAB_W, TAB_H, TAB_D);
    const total = this.projects.length;

    this.projects.forEach((project, idx) => {
      const tabY = this.getTabY(idx);
      const edgeMat = new THREE.MeshStandardMaterial({
        color: project.accentColor,
        roughness: 0.72,
      });

      const rightFrontMat = new THREE.MeshStandardMaterial({
        map: this.tabFrontTextures[idx],
        color: "#ffffff",
        roughness: 0.82,
        emissive: new THREE.Color("#2a241d"),
        emissiveIntensity: 0.16,
      });
      const rightBackMat = new THREE.MeshStandardMaterial({
        map: this.tabBackTextures[idx],
        color: "#ffffff",
        roughness: 0.82,
        emissive: new THREE.Color("#2a241d"),
        emissiveIntensity: 0.16,
      });
      const rightTab = new THREE.Mesh(tabGeo, [
        edgeMat,
        edgeMat,
        edgeMat,
        edgeMat,
        rightFrontMat,
        rightBackMat,
      ]);
      rightTab.position.set(
        -BOOK_W / 2 + SPINE_INSET + PAGE_W + TAB_W / 2,
        tabY,
        0.00365 - idx * 0.0005
      );
      rightTab.castShadow = true;
      rightTab.receiveShadow = true;
      this.bookGroup.add(rightTab);
      this.rightTabs.push(rightTab);
      this.rightTabFrontMats.push(rightFrontMat);
      this.rightTabBackMats.push(rightBackMat);
      this.surfaceMeshes.push(rightTab);

      const leftFrontMat = new THREE.MeshStandardMaterial({
        map: this.tabFrontTextures[idx],
        color: "#ffffff",
        roughness: 0.82,
        emissive: new THREE.Color("#2a241d"),
        emissiveIntensity: 0.16,
      });
      const leftBackMat = new THREE.MeshStandardMaterial({
        map: this.tabBackTextures[idx],
        color: "#ffffff",
        roughness: 0.82,
        emissive: new THREE.Color("#2a241d"),
        emissiveIntensity: 0.16,
      });
      const leftTab = new THREE.Mesh(tabGeo, [
        edgeMat,
        edgeMat,
        edgeMat,
        edgeMat,
        leftFrontMat,
        leftBackMat,
      ]);
      leftTab.position.set(
        SPINE_INSET + PAGE_W + TAB_W / 2,
        tabY,
        0.0006 + (total - 1 - idx) * 0.0005
      );
      leftTab.castShadow = true;
      leftTab.receiveShadow = true;
      leftTab.visible = false;
      this.frontPivot.add(leftTab);
      this.leftTabs.push(leftTab);
      this.leftTabFrontMats.push(leftFrontMat);
      this.leftTabBackMats.push(leftBackMat);
      this.surfaceMeshes.push(leftTab);
    });

    this.frontCoverMat = new THREE.MeshStandardMaterial({
      map: createProjectBookCoverTexture(this.projects, this.maxAnisotropy),
      roughness: 0.65,
      metalness: 0.08,
    });
    const frontCover = new THREE.Mesh(
      new THREE.BoxGeometry(BOOK_W, BOOK_H, 0.0056),
      this.frontCoverMat
    );
    frontCover.position.set(BOOK_W / 2, 0, 0.0036);
    frontCover.castShadow = true;
    frontCover.receiveShadow = true;
    this.frontPivot.add(frontCover);
    this.surfaceMeshes.push(frontCover);

    // Left static inside page (visual brief) on the inner side of the front cover
    this.insideLeftMat = new THREE.MeshStandardMaterial({
      map: this.leftTextures[0],
      roughness: 0.88,
      metalness: 0.0,
      emissive: new THREE.Color("#142228"),
      emissiveIntensity: 0.22,
    });
    const insideLeft = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W, PAGE_H), this.insideLeftMat);
    insideLeft.rotation.y = Math.PI;
    insideLeft.position.set(BOOK_W / 2, 0, 0.0006);
    insideLeft.receiveShadow = true;
    this.frontPivot.add(insideLeft);
    this.surfaceMeshes.push(insideLeft);

    // Subtle AR edge highlight along top edge of cover
    this.edgeMat = new THREE.MeshBasicMaterial({
      color: "#4ef2ff",
      transparent: true,
      opacity: 0.22,
    });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(BOOK_W + 0.004, 0.005, 0.009), this.edgeMat);
    edge.position.set(BOOK_W / 2, BOOK_H / 2 + 0.002, 0.0036);
    this.frontPivot.add(edge);

    // Subtle AR lock outline when hovering closed project book (matches Notebook)
    const borderFront = new THREE.Mesh(
      new THREE.BoxGeometry(BOOK_W + 0.014, BOOK_H + 0.014, 0.004),
      new THREE.MeshBasicMaterial({
        color: "#4ef2ff",
        transparent: true,
        opacity: 0,
        wireframe: true,
      })
    );
    borderFront.position.set(BOOK_W / 2, 0, 0.0082);
    this.borderGlowMat = borderFront.material;
    this.frontPivot.add(borderFront);

    this.bookGroup.add(this.frontPivot);

    // Resting pose on the slanted wooden stand
    this.restLocalPos = new THREE.Vector3(0, 0.225, 0.02);
    this.restLocalQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-0.18, 0, 0, "YXZ")
    );

    this.standGroup.updateMatrixWorld(true);
    const initPos = this.restLocalPos.clone().applyMatrix4(this.standGroup.matrixWorld);
    const initQuat = this.standGroup
      .getWorldQuaternion(new THREE.Quaternion())
      .multiply(this.restLocalQuat);

    this.bookGroup.position.copy(initPos);
    this.bookGroup.quaternion.copy(initQuat);

    this.bookGroup.traverse((child) => {
      if (child.isMesh && !child.userData.docAction) {
        child.userData.interactable = BOOK_META;
      }
    });

    this.worldRoot.add(this.bookGroup);
  }

  buildTurningSheet() {
    this.turnPivot = new THREE.Group();
    // Anchored at the spine slightly above both static left/right pages
    this.turnPivot.position.set(-BOOK_W / 2, 0, 0.0045);
    this.turnPivot.visible = false;

    this.frontTurnGeo = createTurnSheetGeometry(PAGE_W, PAGE_H, SHEET_SEG_X, SHEET_SEG_Y, false);
    this.backTurnGeo = createTurnSheetGeometry(PAGE_W, PAGE_H, SHEET_SEG_X, SHEET_SEG_Y, true);

    this.frontTurnMat = new THREE.MeshStandardMaterial({
      map: this.rightTextures[0],
      side: THREE.FrontSide,
      roughness: 0.92,
      metalness: 0.0,
      emissive: new THREE.Color("#2a241d"),
      emissiveIntensity: 0.28,
    });
    this.backTurnMat = new THREE.MeshStandardMaterial({
      map: this.leftTextures[0],
      side: THREE.BackSide,
      roughness: 0.88,
      metalness: 0.0,
      emissive: new THREE.Color("#142228"),
      emissiveIntensity: 0.3,
    });

    this.frontTurnMesh = new THREE.Mesh(this.frontTurnGeo, this.frontTurnMat);
    this.frontTurnMesh.castShadow = true;
    this.frontTurnMesh.receiveShadow = true;

    this.backTurnMesh = new THREE.Mesh(this.backTurnGeo, this.backTurnMat);
    this.backTurnMesh.castShadow = true;
    this.backTurnMesh.receiveShadow = true;

    this.turnPivot.add(this.frontTurnMesh);
    this.turnPivot.add(this.backTurnMesh);

    // Attached vertical tab mesh deformed continuously along the outer edge of the turning sheet
    this.turnTabFrontGeo = createTurnSheetGeometry(TAB_W, TAB_H, TAB_SEG_X, TAB_SEG_Y, false);
    this.turnTabBackGeo = createTurnSheetGeometry(TAB_W, TAB_H, TAB_SEG_X, TAB_SEG_Y, true);

    this.turnTabFrontMat = new THREE.MeshStandardMaterial({
      map: this.tabFrontTextures[0],
      color: "#ffffff",
      side: THREE.FrontSide,
      roughness: 0.78,
      metalness: 0.0,
      emissive: new THREE.Color("#2a241d"),
      emissiveIntensity: 0.26,
    });
    this.turnTabBackMat = new THREE.MeshStandardMaterial({
      map: this.tabBackTextures[0],
      color: "#ffffff",
      side: THREE.BackSide,
      roughness: 0.78,
      metalness: 0.0,
      emissive: new THREE.Color("#2a241d"),
      emissiveIntensity: 0.26,
    });

    this.turnTabFrontMesh = new THREE.Mesh(this.turnTabFrontGeo, this.turnTabFrontMat);
    this.turnTabFrontMesh.castShadow = true;
    this.turnTabFrontMesh.receiveShadow = true;
    this.turnTabFrontMesh.visible = false;

    this.turnTabBackMesh = new THREE.Mesh(this.turnTabBackGeo, this.turnTabBackMat);
    this.turnTabBackMesh.castShadow = true;
    this.turnTabBackMesh.receiveShadow = true;
    this.turnTabBackMesh.visible = false;

    this.turnPivot.add(this.turnTabFrontMesh);
    this.turnPivot.add(this.turnTabBackMesh);

    this.bookGroup.add(this.turnPivot);
  }

  /**
   * Deforms the double-sided turning sheet vertices to produce a smooth,
   * physically plausible 3D page curl from right (p = 0) to left (p = 1).
   */
  deformTurningSheet(p, verticalBias = 0) {
    const clampedP = THREE.MathUtils.clamp(p, 0, 1);
    const alpha = clampedP * Math.PI;
    const sinA = Math.sin(alpha);
    const cosA = Math.cos(alpha);
    const cols = SHEET_SEG_X + 1;
    const rows = SHEET_SEG_Y + 1;

    const frontPos = this.frontTurnGeo.attributes.position;
    const backPos = this.backTurnGeo.attributes.position;

    const bendAmp = PAGE_W * 0.145;
    const twistAmp = 0.028;
    const halfThickness = 0.00028;

    // Slight spine offset so turning page aligns with PAGE_W inset
    const nx = -sinA * halfThickness;
    const nz = cosA * halfThickness;

    for (let iy = 0; iy < rows; iy++) {
      const v = iy / SHEET_SEG_Y; // 0 (top in PlaneGeometry) -> 1 (bottom)
      const y = (0.5 - v) * PAGE_H;
      const vCentered = 0.5 - v;

      for (let ix = 0; ix < cols; ix++) {
        const u = ix / SHEET_SEG_X; // 0 (spine) -> 1 (outer edge)
        const r = SPINE_INSET + u * PAGE_W;

        // Smooth bell-shaped page curl peaking mid-flip and mid-page
        const bend = Math.sin(u * Math.PI) * sinA * bendAmp;
        // Subtle vertical corner lead when dragging near top or bottom of page
        const twist = verticalBias * u * vCentered * sinA * twistAmp;

        const baseX = r * cosA;
        const baseZ = r * sinA;

        // Displace along page normal (-sinA, cosA)
        const x = baseX - sinA * bend;
        const z = Math.max(0.0005, baseZ + cosA * bend + twist);

        const idx = iy * cols + ix;
        // Tiny normal separation between front and back faces to prevent z-fighting
        frontPos.setXYZ(idx, x + nx, y, z + nz);
        backPos.setXYZ(idx, x - nx, y, Math.max(0.0002, z - nz));
      }
    }

    frontPos.needsUpdate = true;
    backPos.needsUpdate = true;
    this.frontTurnGeo.computeVertexNormals();
    this.backTurnGeo.computeVertexNormals();

    // Deform the attached vertical tab seamlessly extending past u = 1.0 of the page
    if (this.flip && this.flip.tabIdx >= 0) {
      const tabY = this.getTabY(this.flip.tabIdx);
      const tCols = TAB_SEG_X + 1;
      const tRows = TAB_SEG_Y + 1;
      const tabFrontPos = this.turnTabFrontGeo.attributes.position;
      const tabBackPos = this.turnTabBackGeo.attributes.position;

      for (let iy = 0; iy < tRows; iy++) {
        const vt = iy / TAB_SEG_Y;
        const y = tabY + (0.5 - vt) * TAB_H;
        const vCentered = y / PAGE_H;

        for (let ix = 0; ix < tCols; ix++) {
          const ut = ix / TAB_SEG_X;
          const du = ut * (TAB_W / PAGE_W);
          const r = SPINE_INSET + PAGE_W + ut * TAB_W;

          // Tangent-continuous extension from page outer edge (slope -PI at u = 1)
          const bend = -Math.PI * du * 0.75 * sinA * bendAmp;
          const twist = verticalBias * (1 + du) * vCentered * sinA * twistAmp;

          const baseX = r * cosA;
          const baseZ = r * sinA;

          const x = baseX - sinA * bend;
          const z = Math.max(0.0005, baseZ + cosA * bend + twist);

          const idx = iy * tCols + ix;
          tabFrontPos.setXYZ(idx, x + nx, y, z + nz);
          tabBackPos.setXYZ(idx, x - nx, y, Math.max(0.0002, z - nz));
        }
      }

      tabFrontPos.needsUpdate = true;
      tabBackPos.needsUpdate = true;
      this.turnTabFrontGeo.computeVertexNormals();
      this.turnTabBackGeo.computeVertexNormals();
    }
  }

  syncTabVisibility() {
    const turningTabIdx = this.flip ? this.flip.tabIdx : -1;
    const leftCount = !this.flip
      ? this.currentIndex
      : this.flip.isBoundary
        ? this.currentIndex
        : this.flip.direction === 1
          ? this.flip.fromIndex
          : this.flip.toIndex;

    const showTurnTab = turningTabIdx >= 0;
    if (this.turnTabFrontMesh) this.turnTabFrontMesh.visible = showTurnTab;
    if (this.turnTabBackMesh) this.turnTabBackMesh.visible = showTurnTab;

    this.projects.forEach((_, idx) => {
      if (idx === turningTabIdx) {
        this.leftTabs[idx].visible = false;
        this.rightTabs[idx].visible = false;
      } else if (idx < leftCount) {
        this.leftTabs[idx].visible = true;
        this.rightTabs[idx].visible = false;
      } else {
        this.leftTabs[idx].visible = false;
        this.rightTabs[idx].visible = true;
      }
    });
  }

  syncLeftPageMaterial(mat, projectIndex) {
    if (!mat) return;
    const isPaperLeft = this.projects[projectIndex]?.kind === "creations";
    mat.emissive.set(isPaperLeft ? "#2a241d" : "#142228");
    mat.roughness = isPaperLeft ? 0.94 : 0.88;
  }

  applySpreadTextures(index) {
    const safeIdx = THREE.MathUtils.clamp(index, 0, this.projects.length - 1);
    this.insideLeftMat.map = this.leftTextures[safeIdx];
    this.syncLeftPageMaterial(this.insideLeftMat, safeIdx);
    this.insideLeftMat.needsUpdate = true;

    this.rightSheetMat.map = this.rightTextures[safeIdx];
    this.rightSheetMat.needsUpdate = true;

    const url = this.projects[safeIdx]?.url || "";
    this.openUrlMesh.userData.docAction.url = url;
    this.openUrlMesh.visible = Boolean(url);
    this.syncTabVisibility();
  }

  refreshTextures() {
    const total = this.projects.length;
    this.projects.forEach((project, idx) => {
      const nextLeft = createFolderInsideLeftTexture(
        project,
        this.bannerImages[idx],
        idx,
        total,
        this.maxAnisotropy
      );
      this.leftTextures[idx]?.dispose();
      this.leftTextures[idx] = nextLeft;

      const nextRight = createFolderInsideRightTexture(
        project,
        idx,
        total,
        this.maxAnisotropy
      );
      this.rightTextures[idx]?.dispose();
      this.rightTextures[idx] = nextRight;

      const nextTabFront = createFolderTabTexture(
        project.code,
        project.tab,
        project.accentColor,
        { side: "front", anisotropy: this.maxAnisotropy }
      );
      const prevTabFront = this.tabFrontTextures[idx];
      this.tabFrontTextures[idx] = nextTabFront;
      this.rightTabFrontMats[idx].map = nextTabFront;
      this.rightTabFrontMats[idx].needsUpdate = true;
      this.leftTabFrontMats[idx].map = nextTabFront;
      this.leftTabFrontMats[idx].needsUpdate = true;
      if (this.turnTabFrontMat && this.turnTabFrontMat.map === prevTabFront) {
        this.turnTabFrontMat.map = nextTabFront;
        this.turnTabFrontMat.needsUpdate = true;
      }
      prevTabFront?.dispose();

      const nextTabBack = createFolderTabTexture(
        project.code,
        project.tab,
        project.accentColor,
        { side: "back", anisotropy: this.maxAnisotropy }
      );
      const prevTabBack = this.tabBackTextures[idx];
      this.tabBackTextures[idx] = nextTabBack;
      this.rightTabBackMats[idx].map = nextTabBack;
      this.rightTabBackMats[idx].needsUpdate = true;
      this.leftTabBackMats[idx].map = nextTabBack;
      this.leftTabBackMats[idx].needsUpdate = true;
      if (this.turnTabBackMat && this.turnTabBackMat.map === prevTabBack) {
        this.turnTabBackMat.map = nextTabBack;
        this.turnTabBackMat.needsUpdate = true;
      }
      prevTabBack?.dispose();
    });

    const nextCover = createProjectBookCoverTexture(this.projects, this.maxAnisotropy);
    this.frontCoverMat.map?.dispose();
    this.frontCoverMat.map = nextCover;
    this.frontCoverMat.needsUpdate = true;

    if (!this.flip) {
      this.applySpreadTextures(this.currentIndex);
    }
  }

  setHovered(hovered) {
    this.isHovered = hovered;
  }

  setOpen(open) {
    this.isOpen = open;
    if (!open) {
      this.finalizeFlipImmediately();
      this.hoveredActionId = null;
    }
  }

  setHoveredAction(actionId) {
    this.hoveredActionId = actionId;
  }

  isFlipping() {
    return Boolean(this.flip);
  }

  canFlip(direction) {
    if (direction > 0) return this.currentIndex < this.projects.length - 1;
    if (direction < 0) return this.currentIndex > 0;
    return false;
  }

  /**
   * Starts an interactive drag-to-flip gesture.
   * direction = +1 (right-to-left -> next project)
   * direction = -1 (left-to-right -> previous project)
   */
  beginDragFlip(direction, verticalBias = 0) {
    if (!this.isOpen) return;
    if (this.flip) {
      this.finalizeFlipImmediately();
    }

    const dir = direction >= 0 ? 1 : -1;
    const targetIdx = this.currentIndex + dir;
    const isBoundary = targetIdx < 0 || targetIdx >= this.projects.length;

    if (isBoundary) {
      // Elastic resistance peek at first/last page
      const startP = dir === 1 ? 0.001 : 0.999;
      const tabIdx = dir === 1 ? this.currentIndex : -1;
      this.frontTurnMat.map = this.rightTextures[this.currentIndex];
      this.backTurnMat.map = this.leftTextures[this.currentIndex];
      this.syncLeftPageMaterial(this.backTurnMat, this.currentIndex);
      this.frontTurnMat.needsUpdate = true;
      this.backTurnMat.needsUpdate = true;

      if (tabIdx >= 0) {
        this.turnTabFrontMat.map = this.tabFrontTextures[tabIdx];
        this.turnTabBackMat.map = this.tabBackTextures[tabIdx];
        this.turnTabFrontMat.needsUpdate = true;
        this.turnTabBackMat.needsUpdate = true;
      }

      this.flip = {
        direction: dir,
        fromIndex: this.currentIndex,
        toIndex: this.currentIndex,
        tabIdx,
        p: startP,
        targetP: null,
        verticalBias,
        isDragging: true,
        isBoundary: true,
      };
      this.turnPivot.visible = true;
      this.syncTabVisibility();
      this.deformTurningSheet(startP, verticalBias);
      return;
    }

    const tabIdx = dir === 1 ? this.currentIndex : targetIdx;
    if (dir === 1) {
      // Flipping right -> left: reveal next project's right page underneath
      this.frontTurnMat.map = this.rightTextures[this.currentIndex];
      this.backTurnMat.map = this.leftTextures[targetIdx];
      this.syncLeftPageMaterial(this.backTurnMat, targetIdx);
      this.rightSheetMat.map = this.rightTextures[targetIdx];
      this.insideLeftMat.map = this.leftTextures[this.currentIndex];
      this.syncLeftPageMaterial(this.insideLeftMat, this.currentIndex);
    } else {
      // Flipping left -> right: reveal previous project's left page underneath
      this.frontTurnMat.map = this.rightTextures[targetIdx];
      this.backTurnMat.map = this.leftTextures[this.currentIndex];
      this.syncLeftPageMaterial(this.backTurnMat, this.currentIndex);
      this.insideLeftMat.map = this.leftTextures[targetIdx];
      this.syncLeftPageMaterial(this.insideLeftMat, targetIdx);
      this.rightSheetMat.map = this.rightTextures[this.currentIndex];
    }
    this.frontTurnMat.needsUpdate = true;
    this.backTurnMat.needsUpdate = true;
    this.rightSheetMat.needsUpdate = true;
    this.insideLeftMat.needsUpdate = true;

    this.turnTabFrontMat.map = this.tabFrontTextures[tabIdx];
    this.turnTabBackMat.map = this.tabBackTextures[tabIdx];
    this.turnTabFrontMat.needsUpdate = true;
    this.turnTabBackMat.needsUpdate = true;

    const startP = dir === 1 ? 0.002 : 0.998;
    this.flip = {
      direction: dir,
      fromIndex: this.currentIndex,
      toIndex: targetIdx,
      tabIdx,
      p: startP,
      targetP: null,
      verticalBias,
      isDragging: true,
      isBoundary: false,
    };
    this.turnPivot.visible = true;
    this.syncTabVisibility();
    this.deformTurningSheet(startP, verticalBias);
  }

  /**
   * Updates the turning sheet curl while the user drags the pointer.
   * dragFraction is in [0..1] along the active flip direction.
   */
  updateDragFlip(dragFraction, verticalBias = 0) {
    if (!this.flip || !this.flip.isDragging) return;
    const f = THREE.MathUtils.clamp(dragFraction, 0, 1);

    if (this.flip.isBoundary) {
      const peek = Math.sin(f * Math.PI * 0.5) * 0.13;
      this.flip.p = this.flip.direction === 1 ? peek : 1 - peek;
    } else {
      this.flip.p = this.flip.direction === 1 ? f : 1 - f;
    }

    this.flip.verticalBias = THREE.MathUtils.clamp(verticalBias, -1, 1);
    this.deformTurningSheet(this.flip.p, this.flip.verticalBias);
  }

  /**
   * Releases the drag and either snaps the page to complete the turn
   * or springs it smoothly back to its original side.
   */
  endDragFlip(velocity = 0) {
    if (!this.flip) return;
    this.flip.isDragging = false;

    if (this.flip.isBoundary) {
      this.flip.targetP = this.flip.direction === 1 ? 0 : 1;
      return;
    }

    const travel = this.flip.direction === 1 ? this.flip.p : 1 - this.flip.p;
    const shouldCommit = travel >= 0.3 || velocity > 0.65;
    if (shouldCommit) {
      this.flip.targetP = this.flip.direction === 1 ? 1 : 0;
    } else {
      this.flip.targetP = this.flip.direction === 1 ? 0 : 1;
    }
  }

  finalizeFlipImmediately() {
    if (!this.flip) return;
    const { direction, toIndex, isBoundary, targetP } = this.flip;
    const committed =
      !isBoundary &&
      ((direction === 1 && targetP === 1) || (direction === -1 && targetP === 0));

    if (committed) {
      this.currentIndex = toIndex;
      this.onPageChange?.(this.currentIndex);
    }

    this.flip = null;
    this.turnPivot.visible = false;
    this.applySpreadTextures(this.currentIndex);
  }

  getActiveDocumentActions() {
    if (!this.isOpen || this.flip) return [];
    const activeProject = this.projects[this.currentIndex];
    if (!activeProject?.url) return [];
    return this.actionMeshes;
  }

  getActiveDocumentSurfaces() {
    if (!this.isOpen) return [];
    return this.surfaceMeshes;
  }

  getSpreadCenter() {
    return new THREE.Vector3(-0.09, 0.024, 0.08);
  }

  update(dt) {
    this.standGroup.updateMatrixWorld(true);
    const standWorldQuat = this.standGroup.getWorldQuaternion(new THREE.Quaternion());
    const k = 1 - Math.exp(-8.5 * dt);

    const targetStandGlow = this.isHovered ? 0.85 : 0.22;
    this.standGlowMat.opacity += (targetStandGlow - this.standGlowMat.opacity) * k;

    const spreadCenter = this.getSpreadCenter();
    const openTargetPos = new THREE.Vector3(
      spreadCenter.x + BOOK_W * 0.5,
      spreadCenter.y,
      spreadCenter.z
    );
    const openTargetQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-Math.PI / 2, 0, 0, "YXZ")
    );

    const targetLift = this.isOpen ? 0 : this.isHovered ? 0.075 : 0;
    const targetPull = this.isOpen ? 0 : this.isHovered ? 0.024 : 0;
    this.liftAmount += (targetLift - this.liftAmount) * k;
    this.pullAmount += (targetPull - this.pullAmount) * k;

    const restPos = this.restLocalPos.clone();
    restPos.y += this.liftAmount;
    restPos.z += this.pullAmount;
    restPos.applyMatrix4(this.standGroup.matrixWorld);

    const tiltOffset = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(this.isHovered && !this.isOpen ? 0.06 : 0, 0, 0)
    );
    const restQuat = standWorldQuat.clone().multiply(this.restLocalQuat).multiply(tiltOffset);

    const targetPos = this.isOpen ? openTargetPos : restPos;
    const targetQuat = this.isOpen ? openTargetQuat : restQuat;

    this.bookGroup.position.lerp(targetPos, k);
    this.bookGroup.quaternion.slerp(targetQuat, k);

    const targetOpenAngle = this.isOpen ? -Math.PI * 0.992 : 0;
    this.openAngle += (targetOpenAngle - this.openAngle) * k;
    this.frontPivot.rotation.y = this.openAngle;

    const targetEdgeOpacity = this.isOpen ? 0.8 : this.isHovered ? 0.95 : 0.24;
    this.edgeMat.opacity += (targetEdgeOpacity - this.edgeMat.opacity) * k;

    const targetBorderGlow = this.isHovered && !this.isOpen ? 0.55 : 0;
    this.borderGlowMat.opacity += (targetBorderGlow - this.borderGlowMat.opacity) * k;

    const targetRightEmissive = this.isOpen ? 0.3 : 0.12;
    const isPaperLeft = this.projects[this.currentIndex]?.kind === "creations";
    const targetLeftEmissive = isPaperLeft ? targetRightEmissive : this.isOpen ? 0.34 : 0.16;
    const targetTabEmissive = this.isOpen ? 0.26 : 0.12;
    this.rightSheetMat.emissiveIntensity +=
      (targetRightEmissive - this.rightSheetMat.emissiveIntensity) * k;
    this.insideLeftMat.emissiveIntensity +=
      (targetLeftEmissive - this.insideLeftMat.emissiveIntensity) * k;

    this.rightTabFrontMats.forEach((m) => {
      m.emissiveIntensity += (targetTabEmissive - m.emissiveIntensity) * k;
    });
    this.rightTabBackMats.forEach((m) => {
      m.emissiveIntensity += (targetTabEmissive - m.emissiveIntensity) * k;
    });
    this.leftTabFrontMats.forEach((m) => {
      m.emissiveIntensity += (targetTabEmissive - m.emissiveIntensity) * k;
    });
    this.leftTabBackMats.forEach((m) => {
      m.emissiveIntensity += (targetTabEmissive - m.emissiveIntensity) * k;
    });

    // Animate hovered CTA button highlight
    this.actionMeshes.forEach((btn) => {
      const active =
        this.isOpen && !this.flip && this.hoveredActionId === btn.userData.docAction.id;
      const targetOpacity = active ? 0.24 : 0;
      btn.material.opacity += (targetOpacity - btn.material.opacity) * k;
    });

    // Smooth snap / spring-back animation after pointer release
    if (this.flip && !this.flip.isDragging && this.flip.targetP !== null) {
      const snapK = 1 - Math.exp(-11.5 * dt);
      this.flip.p += (this.flip.targetP - this.flip.p) * snapK;
      this.flip.verticalBias *= 1 - snapK;
      this.deformTurningSheet(this.flip.p, this.flip.verticalBias);

      if (Math.abs(this.flip.targetP - this.flip.p) < 0.004) {
        this.finalizeFlipImmediately();
      }
    }
  }

  dispose() {
    this.leftTextures.forEach((t) => t?.dispose());
    this.rightTextures.forEach((t) => t?.dispose());
    this.tabFrontTextures.forEach((t) => t?.dispose());
    this.tabBackTextures.forEach((t) => t?.dispose());
  }
}
