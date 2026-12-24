/**
 * Cozy corner studio desk environment:
 * - 90° corner walls (back + left) with baseboards and dark floor
 * - Warm wooden desk & central dark slate-moss desk mat
 * - Left-wall floating shelf with decorative books & studio accents
 * - Back-wall large AI Assistant Screen with CAD blueprints & hover glow
 * - Interactive Desk Lamp (toggleable warm spotlight)
 * - Interactive Contact Stand card
 * - Embedded developer props (mini ESP32 DevKit, ceramic mug, succulent)
 */

import * as THREE from "three";
import posterImageUrl from "../images/poster.png";
import {
  createWoodTexture,
  createWallTexture,
  createDeskMatTexture,
  createAIScreenTexture,
  createScreenGlowHaloTexture,
  createContactStandTexture,
  createEsp32PcbTexture,
  CONTACT_BTN_REGIONS,
} from "./textures";

const CONTACT_CARD_W = 0.36;
const CONTACT_CARD_H = 0.24;
const CONTACT_FACE_W = 0.345;
const CONTACT_FACE_H = 0.23;
const AI_SCREEN_FACE_W = 1.66;
const AI_SCREEN_FACE_H = 0.88;

const createScreenRectOutline = (w, h, mat) => {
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
};

const tagInteractable = (obj, data) => {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.userData.interactable = data;
    }
  });
};

export class DeskEnvironment {
  constructor(scene, profile, aiData, maxAnisotropy = 8) {
    this.group = new THREE.Group();
    this.profile = profile;
    this.aiData = aiData;
    this.activeBlueprintId = aiData?.defaultBlueprintId || "tank";
    this.modulesByBlueprint = {};
    (aiData?.blueprints || []).forEach((bp) => {
      this.modulesByBlueprint[bp.id] = { ...(bp.defaultModules || {}) };
    });
    this.maxAnisotropy = maxAnisotropy;
    this.interactables = [];
    this.contactActionMeshes = [];
    this.contactSurfaceMeshes = [];
    this.hoveredContactActionId = null;
    this.isContactHovered = false;
    this.isContactOpen = false;
    this.aiHoverZone = null; // null | 'blueprint' | 'modules'
    this.aiScreenMode = null; // null | 'blueprint' | 'modules'
    this.aiColorBright = new THREE.Color("#ffffff");
    this.aiColorDimBlueprint = new THREE.Color("#8a9092");
    this.aiColorDimModules = new THREE.Color("#9ea4a6");
    this.contactCopied = false;
    this.copyTimer = null;
    this.lampOn = true;
    this.lampIntensityTarget = 1;
    this.lampFactor = 1;

    this.buildRoom();
    this.buildDesk();
    this.buildLamp();
    this.buildLeftWallShelf();
    this.buildRightWallPoster();
    this.buildAIScreen(aiData);
    this.buildContactStand(profile);
    this.buildDecorProps();

    scene.add(this.group);
  }

