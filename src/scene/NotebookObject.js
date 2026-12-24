/**
 * Interactive Hardcover Notebook (Journal) for About Me & Education.
 * - Rests naturally on the right-front area of the desk mat.
 * - Clicking swings the leather cover open smoothly (~173°) around the left
 *   spine hinge and slides the open spread straight into the top-down view zone.
 * - Both left (About Me) and right (Education) pages render crisp high-res
 *   diegetic text directly onto the 3D paper surfaces with verified upright UVs.
 */

import * as THREE from "three";
import { createNotebookCoverTexture, createNotebookPageTexture } from "./textures";

const NB_W = 0.27;
const NB_D = 0.36;
const NB_T = 0.028;

const NOTEBOOK_META = {
  type: "notebook",
  id: "notebook",
  title: "Personal Journal",
  subtitle: "About Me & Education • HCMUT",
};

export class NotebookObject {
  constructor(scene, { profile, about, education, maxAnisotropy = 8 }) {
    this.profile = profile;
    this.about = about;
    this.education = education;
    this.maxAnisotropy = maxAnisotropy;

    this.isOpen = false;
    this.isHovered = false;
    this.openProgress = 0;
    this.interactables = [];
    this.surfaceMeshes = [];

    // Closed resting pose on the right-front desk
    this.restPos = new THREE.Vector3(0.46, 0.008, 0.18);
    this.restRotY = -0.24;

    // Opened pose: spine sits at X = 0.12 so the two-page spread spans
    // roughly [-0.15, +0.39] -> visual center at (0.12, 0.014, 0.14).
    this.openPos = new THREE.Vector3(0.255, 0.012, 0.14);
    this.openRotY = 0;

    this.root = new THREE.Group();
    this.root.position.copy(this.restPos);
    this.root.rotation.y = this.restRotY;
    scene.add(this.root);

    this.buildNotebook();
  }

  buildNotebook() {
    const leatherMat = new THREE.MeshStandardMaterial({
      color: "#4d2f20",
      roughness: 0.72,
      metalness: 0.06,
    });
    this.coverFaceMat = new THREE.MeshStandardMaterial({
      map: createNotebookCoverTexture(this.profile.name, this.maxAnisotropy),
      roughness: 0.65,
      metalness: 0.08,
    });
    const pageEdgeMat = new THREE.MeshStandardMaterial({
      color: "#e6dcc5",
      roughness: 0.92,
    });

    const pageData = {
      about: this.about,
      education: this.education,
      profile: this.profile,
    };

    this.leftPageMat = new THREE.MeshStandardMaterial({
      map: createNotebookPageTexture("left", pageData, this.maxAnisotropy),
      roughness: 0.94,
      metalness: 0.0,
      emissive: new THREE.Color("#2b251d"),
      emissiveIntensity: 0.18,
    });
    this.rightPageMat = new THREE.MeshStandardMaterial({
      map: createNotebookPageTexture("right", pageData, this.maxAnisotropy),
      roughness: 0.94,
      metalness: 0.0,
      emissive: new THREE.Color("#2b251d"),
      emissiveIntensity: 0.18,
    });

    // Back leather cover
    const backCover = new THREE.Mesh(new THREE.BoxGeometry(NB_W, 0.006, NB_D), leatherMat);
    backCover.position.set(0, 0.003, 0);
    backCover.castShadow = true;
    backCover.receiveShadow = true;
    this.root.add(backCover);
    this.surfaceMeshes.push(backCover);

    // Right page block (plain paper edges)
    const rightBlockH = NB_T * 0.68;
    const rightBlock = new THREE.Mesh(
      new THREE.BoxGeometry(NB_W - 0.014, rightBlockH, NB_D - 0.018),
      pageEdgeMat
    );
    rightBlock.position.set(0.003, 0.006 + rightBlockH / 2, 0);
    rightBlock.castShadow = true;
    rightBlock.receiveShadow = true;
    this.root.add(rightBlock);

    // Right diegetic printed page surface sitting cleanly on top of rightBlock
    const rightPageMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(NB_W - 0.016, NB_D - 0.02),
      this.rightPageMat
    );
    rightPageMesh.rotation.x = -Math.PI / 2;
    rightPageMesh.position.set(0.003, 0.006 + rightBlockH + 0.0006, 0);
    rightPageMesh.receiveShadow = true;
    this.root.add(rightPageMesh);
    this.surfaceMeshes.push(rightPageMesh);