  buildRoom() {
    const wallTex = createWallTexture();
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.92,
      metalness: 0.02,
    });

    // Back wall (z = -1.02), spanning cleanly from left wall (x = -1.67) to right wall (x = 2.15)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.82, 3.2, 0.1), wallMat);
    backWall.position.set(0.24, 0.85, -1.07);
    backWall.receiveShadow = true;
    this.group.add(backWall);

    // Left wall (x = -1.62) forming a cozy 90° room corner
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.2, 4.0), wallMat);
    leftWall.position.set(-1.67, 0.85, 0.9);
    leftWall.receiveShadow = true;
    this.group.add(leftWall);

    // Right wall (x = 2.10) enclosing the studio room on the right
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.2, 4.0), wallMat);
    rightWall.position.set(2.15, 0.85, 0.9);
    rightWall.receiveShadow = true;
    this.group.add(rightWall);

    // Corner trim moldings to emphasize the architectural corner seams
    const trimMat = new THREE.MeshStandardMaterial({
      color: "#221d1a",
      roughness: 0.78,
      metalness: 0.08,
    });
    const cornerSeam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 3.2, 0.035), trimMat);
    cornerSeam.position.set(-1.615, 0.85, -1.015);
    this.group.add(cornerSeam);

    const cornerSeamRight = new THREE.Mesh(new THREE.BoxGeometry(0.035, 3.2, 0.035), trimMat);
    cornerSeamRight.position.set(2.095, 0.85, -1.015);
    this.group.add(cornerSeamRight);

    // Floor below desk
    const floorTex = createWoodTexture({
      base: "#2d2118",
      dark: "#1d140e",
      light: "#3b2c20",
      repeatX: 4,
      repeatY: 4,
    });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 5.0),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0.5, -0.78, 0.6);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Subtle warm baseboards
    const baseboardBack = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.12, 0.04), trimMat);
    baseboardBack.position.set(0.24, -0.72, -1.0);
    this.group.add(baseboardBack);

    const baseboardLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 4.0), trimMat);
    baseboardLeft.position.set(-1.6, -0.72, 0.9);
    this.group.add(baseboardLeft);

    const baseboardRight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 4.0), trimMat);
    baseboardRight.position.set(2.08, -0.72, 0.9);
    this.group.add(baseboardRight);

    // Subtle ambient LED wall strip behind the back edge of the desk
    this.deskGlowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.018, 0.018),
      new THREE.MeshBasicMaterial({ color: "#4ef2ff", transparent: true, opacity: 0.45 })
    );
    this.deskGlowStrip.position.set(-0.08, -0.04, -0.96);
    this.group.add(this.deskGlowStrip);
  }

  buildDesk() {
    const deskWoodTex = createWoodTexture({
      base: "#6d4830",
      dark: "#472e1e",
      light: "#8c6142",
      repeatX: 2.2,
      repeatY: 1.2,
    });
    const deskMat = new THREE.MeshStandardMaterial({
      map: deskWoodTex,
      roughness: 0.56,
      metalness: 0.06,
    });

    // Main desktop slab (top surface sits exactly at y = 0)
    const desktop = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.075, 1.8), deskMat);
    desktop.position.set(-0.05, -0.0375, -0.1);
    desktop.receiveShadow = true;
    desktop.castShadow = true;
    this.group.add(desktop);

    // Steel legs
    const legMat = new THREE.MeshStandardMaterial({
      color: "#1c1f22",
      roughness: 0.48,
      metalness: 0.72,
    });
    const legGeo = new THREE.BoxGeometry(0.07, 0.74, 0.07);
    [
      [-1.48, -0.44, -0.84],
      [1.38, -0.44, -0.84],
      [-1.48, -0.44, 0.64],
      [1.38, -0.44, 0.64],
    ].forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(x, y, z);
      leg.castShadow = true;
      leg.receiveShadow = true;
      this.group.add(leg);
    });

    // Dark slate-moss desk mat centered in the reading/workspace zone
    const matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.008, 0.72),
      new THREE.MeshStandardMaterial({
        map: createDeskMatTexture(),
        roughness: 0.9,
        metalness: 0.03,
      })
    );
    matMesh.position.set(0.06, 0.004, 0.08);
    matMesh.receiveShadow = true;
    this.group.add(matMesh);
  }

  buildLamp() {
    this.lampGroup = new THREE.Group();
    this.lampGroup.position.set(-1.14, 0, -0.58);

    const metalMat = new THREE.MeshStandardMaterial({
      color: "#222629",
      roughness: 0.38,
      metalness: 0.75,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: "#c8a165",
      roughness: 0.35,
      metalness: 0.8,
    });

    // Heavy base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.035, 28), metalMat);
    base.position.y = 0.0175;
    base.castShadow = true;
    base.receiveShadow = true;
    this.lampGroup.add(base);

    // Lower arm
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.42, 16), brassMat);
    arm1.position.set(-0.04, 0.22, -0.02);
    arm1.rotation.z = 0.24;
    arm1.castShadow = true;
    this.lampGroup.add(arm1);

    // Joint knob
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 16), metalMat);
    joint.position.set(-0.09, 0.42, -0.02);
    this.lampGroup.add(joint);

    // Upper arm reaching over the desk
    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.36, 16), metalMat);
    arm2.position.set(0.06, 0.51, 0.04);
    arm2.rotation.z = -1.04;
    arm2.rotation.y = -0.32;
    arm2.castShadow = true;
    this.lampGroup.add(arm2);

    // Lamp shade assembly
    const shadeGroup = new THREE.Group();
    shadeGroup.position.set(0.22, 0.59, 0.12);
    shadeGroup.rotation.z = -0.36;
    shadeGroup.rotation.x = 0.24;

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.125, 0.155, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: "#293236",
        roughness: 0.42,
        metalness: 0.65,
        side: THREE.DoubleSide,
      })
    );
    shade.castShadow = true;
    shadeGroup.add(shade);

    // Shade inner brass rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.008, 10, 28), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.077;
    shadeGroup.add(rim);

    // Glowing bulb
    this.bulbMat = new THREE.MeshStandardMaterial({
      color: "#fff3d6",
      emissive: "#ffd28a",
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 16), this.bulbMat);
    bulb.position.y = -0.045;
    shadeGroup.add(bulb);

    this.lampGroup.add(shadeGroup);

    // Warm SpotLight casting cozy pools across the shelf, mat, and notebook
    this.lampSpot = new THREE.SpotLight("#ffd49b", 4.6, 5.2, Math.PI * 0.4, 0.58, 1.3);
    this.lampSpot.position.set(-0.92, 0.64, -0.44);
    this.lampSpot.target.position.set(-0.08, 0, 0.02);
    this.lampSpot.castShadow = true;
    this.lampSpot.shadow.mapSize.set(1024, 1024);
    this.lampSpot.shadow.bias = -0.0005;
    this.lampSpot.shadow.normalBias = 0.02;
    this.group.add(this.lampSpot);
    this.group.add(this.lampSpot.target);

    // Local warm glow fill near the bulb
    this.lampFill = new THREE.PointLight("#ffcf8f", 1.15, 2.4, 1.8);
    this.lampFill.position.set(-0.9, 0.52, -0.44);
    this.group.add(this.lampFill);

    // Invisible hitbox so clicking the lamp is forgiving
    const lampHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.72, 0.42),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    lampHit.position.set(0.06, 0.36, 0.02);
    this.lampGroup.add(lampHit);

    const meta = {
      type: "lamp",
      id: "lamp",
      title: "Studio Desk Lamp",
      subtitle: "Warm desk studio lighting",
    };
    tagInteractable(this.lampGroup, meta);
    this.interactables.push(lampHit);

    this.group.add(this.lampGroup);
  }

  buildLeftWallShelf() {
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(-1.62, 0.86, -0.1);
    shelfGroup.rotation.y = Math.PI / 2;

    const shelfWood = createWoodTexture({
      base: "#5b3b25",
      dark: "#3b2416",
      light: "#785136",
      repeatX: 1.5,
      repeatY: 1,
    });
    const shelfMat = new THREE.MeshStandardMaterial({
      map: shelfWood,
      roughness: 0.62,
      metalness: 0.05,
    });

    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 0.22), shelfMat);
    shelf.position.set(0, 0, 0.11);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    shelfGroup.add(shelf);

    // Metal shelf brackets
    const bracketMat = new THREE.MeshStandardMaterial({
      color: "#1e2225",
      roughness: 0.45,
      metalness: 0.72,
    });
    [-0.4, 0.4].forEach((x) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.18), bracketMat);
      b.position.set(x, -0.08, 0.09);
      shelfGroup.add(b);
    });

    // Small decorative books standing on the left wall shelf
    const bookColors = ["#35524a", "#6e3f35", "#354a63", "#7d6847"];
    bookColors.forEach((col, i) => {
      const h = 0.2 + (i % 2) * 0.035;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, h, 0.15),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.78 })
      );
      book.position.set(-0.34 + i * 0.047, 0.02 + h / 2, 0.11);
      book.castShadow = true;
      shelfGroup.add(book);
    });

    // Small warm accent planter box
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.052, 0.095, 16),
      new THREE.MeshStandardMaterial({ color: "#b66a4d", roughness: 0.85 })
    );
    pot.position.set(0.36, 0.065, 0.11);
    pot.castShadow = true;
    shelfGroup.add(pot);

    const plantMat = new THREE.MeshStandardMaterial({ color: "#3d6e4c", roughness: 0.78 });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 6), plantMat);
      leaf.position.set(0.36 + Math.cos(angle) * 0.028, 0.13, 0.11 + Math.sin(angle) * 0.028);
      leaf.rotation.z = -Math.cos(angle) * 0.55;
      leaf.rotation.x = Math.sin(angle) * 0.55;
      shelfGroup.add(leaf);
    }

    // Small glowing cyan LED cube (subtle tech/AR signature)
    const ledCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.085, 0.085),
      new THREE.MeshStandardMaterial({
        color: "#1b2c32",
        emissive: "#2daeb8",
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.4,
      })
    );
    ledCube.position.set(0.02, 0.062, 0.11);
    shelfGroup.add(ledCube);

    this.group.add(shelfGroup);
  }

  buildRightWallPoster() {
    const posterGroup = new THREE.Group();
    // Flush against the inner face of the right wall (x = 2.10), facing into the room (-X)
    posterGroup.position.set(2.095, 0.92, 0.08);
    posterGroup.rotation.y = -Math.PI / 2;

    // Exact 2:1 aspect ratio matching src/images/poster.png (3000 x 1500)
    const artW = 1.56;
    const artH = 0.78;
    const matW = 1.60;
    const matH = 0.82;
    const railThick = 0.026;
    const railDepth = 0.032;
    const outerW = matW + railThick * 2;
    const outerH = matH + railThick * 2;

    // Frame backing board
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(outerW - 0.008, outerH - 0.008, 0.01),
      new THREE.MeshStandardMaterial({ color: "#141312", roughness: 0.88 })
    );
    backing.position.z = 0.005;
    backing.castShadow = true;
    posterGroup.add(backing);

    // Subtle inner gallery mat border
    const innerMat = new THREE.Mesh(
      new THREE.PlaneGeometry(matW, matH),
      new THREE.MeshStandardMaterial({ color: "#dfd8cb", roughness: 0.92, metalness: 0.02 })
    );
    innerMat.position.z = 0.012;
    posterGroup.add(innerMat);

    // Load poster.png with sRGB color space and high anisotropy for crisp oblique viewing
    const loader = new THREE.TextureLoader();
    this.posterTexture = loader.load(posterImageUrl);
    this.posterTexture.colorSpace = THREE.SRGBColorSpace;
    this.posterTexture.anisotropy = this.maxAnisotropy;
    this.posterTexture.minFilter = THREE.LinearMipmapLinearFilter;
    this.posterTexture.generateMipmaps = true;

    const artwork = new THREE.Mesh(
      new THREE.PlaneGeometry(artW, artH),
      new THREE.MeshStandardMaterial({
        map: this.posterTexture,
        emissive: "#ffffff",
        emissiveMap: this.posterTexture,
        emissiveIntensity: 0.14,
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    artwork.position.z = 0.015;
    posterGroup.add(artwork);

    // 4-piece dark matte gallery frame rails
    const frameMat = new THREE.MeshStandardMaterial({
      color: "#1c1b1a",
      roughness: 0.42,
      metalness: 0.35,
    });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(outerW, railThick, railDepth), frameMat);
    topRail.position.set(0, (matH + railThick) / 2, railDepth / 2);
    topRail.castShadow = true;
    posterGroup.add(topRail);

    const bottomRail = new THREE.Mesh(
      new THREE.BoxGeometry(outerW, railThick, railDepth),
      frameMat
    );
    bottomRail.position.set(0, -(matH + railThick) / 2, railDepth / 2);
    bottomRail.castShadow = true;
    posterGroup.add(bottomRail);

    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(railThick, matH, railDepth), frameMat);
    leftRail.position.set(-(matW + railThick) / 2, 0, railDepth / 2);
    leftRail.castShadow = true;
    posterGroup.add(leftRail);

    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(railThick, matH, railDepth), frameMat);
    rightRail.position.set((matW + railThick) / 2, 0, railDepth / 2);
    rightRail.castShadow = true;
    posterGroup.add(rightRail);

    // Minimalist gallery picture-light bar above the frame (matching desk lamp accents)
    const metalMat = new THREE.MeshStandardMaterial({
      color: "#222629",
      roughness: 0.38,
      metalness: 0.75,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: "#c8a165",
      roughness: 0.35,
      metalness: 0.8,
    });

    const lightY = outerH / 2 + 0.075;
    const mountPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.034, 0.016), metalMat);
    mountPlate.position.set(0, lightY, 0.008);
    posterGroup.add(mountPlate);

    [-0.26, 0.26].forEach((armX) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.145), brassMat);
      arm.position.set(armX, lightY, 0.078);
      posterGroup.add(arm);
    });

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.02, 0.028), metalMat);
    lightBar.position.set(0, lightY, 0.155);
    posterGroup.add(lightBar);

    const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(0.765, 0.005, 0.03), brassMat);
    brassTrim.position.set(0, lightY + 0.009, 0.155);
    posterGroup.add(brassTrim);

    const diffuser = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.018),
      new THREE.MeshStandardMaterial({
        color: "#fff3d6",
        emissive: "#ffd596",
        emissiveIntensity: 1.55,
        roughness: 0.25,
      })
    );
    diffuser.rotation.x = Math.PI / 2;
    diffuser.position.set(0, lightY - 0.011, 0.155);
    posterGroup.add(diffuser);

    // Gentle warm picture light illuminating the artwork
    const pictureLight = new THREE.PointLight("#ffe6c2", 0.75, 2.2, 1.8);
    pictureLight.position.set(0, outerH / 2 - 0.02, 0.26);
    posterGroup.add(pictureLight);

    this.group.add(posterGroup);
  }

  buildAIScreen(aiData) {
    const screenGroup = new THREE.Group();
    // Slightly proud of the back wall so the glowing bezel & backlight halo float cleanly
    screenGroup.position.set(0.12, 0.86, -0.986);

    // Wall mount bracket behind frame
    const mount = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.34, 0.045),
      new THREE.MeshStandardMaterial({ color: "#15181a", roughness: 0.5, metalness: 0.75 })
    );
    mount.position.z = -0.024;
    screenGroup.add(mount);

    // Soft ambient backlight halo cast onto the dark back wall behind the screen
    this.aiBackGlowMat = new THREE.MeshBasicMaterial({
      map: createScreenGlowHaloTexture(),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const backGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.26, 1.44),
      this.aiBackGlowMat
    );
    backGlow.position.z = -0.03;
    screenGroup.add(backGlow);

    // Subtle illuminated outer bezel rim
    this.aiBezelRimMat = new THREE.MeshBasicMaterial({
      color: "#dff6ff",
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bezelRim = new THREE.Mesh(
      new THREE.PlaneGeometry(1.78, 1.0),
      this.aiBezelRimMat
    );
    bezelRim.position.z = -0.017;
    screenGroup.add(bezelRim);

    // Sleek dark metallic bezel
    const frameMat = new THREE.MeshStandardMaterial({
      color: "#161a1d",
      roughness: 0.38,
      metalness: 0.68,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.96, 0.036), frameMat);
    frame.castShadow = true;
    screenGroup.add(frame);

    // High-resolution self-illuminating drafting-paper AI Screen face (emissiveMap preserves dark ink)
    const activeMods = this.modulesByBlueprint[this.activeBlueprintId] || {};
    const { texture, cursorUv } = createAIScreenTexture(
      aiData,
      this.activeBlueprintId,
      activeMods,
      this.maxAnisotropy
    );
    this.aiScreenFaceMat = new THREE.MeshStandardMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 0.54,
      roughness: 0.32,
      metalness: 0.03,
    });
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(AI_SCREEN_FACE_W, AI_SCREEN_FACE_H),
      this.aiScreenFaceMat
    );
    face.position.z = 0.02;
    screenGroup.add(face);

    // Soft cool light cast by the screen onto the back wall and rear desk edge
    this.aiScreenLight = new THREE.PointLight("#dff4ff", 0.48, 2.3, 2.0);
    this.aiScreenLight.position.set(0, 0, 0.28);
    screenGroup.add(this.aiScreenLight);

    // 3D AR Optical Background Dimmer placed behind BlueprintSelector/ModuleSelector (z=-0.45)
    // and in front of the wall & AI screen (z=-0.986) so holograms pop cleanly without dimming
    this.arDimmerMat = new THREE.MeshBasicMaterial({
      color: "#050b0e",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.arDimmerMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 4.5), this.arDimmerMat);
    this.arDimmerMesh.position.set(0.12, 0.88, -0.45);
    this.arDimmerMesh.renderOrder = 2;
    this.arDimmerMesh.visible = false;
    this.group.add(this.arDimmerMesh);

    // Lightweight 3D blinking dark text cursor aligned with WORK DISCUSSION // ARIA white prompt
    this.aiCursorMat = new THREE.MeshBasicMaterial({
      color: "#0f2430",
      transparent: true,
      opacity: 0.95,
    });
    this.aiCursorMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.02), this.aiCursorMat);
    this.updateAICursorPosition(cursorUv);
    screenGroup.add(this.aiCursorMesh);

    // Clean diagonal-free rectangular hover borders for the 2 screen zones
    this.aiBlueprintBorderMat = new THREE.LineBasicMaterial({
      color: "#00c8ff",
      transparent: true,
      opacity: 0,
    });
    const blueprintBorder = createScreenRectOutline(0.99, 0.76, this.aiBlueprintBorderMat);
    blueprintBorder.position.set(-0.31, -0.03, 0.024);
    screenGroup.add(blueprintBorder);

    this.aiModulesBorderMat = new THREE.LineBasicMaterial({
      color: "#0b9e84",
      transparent: true,
      opacity: 0,
    });
    const modulesBorder = createScreenRectOutline(0.62, 0.43, this.aiModulesBorderMat);
    modulesBorder.position.set(0.505, 0.135, 0.024);
    screenGroup.add(modulesBorder);

    // Two distinct invisible raycast hitboxes on the AI screen surface
    const blueprintHit = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 0.94),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    blueprintHit.position.set(-0.33, 0, 0.026);
    blueprintHit.userData.interactable = {
      type: "ai-screen-blueprint",
      id: "ai-screen-blueprint",
      title: "ARIA CAD Viewport",
      subtitle: "Click to switch project",
    };
    screenGroup.add(blueprintHit);

    const modulesHit = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.94),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    modulesHit.position.set(0.53, 0, 0.026);
    modulesHit.userData.interactable = {
      type: "ai-screen-modules",
      id: "ai-screen-modules",
      title: "Module Configuration",
      subtitle: "Click to configure modules",
    };
    screenGroup.add(modulesHit);

    this.interactables.push(blueprintHit, modulesHit);
    this.group.add(screenGroup);
  }

  updateAICursorPosition(cursorUv) {
    if (!this.aiCursorMesh || !cursorUv) return;
    const localX = (cursorUv.u - 0.5) * AI_SCREEN_FACE_W;
    const localY = (0.5 - cursorUv.v) * AI_SCREEN_FACE_H;
    this.aiCursorMesh.position.set(localX, localY, 0.023);
  }

  setAIScreenHoverZone(zone) {
    this.aiHoverZone = zone;
  }

  setAIScreenModeOpen(mode) {
    if (mode === "blueprint" || mode === "modules") {
      this.aiScreenMode = mode;
    } else if (mode === true) {
      this.aiScreenMode = "blueprint";
    } else {
      this.aiScreenMode = null;
    }
  }

  setActiveBlueprint(blueprintId) {
    if (this.activeBlueprintId === blueprintId) return;
    this.activeBlueprintId = blueprintId;
    this.refreshAIScreenTexture();
  }

  setBlueprintModules(blueprintId, modules) {
    this.modulesByBlueprint[blueprintId] = { ...(modules || {}) };
    if (blueprintId === this.activeBlueprintId) {
      this.refreshAIScreenTexture();
    }
  }

  refreshAIScreenTexture() {
    if (!this.aiScreenFaceMat) return;
    const activeMods = this.modulesByBlueprint[this.activeBlueprintId] || {};
    const { texture, cursorUv } = createAIScreenTexture(
      this.aiData,
      this.activeBlueprintId,
      activeMods,
      this.maxAnisotropy
    );
    this.aiScreenFaceMat.map?.dispose();
    this.aiScreenFaceMat.map = texture;
    this.aiScreenFaceMat.emissiveMap = texture;
    this.aiScreenFaceMat.needsUpdate = true;
    this.updateAICursorPosition(cursorUv);
  }

  createContactActionMesh(region, actionMeta, accentColor) {
    const w = region.cw * CONTACT_FACE_W;
    const h = region.ch * CONTACT_FACE_H;
    const localX = (region.cx - 0.5) * CONTACT_FACE_W;
    const localY = (0.5 - region.cy) * CONTACT_FACE_H;

    const mat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(localX, localY, 0.0015);
    mesh.userData.docAction = actionMeta;
    return mesh;
  }

  buildContactStand(profile) {
    const standGroup = new THREE.Group();
    standGroup.position.set(0.86, 0, -0.44);
    standGroup.rotation.y = -0.36;

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(CONTACT_CARD_W, 0.024, 0.1),
      new THREE.MeshStandardMaterial({ color: "#222629", roughness: 0.4, metalness: 0.7 })
    );
    base.position.y = 0.012;
    base.castShadow = true;
    standGroup.add(base);

    const card = new THREE.Mesh(
      new THREE.BoxGeometry(CONTACT_CARD_W, CONTACT_CARD_H, 0.012),
      new THREE.MeshStandardMaterial({
        color: "#1a252a",
        roughness: 0.35,
        metalness: 0.2,
      })
    );
    card.position.set(0, 0.132, -0.012);
    card.rotation.x = -0.22;
    card.castShadow = true;
    standGroup.add(card);
    this.contactSurfaceMeshes.push(card);

    // Local frame aligned with the front display face of the Contact Stand
    this.contactFaceGroup = new THREE.Group();
    this.contactFaceGroup.position.set(0, 0.133, -0.004);
    this.contactFaceGroup.rotation.x = -0.22;
    standGroup.add(this.contactFaceGroup);

    this.contactFaceMat = new THREE.MeshStandardMaterial({
      map: createContactStandTexture(profile, {
        copied: false,
        anisotropy: this.maxAnisotropy,
      }),
      roughness: 0.32,
      metalness: 0.05,
      emissive: "#163d44",
      emissiveIntensity: 0.38,
    });
    const cardFace = new THREE.Mesh(
      new THREE.PlaneGeometry(CONTACT_FACE_W, CONTACT_FACE_H),
      this.contactFaceMat
    );
    this.contactFaceGroup.add(cardFace);
    this.contactSurfaceMeshes.push(cardFace);

    // Subtle AR lock outline when hovering Contact Stand in FREE_LOOK (matches Notebook)
    const contactBorder = new THREE.Mesh(
      new THREE.BoxGeometry(CONTACT_CARD_W + 0.014, CONTACT_CARD_H + 0.014, 0.004),
      new THREE.MeshBasicMaterial({
        color: "#4ef2ff",
        transparent: true,
        opacity: 0,
        wireframe: true,
      })
    );
    contactBorder.position.set(0, 0, 0.003);
    this.contactBorderGlowMat = contactBorder.material;
    this.contactFaceGroup.add(contactBorder);

    // Direct 3D clickable buttons aligned with the printed contact rows
    (profile.socials || []).forEach((item) => {
      const region = CONTACT_BTN_REGIONS[item.id];
      if (!region) return;
      const btn = this.createContactActionMesh(
        region,
        {
          id: `contact-${item.id}`,
          type: "contact-link",
          href: item.href,
          external: Boolean(item.external),
        },
        "#4ef2ff"
      );
      this.contactFaceGroup.add(btn);
      this.contactActionMeshes.push(btn);
    });

    const copyBtn = this.createContactActionMesh(
      CONTACT_BTN_REGIONS.copyEmail,
      {
        id: "contact-copy-email",
        type: "contact-copy-email",
        email: profile.email,
      },
      "#3ef0b4"
    );
    this.contactFaceGroup.add(copyBtn);
    this.contactActionMeshes.push(copyBtn);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.3, 0.18),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(0, 0.15, 0);
    standGroup.add(hit);

    const meta = {
      type: "contact",
      id: "contact",
      title: "Contact & Socials",
      subtitle: "Email, GitHub, LinkedIn",
    };
    tagInteractable(standGroup, meta);
    this.interactables.push(hit);
    this.group.add(standGroup);
  }

  getContactViewPose() {
    this.group.updateMatrixWorld(true);
    const center = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    this.contactFaceGroup.getWorldPosition(center);
    this.contactFaceGroup.getWorldQuaternion(quat);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
    const cameraPos = center.clone().addScaledVector(normal, 0.36);
    return { cameraPos, lookAt: center };
  }

  getContactActionMeshes() {
    return this.contactActionMeshes;
  }

  getContactSurfaceMeshes() {
    return this.contactSurfaceMeshes;
  }

  setHoveredContactAction(actionId) {
    this.hoveredContactActionId = actionId;
  }

  setContactHovered(hovered) {
    this.isContactHovered = hovered;
  }

  setContactOpen(open) {
    this.isContactOpen = open;
  }

  refreshContactTexture(copied = this.contactCopied) {
    this.contactCopied = copied;
    if (!this.contactFaceMat) return;
    const nextTex = createContactStandTexture(this.profile, {
      copied,
      anisotropy: this.maxAnisotropy,
    });
    this.contactFaceMat.map?.dispose();
    this.contactFaceMat.map = nextTex;
    this.contactFaceMat.needsUpdate = true;
  }

  flashContactCopied() {
    if (this.copyTimer) clearTimeout(this.copyTimer);
    this.refreshContactTexture(true);
    this.copyTimer = setTimeout(() => {
      this.refreshContactTexture(false);
    }, 2000);
  }

  dispose() {
    if (this.copyTimer) clearTimeout(this.copyTimer);
    if (this.posterTexture) {
      this.posterTexture.dispose();
      this.posterTexture = null;
    }
  }

  buildDecorProps() {
    // 1. Ceramic coffee mug (cozy studio detail)
    const mugGroup = new THREE.Group();
    mugGroup.position.set(0.98, 0, 0.12);

    const mugMat = new THREE.MeshStandardMaterial({ color: "#d8cfc2", roughness: 0.35 });
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.105, 22), mugMat);
    mug.position.y = 0.0525;
    mug.castShadow = true;
    mug.receiveShadow = true;
    mugGroup.add(mug);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 10, 18, Math.PI), mugMat);
    handle.position.set(0.048, 0.055, 0);
    handle.rotation.z = -Math.PI / 2;
    mugGroup.add(handle);

    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 20),
      new THREE.MeshStandardMaterial({ color: "#321f14", roughness: 0.15, metalness: 0.1 })
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.095;
    mugGroup.add(coffee);

    this.group.add(mugGroup);

    // 2. Potted mini succulent near the left back corner
    const plantGroup = new THREE.Group();
    plantGroup.position.set(-1.32, 0, -0.06);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.062, 0.115, 20),
      new THREE.MeshStandardMaterial({ color: "#c27d5a", roughness: 0.85 })
    );
    pot.position.y = 0.0575;
    pot.castShadow = true;
    pot.receiveShadow = true;
    plantGroup.add(pot);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.015, 16),
      new THREE.MeshStandardMaterial({ color: "#2d2219", roughness: 0.95 })
    );
    soil.position.y = 0.11;
    plantGroup.add(soil);

    const leafMat = new THREE.MeshStandardMaterial({ color: "#4e805a", roughness: 0.72 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.105, 6), leafMat);
      blade.position.set(Math.cos(a) * 0.032, 0.15, Math.sin(a) * 0.032);
      blade.rotation.z = -Math.cos(a) * 0.62;
      blade.rotation.x = Math.sin(a) * 0.62;
      blade.castShadow = true;
      plantGroup.add(blade);
    }
    this.group.add(plantGroup);

    // 3. Miniature ESP32 DevKit PCB on right edge (Embedded Student touch)
    const pcbGroup = new THREE.Group();
    pcbGroup.position.set(0.92, 0.008, -0.1);
    pcbGroup.rotation.y = 0.34;

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.012, 0.22),
      new THREE.MeshStandardMaterial({
        map: createEsp32PcbTexture(),
        roughness: 0.45,
        metalness: 0.25,
      })
    );
    pcb.castShadow = true;
    pcbGroup.add(pcb);

    // Tiny status LED on ESP32 board
    this.pcbLedMat = new THREE.MeshBasicMaterial({ color: "#3ef0b4" });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.012), this.pcbLedMat);
    led.position.set(-0.022, 0.01, 0.075);
    pcbGroup.add(led);

    const pcbHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.08, 0.28),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pcbHit.position.y = 0.03;
    pcbGroup.add(pcbHit);

    const pcbMeta = {
      type: "info",
      id: "esp32",
      title: "ESP32-WROOM DevKit",
      subtitle: "Embedded & IoT Prototyping Lab",
    };
    tagInteractable(pcbGroup, pcbMeta);
    this.interactables.push(pcbHit);
    this.group.add(pcbGroup);
  }

  setLampOn(on) {
    this.lampOn = on;
    this.lampIntensityTarget = on ? 1 : 0;
  }

  update(dt, elapsed) {
    const k = 1 - Math.exp(-8 * dt);
    this.lampFactor += (this.lampIntensityTarget - this.lampFactor) * k;

    this.lampSpot.intensity = 4.6 * this.lampFactor;
    this.lampFill.intensity = 1.15 * this.lampFactor;
    this.bulbMat.emissiveIntensity = 0.1 + 2.1 * this.lampFactor;

    // Gentle heartbeat pulse on the tiny ESP32 LED
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.2);
    this.pcbLedMat.color.setHSL(0.45, 0.9, 0.35 + pulse * 0.3);

    // Smooth hover highlight on direct 3D Contact Stand buttons
    const btnK = 1 - Math.exp(-14 * dt);
    this.contactActionMeshes.forEach((btn) => {
      const targetOp = btn.userData.docAction?.id === this.hoveredContactActionId ? 0.18 : 0;
      btn.material.opacity += (targetOp - btn.material.opacity) * btnK;
    });

    // Smooth AR wireframe border glow when hovering Contact Stand in FREE_LOOK
    if (this.contactBorderGlowMat) {
      const targetBorderGlow = this.isContactHovered && !this.isContactOpen ? 0.55 : 0;
      this.contactBorderGlowMat.opacity +=
        (targetBorderGlow - this.contactBorderGlowMat.opacity) * k;
    }

    // Clean diagonal-free AR hover borders on the 2 AI Screen zones
    if (this.aiBlueprintBorderMat) {
      const targetBpGlow = !this.aiScreenMode && this.aiHoverZone === "blueprint" ? 0.85 : 0;
      this.aiBlueprintBorderMat.opacity += (targetBpGlow - this.aiBlueprintBorderMat.opacity) * k;
    }
    if (this.aiModulesBorderMat) {
      const targetModGlow = !this.aiScreenMode && this.aiHoverZone === "modules" ? 0.9 : 0;
      this.aiModulesBorderMat.opacity += (targetModGlow - this.aiModulesBorderMat.opacity) * k;
    }

    // Smooth optical background dimming & screen brightness ducking in hologram select modes
    const dimK = 1 - Math.exp(-7 * dt);
    let targetDim = 0;
    let targetEmissive = 0.54;
    let targetColor = this.aiColorBright;
    let targetBackGlow = 0.42;
    let targetBezelRim = 0.2;
    let targetLight = 0.48;

    if (this.aiScreenMode === "blueprint") {
      targetDim = 0.48;
      targetEmissive = 0.16;
      targetColor = this.aiColorDimBlueprint;
      targetBackGlow = 0.12;
      targetBezelRim = 0.06;
      targetLight = 0.15;
    } else if (this.aiScreenMode === "modules") {
      targetDim = 0.34;
      targetEmissive = 0.24;
      targetColor = this.aiColorDimModules;
      targetBackGlow = 0.16;
      targetBezelRim = 0.08;
      targetLight = 0.2;
    }

    if (this.arDimmerMat && this.arDimmerMesh) {
      this.arDimmerMat.opacity += (targetDim - this.arDimmerMat.opacity) * dimK;
      this.arDimmerMesh.visible = this.arDimmerMat.opacity > 0.004;
    }
    if (this.aiScreenFaceMat) {
      this.aiScreenFaceMat.emissiveIntensity +=
        (targetEmissive - this.aiScreenFaceMat.emissiveIntensity) * dimK;
      this.aiScreenFaceMat.color.lerp(targetColor, dimK);
    }
    if (this.aiBackGlowMat) {
      this.aiBackGlowMat.opacity += (targetBackGlow - this.aiBackGlowMat.opacity) * dimK;
    }
    if (this.aiBezelRimMat) {
      this.aiBezelRimMat.opacity += (targetBezelRim - this.aiBezelRimMat.opacity) * dimK;
    }
    if (this.aiScreenLight) {
      this.aiScreenLight.intensity += (targetLight - this.aiScreenLight.intensity) * dimK;
    }

    // Crisp 530ms terminal blink on the WORK DISCUSSION // ARIA text cursor
    if (this.aiCursorMat) {
      const blinkOn = Math.floor(elapsed / 0.53) % 2 === 0;
      this.aiCursorMat.opacity = blinkOn ? 0.95 : 0;
    }
  }
}