    // Burgundy ribbon bookmark peeking out from the bottom edge
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.003, 0.085),
      new THREE.MeshStandardMaterial({ color: "#8c2c38", roughness: 0.8 })
    );
    ribbon.position.set(0.03, 0.005, NB_D / 2 + 0.025);
    ribbon.rotation.y = 0.08;
    this.root.add(ribbon);

    // Front cover pivot hinged along the left edge (x = -NB_W / 2).
    // Rotating around +Z from 0 -> +PI * 0.96 lifts the cover upward (+Y) and
    // flips it open to the left (-X).
    this.coverPivot = new THREE.Group();
    this.coverPivot.position.set(-NB_W / 2, 0.006 + rightBlockH, 0);

    const frontCover = new THREE.Mesh(
      new THREE.BoxGeometry(NB_W, 0.007, NB_D),
      [leatherMat, leatherMat, this.coverFaceMat, leatherMat, leatherMat, leatherMat]
    );
    frontCover.position.set(NB_W / 2, 0.005, 0);
    frontCover.castShadow = true;
    frontCover.receiveShadow = true;
    this.coverPivot.add(frontCover);
    this.surfaceMeshes.push(frontCover);

    // Thin page stack under front cover
    const leftBacking = new THREE.Mesh(
      new THREE.BoxGeometry(NB_W - 0.016, 0.005, NB_D - 0.018),
      pageEdgeMat
    );
    leftBacking.position.set(NB_W / 2 + 0.002, -0.001, 0);
    leftBacking.receiveShadow = true;
    this.coverPivot.add(leftBacking);

    // Left diegetic printed page surface:
    // PlaneGeometry starts with N=+Z, U=+X, V=+Y.
    // Rotation (Rx(+PI/2) * Rz(PI)) gives local N=-Y, U=-X, V=-Z.
    // When coverPivot rotates +PI around Z, this maps cleanly to world:
    // N=+Y (facing camera), U=+X (left-to-right), V=-Z (top-to-bottom).
    const leftPageMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(NB_W - 0.018, NB_D - 0.02),
      this.leftPageMat
    );
    leftPageMesh.rotation.order = "XYZ";
    leftPageMesh.rotation.set(Math.PI / 2, 0, Math.PI);
    leftPageMesh.position.set(NB_W / 2 + 0.002, -0.0042, 0);
    leftPageMesh.receiveShadow = true;
    this.coverPivot.add(leftPageMesh);
    this.surfaceMeshes.push(leftPageMesh);

    // Subtle AR lock outline when hovering closed notebook
    const borderTop = new THREE.Mesh(
      new THREE.BoxGeometry(NB_W + 0.012, 0.003, NB_D + 0.012),
      new THREE.MeshBasicMaterial({
        color: "#4ef2ff",
        transparent: true,
        opacity: 0,
        wireframe: true,
      })
    );
    borderTop.position.set(NB_W / 2, 0.009, 0);
    this.borderGlowMat = borderTop.material;
    this.coverPivot.add(borderTop);

    this.root.add(this.coverPivot);

    // Generous invisible hitbox for smooth raycast targeting in FREE_LOOK
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(NB_W + 0.1, 0.09, NB_D + 0.08),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.035, 0);
    this.root.add(hitBox);

    this.root.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactable = NOTEBOOK_META;
      }
    });
    this.interactables.push(hitBox);
  }

  refreshTextures() {
    const pageData = {
      about: this.about,
      education: this.education,
      profile: this.profile,
    };

    const nextCover = createNotebookCoverTexture(this.profile.name, this.maxAnisotropy);
    this.coverFaceMat.map?.dispose();
    this.coverFaceMat.map = nextCover;
    this.coverFaceMat.needsUpdate = true;

    const nextLeft = createNotebookPageTexture("left", pageData, this.maxAnisotropy);
    this.leftPageMat.map?.dispose();
    this.leftPageMat.map = nextLeft;
    this.leftPageMat.needsUpdate = true;

    const nextRight = createNotebookPageTexture("right", pageData, this.maxAnisotropy);
    this.rightPageMat.map?.dispose();
    this.rightPageMat.map = nextRight;
    this.rightPageMat.needsUpdate = true;
  }

  setOpen(open) {
    this.isOpen = open;
  }

  setHovered(hovered) {
    this.isHovered = hovered;
  }

  getSurfaceMeshes() {
    return this.surfaceMeshes;
  }

  getSpreadCenter() {
    return new THREE.Vector3(this.openPos.x - NB_W / 2, this.openPos.y + 0.015, this.openPos.z);
  }

  update(dt) {
    const k = 1 - Math.exp(-8 * dt);
    const targetOpen = this.isOpen ? 1 : 0;
    this.openProgress += (targetOpen - this.openProgress) * k;

    const targetPos = this.isOpen ? this.openPos : this.restPos;
    const targetRotY = this.isOpen ? this.openRotY : this.restRotY;
    this.root.position.lerp(targetPos, k);
    this.root.rotation.y += (targetRotY - this.root.rotation.y) * k;

    // Open cover hinge: 0 -> ~173 degrees (Math.PI * 0.96)
    this.coverPivot.rotation.z = this.openProgress * Math.PI * 0.96;

    // Gently lift page readability when opened (stays readable even with lamp off)
    const targetEmissive = this.isOpen ? 0.32 : 0.14;
    this.leftPageMat.emissiveIntensity +=
      (targetEmissive - this.leftPageMat.emissiveIntensity) * k;
    this.rightPageMat.emissiveIntensity +=
      (targetEmissive - this.rightPageMat.emissiveIntensity) * k;

    const targetGlow = this.isHovered && !this.isOpen ? 0.55 : 0;
    this.borderGlowMat.opacity += (targetGlow - this.borderGlowMat.opacity) * k;
  }
}
