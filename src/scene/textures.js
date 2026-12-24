/**
 * Procedural CanvasTexture generators for the 3D AR Desk scene.
 * Renders crisp high-resolution diegetic content directly onto 3D surfaces:
 * - Warm wood desk, matte plaster corner walls, stitched desk mat
 * - Hardcover journal cover & full About Me / Education 3D pages (1024x1360)
 * - Project folder covers, staggered tabs & full visual/dossier spreads (1024x1280)
 */

import * as THREE from "three";

const makeCanvas = (w, h) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d") };
};

const toTexture = (canvas, { repeatX = 1, repeatY = 1, anisotropy = 8 } = {}) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
  }
  texture.needsUpdate = true;
  return texture;
};

// Deterministic pseudo-random helper so procedural grain stays consistent.
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
};

const wrapText = (ctx, text, x, y, maxWidth, lineHeight, maxLines = 20) => {
  const words = String(text || "").split(/\s+/);
  let line = "";
  let curY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines) return curY;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
};

/**
 * Normalized [0..1] interactive button coordinates on the right project dossier page
 * (1024 x 1280). Used both to draw the CTA button on the canvas AND to place an exact
 * 3D raycast hitbox on the book surface.
 */
export const FOLDER_BTN_REGIONS = {
  openUrl: { cx: 0.44, cy: 0.725, cw: 0.72, ch: 0.072 },
};

/**
 * Normalized [0..1] interactive button coordinates on the 3D Contact Stand display
 * (1200 x 800). Used both to draw the rows/buttons and to place exact 3D hitboxes.
 */
export const CONTACT_BTN_REGIONS = {
  email: { cx: 0.5, cy: 0.35, cw: 0.8933, ch: 0.14 },
  github: { cx: 0.5, cy: 0.5175, cw: 0.8933, ch: 0.14 },
  linkedin: { cx: 0.5, cy: 0.685, cw: 0.8933, ch: 0.14 },
  copyEmail: { cx: 0.5, cy: 0.8575, cw: 0.8933, ch: 0.115 },
};

export function createWoodTexture({
  base = "#6f4b32",
  dark = "#4e3320",
  light = "#8b6244",
  repeatX = 2,
  repeatY = 1,
} = {}) {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  const planks = 4;
  const plankH = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const toneShift = (hash(p + 1) - 0.5) * 0.14;
    ctx.fillStyle =
      toneShift > 0 ? `rgba(255, 224, 190, ${toneShift})` : `rgba(25, 12, 4, ${-toneShift})`;
    ctx.fillRect(0, y0, 512, plankH);

    for (let i = 0; i < 65; i++) {
      const y = y0 + hash(p * 100 + i) * plankH;
      const alpha = 0.08 + hash(p * 200 + i) * 0.16;
      ctx.strokeStyle = i % 2 === 0 ? dark : light;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 0.8 + hash(p * 300 + i) * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 32; x <= 512; x += 32) {
        const wave = Math.sin(x * 0.015 + p * 2.1 + i * 0.4) * (2.5 + hash(i) * 3.5);
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }

    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = "#2b1a10";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(512, y0);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeatX, repeatY, anisotropy: 4 });
}

export function createWallTexture({
  base = "#342f2c",
  warm = "#3f3833",
  cool = "#292523",
} = {}) {
  const { canvas, ctx } = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, warm);
  grad.addColorStop(0.65, base);
  grad.addColorStop(1, cool);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const x = hash(i * 1.3) * 512;
    const y = hash(i * 2.7) * 512;
    const r = 0.8 + hash(i * 4.1) * 2.4;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,244,230,0.025)" : "rgba(10,8,7,0.035)";
    ctx.fillRect(x, y, r, r);
  }
  return toTexture(canvas, { repeatX: 2, repeatY: 1.5, anisotropy: 4 });
}

export function createDeskMatTexture() {
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.fillStyle = "#1c262a";
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = "rgba(255,255,255,0.018)";
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 6) {
    ctx.fillRect(x, 0, 1, 256);
  }

  ctx.strokeStyle = "rgba(116, 200, 192, 0.28)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(12, 12, 488, 232);
  ctx.setLineDash([]);

  ctx.strokeStyle = "rgba(130, 224, 215, 0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(246, 128);
  ctx.lineTo(266, 128);
  ctx.moveTo(256, 118);
  ctx.lineTo(256, 138);
  ctx.stroke();

  return toTexture(canvas, { anisotropy: 4 });
}

export function createNotebookCoverTexture(name = "Nguyen Cong Vu", anisotropy = 8) {
  const { canvas, ctx } = makeCanvas(768, 1020);

  const grad = ctx.createLinearGradient(0, 0, 768, 1020);
  grad.addColorStop(0, "#5c3926");
  grad.addColorStop(0.5, "#4c2f20");
  grad.addColorStop(1, "#3b2317");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 1020);

  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,220,180,0.03)" : "rgba(0,0,0,0.06)";
    ctx.fillRect(hash(i * 3.1) * 768, hash(i * 5.7) * 1020, 2.5, 2.5);
  }

  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fillRect(0, 0, 38, 1020);
  ctx.strokeStyle = "rgba(218, 179, 112, 0.38)";
  ctx.lineWidth = 3;
  ctx.strokeRect(62, 54, 650, 912);

  ctx.strokeStyle = "#dab370";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(390, 348, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(390, 280);
  ctx.lineTo(390, 416);
  ctx.moveTo(322, 348);
  ctx.lineTo(458, 348);
  ctx.stroke();

  ctx.fillStyle = "#e8c88a";
  ctx.textAlign = "center";
  ctx.font = "600 66px Lora, Georgia, serif";
  ctx.fillText("JOURNAL", 390, 516);

  ctx.fillStyle = "rgba(232, 200, 138, 0.85)";
  ctx.font = "500 28px 'JetBrains Mono', monospace";
  ctx.fillText("ABOUT & EDUCATION", 390, 576);

  ctx.strokeStyle = "rgba(232, 200, 138, 0.42)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, 618);
  ctx.lineTo(560, 618);
  ctx.stroke();

  ctx.fillStyle = "rgba(232, 200, 138, 0.82)";
  ctx.font = "500 36px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(name, 390, 846);

  ctx.fillStyle = "rgba(232, 200, 138, 0.55)";
  ctx.font = "400 22px 'JetBrains Mono', monospace";
  ctx.fillText("CLICK TO OPEN", 390, 902);

  return toTexture(canvas, { anisotropy });
}

/**
 * High-resolution diegetic 3D Notebook page (1024 x 1360).
 * Left page: About Me, skills chips, Einstein quote.
 * Right page: Education (HCMUT) & Creations list.
 */
export function createNotebookPageTexture(side = "left", { about, education, profile }, anisotropy = 16) {
  const W = 1024;
  const H = 1360;
  const { canvas, ctx } = makeCanvas(W, H);

  // Warm cream paper with realistic binding gutter shadow
  const grad = ctx.createLinearGradient(side === "left" ? W : 0, 0, side === "left" ? 0 : W, 0);
  grad.addColorStop(0, "#ded1b5");
  grad.addColorStop(0.08, "#f2e9d4");
  grad.addColorStop(0.25, "#f7f1e2");
  grad.addColorStop(1, "#f9f4e7");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle ruled notebook lines
  ctx.strokeStyle = "rgba(105, 132, 140, 0.14)";
  ctx.lineWidth = 1.5;
  for (let y = 218; y < H - 80; y += 44) {
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(W - 64, y);
    ctx.stroke();
  }

  const padX = side === "left" ? 72 : 84;
  const maxW = W - padX - (side === "left" ? 84 : 72);

  // Top metadata row
  ctx.fillStyle = "#5f7572";
  ctx.font = "600 21px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText(side === "left" ? "01 // ABOUT ME" : "02 // EDUCATION", padX, 74);

  ctx.textAlign = "right";
  ctx.fillText(side === "left" ? profile.name.toUpperCase() : "HCMUT", padX + maxW, 74);
  ctx.textAlign = "left";

  // Page Title
  ctx.fillStyle = "#291c13";
  ctx.font = "700 62px Lora, Georgia, serif";
  ctx.fillText(side === "left" ? about.heading : education.heading, padX, 148);

  ctx.fillStyle = "#625144";
  ctx.font = "500 26px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(
    side === "left" ? about.subheading : "Academic Background & Research Focus",
    padX,
    188
  );

  // Teal accent bar
  ctx.fillStyle = "#226f6d";
  ctx.fillRect(padX, 208, 118, 6);

  if (side === "left") {
    // Description & Passion paragraphs
    ctx.fillStyle = "#2b2018";
    ctx.font = "400 27px 'Be Vietnam Pro', sans-serif";
    let y = wrapText(ctx, about.description, padX, 266, maxW, 41, 6);
    y = wrapText(ctx, about.passion, padX, y + 18, maxW, 41, 5);

    // Skills heading
    y += 28;
    ctx.fillStyle = "#226f6d";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    ctx.fillText("SKILLS & TECHNOLOGIES", padX, y);
    y += 24;

    // Skill badge chips
    let cx = padX;
    let cy = y;
    const chipH = 48;
    const gapX = 14;
    const gapY = 14;
    ctx.font = "600 22px 'JetBrains Mono', monospace";

    about.skills.forEach((skill) => {
      const tw = ctx.measureText(skill).width;
      const cw = tw + 34;
      if (cx + cw > padX + maxW) {
        cx = padX;
        cy += chipH + gapY;
      }
      drawRoundedRect(ctx, cx, cy, cw, chipH, 10);
      ctx.fillStyle = "rgba(34, 111, 109, 0.13)";
      ctx.fill();
      ctx.strokeStyle = "rgba(34, 111, 109, 0.42)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#184a49";
      ctx.fillText(skill, cx + 17, cy + 31);
      cx += cw + gapX;
    });

    // Quote block at bottom
    const qTop = Math.max(cy + chipH + 40, 930);
    const qHeight = 290;
    drawRoundedRect(ctx, padX, qTop, maxW, qHeight, 10);
    ctx.fillStyle = "rgba(179, 139, 82, 0.12)";
    ctx.fill();
    ctx.fillStyle = "#b38b52";
    ctx.fillRect(padX, qTop, 8, qHeight);

    ctx.fillStyle = "#463527";
    ctx.font = "italic 500 25px Lora, Georgia, serif";
    const qEnd = wrapText(ctx, `“${about.quote}”`, padX + 28, qTop + 48, maxW - 52, 38, 6);

    ctx.fillStyle = "#7a5e44";
    ctx.font = "600 21px 'JetBrains Mono', monospace";
    ctx.fillText(`— ${about.quoteAuthor}`, padX + 28, Math.min(qEnd + 16, qTop + qHeight - 24));
  } else {
    // Education Card (balanced full-page layout after moving Creations to Project Book)
    let y = 264;
    education.entries.forEach((entry) => {
      const cardH = 660;
      drawRoundedRect(ctx, padX, y, maxW, cardH, 16);
      ctx.fillStyle = "rgba(255, 255, 255, 0.64)";
      ctx.fill();
      ctx.strokeStyle = "rgba(72, 52, 34, 0.22)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Status pill
      ctx.font = "600 20px 'JetBrains Mono', monospace";
      const badgeW = ctx.measureText(entry.status).width + 34;
      drawRoundedRect(ctx, padX + 28, y + 30, badgeW, 38, 19);
      ctx.fillStyle = "rgba(34, 111, 109, 0.16)";
      ctx.fill();
      ctx.fillStyle = "#195e5c";
      ctx.fillText(entry.status, padX + 45, y + 56);

      ctx.fillStyle = "#6b594b";
      ctx.textAlign = "right";
      ctx.fillText(entry.period, padX + maxW - 28, y + 56);
      ctx.textAlign = "left";

      // School name
      ctx.fillStyle = "#231810";
      ctx.font = "700 36px Lora, Georgia, serif";
      let ey = wrapText(ctx, entry.school, padX + 28, y + 124, maxW - 56, 46, 2);

      ctx.fillStyle = "#5f4e41";
      ctx.font = "500 24px 'Be Vietnam Pro', sans-serif";
      ctx.fillText(entry.vietnameseName, padX + 28, ey + 12);

      ctx.fillStyle = "#226f6d";
      ctx.font = "700 26px 'Be Vietnam Pro', sans-serif";
      ctx.fillText(entry.degree, padX + 28, ey + 58);

      // Subtle card divider
      ctx.strokeStyle = "rgba(72, 52, 34, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX + 28, ey + 86);
      ctx.lineTo(padX + maxW - 28, ey + 86);
      ctx.stroke();

      // Focus bullet points
      let by = ey + 132;
      ctx.font = "400 25px 'Be Vietnam Pro', sans-serif";
      entry.focus.forEach((item) => {
        ctx.fillStyle = "#226f6d";
        ctx.beginPath();
        ctx.arc(padX + 38, by - 8, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#2c2119";
        by = wrapText(ctx, item, padX + 58, by, maxW - 88, 36, 2) + 22;
      });

      y += cardH + 46;
    });
  }

  // Page footer number
  ctx.fillStyle = "rgba(62, 48, 38, 0.5)";
  ctx.font = "600 22px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText(side === "left" ? "— 01 —" : "— 02 —", W / 2, H - 36);

  return toTexture(canvas, { anisotropy });
}

/**
 * Hardcover front cover texture for the unified Project Book (768 x 1020).
 * Combines all projects into a single studio portfolio compendium.
 */
export function createProjectBookCoverTexture(projects = [], anisotropy = 8) {
  const W = 768;
  const H = 1020;
  const { canvas, ctx } = makeCanvas(W, H);

  // Deep slate-teal studio binder finish
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#1c383e");
  grad.addColorStop(0.55, "#152b30");
  grad.addColorStop(1, "#0f1e22");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle woven linen grain
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(180,245,250,0.025)" : "rgba(0,0,0,0.06)";
    ctx.fillRect(hash(i * 4.3) * W, hash(i * 6.9) * H, 2.5, 2.5);
  }

  // Spine binding shadow & cyan accent stripe on left edge
  ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
  ctx.fillRect(0, 0, 42, H);
  ctx.fillStyle = "#4ef2ff";
  ctx.fillRect(42, 0, 7, H);

  // Outer technical border frame
  ctx.strokeStyle = "rgba(78, 242, 255, 0.32)";
  ctx.lineWidth = 3;
  ctx.strokeRect(78, 58, W - 122, H - 116);

  // Top label plate
  ctx.fillStyle = "#4ef2ff";
  ctx.font = "600 22px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText(`PORTFOLIO // ${String(projects.length).padStart(2, "0")} ENTRIES`, 114, 134);

  // Main title
  ctx.fillStyle = "#f1f8f9";
  ctx.font = "700 66px 'Space Grotesk', sans-serif";
  ctx.fillText("PROJECT", 114, 240);
  ctx.fillText("DOSSIER", 114, 314);

  ctx.fillStyle = "#3ef0b4";
  ctx.fillRect(114, 348, 128, 6);

  ctx.fillStyle = "rgba(216, 238, 240, 0.78)";
  ctx.font = "400 24px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("Software, Embedded & IoT Portfolio", 114, 404);

  // Embedded project index plate
  const listTop = 452;
  const rowH = 64;
  drawRoundedRect(ctx, 114, listTop, W - 194, projects.length * rowH + 24, 14);
  ctx.fillStyle = "rgba(8, 18, 21, 0.42)";
  ctx.fill();
  ctx.strokeStyle = "rgba(78, 242, 255, 0.22)";
  ctx.lineWidth = 2;
  ctx.stroke();

  projects.forEach((p, idx) => {
    const ry = listTop + 20 + idx * rowH;
    ctx.fillStyle = p.accentColor || "#4ef2ff";
    ctx.fillRect(142, ry + 6, 8, 32);

    ctx.fillStyle = "rgba(182, 224, 228, 0.72)";
    ctx.font = "600 16px 'JetBrains Mono', monospace";
    ctx.fillText(p.code, 168, ry + 18);

    ctx.fillStyle = "#eef7f8";
    ctx.font = "700 24px 'Space Grotesk', sans-serif";
    ctx.fillText(p.tab, 168, ry + 44);

    if (idx < projects.length - 1) {
      ctx.strokeStyle = "rgba(78, 242, 255, 0.1)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(142, ry + 56);
      ctx.lineTo(W - 108, ry + 56);
      ctx.stroke();
    }
  });

  // Footer prompt
  ctx.fillStyle = "rgba(78, 242, 255, 0.72)";
  ctx.font = "600 22px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText("CLICK TO OPEN • DRAG TO FLIP", (78 + (W - 44)) / 2, 912);

  return toTexture(canvas, { anisotropy });
}

export function createFolderCoverTexture(project, anisotropy = 8) {
  const { canvas, ctx } = makeCanvas(512, 640);
  ctx.fillStyle = project.folderColor;
  ctx.fillRect(0, 0, 512, 640);

  const grad = ctx.createLinearGradient(0, 0, 512, 640);
  grad.addColorStop(0, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(0,0,0,0.24)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 640);

  ctx.fillStyle = project.accentColor;
  ctx.fillRect(0, 0, 18, 640);

  ctx.fillStyle = "#f4efe2";
  ctx.fillRect(58, 72, 392, 190);
  ctx.strokeStyle = "rgba(30, 30, 30, 0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(58, 72, 392, 190);

  ctx.fillStyle = "#2b4248";
  ctx.font = "600 20px 'JetBrains Mono', monospace";
  ctx.fillText(project.code, 84, 118);

  ctx.fillStyle = "#1b2428";
  ctx.font = "700 34px 'Space Grotesk', sans-serif";
  ctx.fillText(project.tab, 84, 168);

  ctx.fillStyle = "#566368";
  ctx.font = "400 18px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(project.tags.slice(0, 2).join(" • "), 84, 214);

  return toTexture(canvas, { anisotropy });
}

export function createFolderTabTexture(code, tab, accentColor, options = {}) {
  const { side = "front", anisotropy = 16 } =
    typeof options === "number" ? { anisotropy: options } : options;

  const W = 128;
  const H = 384;
  const { canvas, ctx } = makeCanvas(W, H);

  // Cream cardstock background
  ctx.fillStyle = "#f4efe2";
  ctx.fillRect(0, 0, W, H);

  // Subtle paper border
  ctx.strokeStyle = "rgba(31, 42, 46, 0.14)";
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

  const isBack = side === "back";
  const barW = 20;

  // Accent bar along outer edge & subtle crease shade along spine/page seam
  ctx.fillStyle = accentColor;
  ctx.fillRect(isBack ? 0 : W - barW, 0, barW, H);

  ctx.fillStyle = "rgba(25, 34, 38, 0.12)";
  ctx.fillRect(isBack ? W - 4 : 0, 0, 4, H);

  // Vertical rotated text: front reads top-to-bottom (+90°), back reads bottom-to-top (-90°)
  ctx.save();
  if (isBack) {
    ctx.translate(74, H / 2);
    ctx.rotate(-Math.PI / 2);
  } else {
    ctx.translate(54, H / 2);
    ctx.rotate(Math.PI / 2);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#182327";
  ctx.font = "700 32px 'Space Grotesk', sans-serif";
  ctx.fillText(tab, 0, -10, H - 36);

  ctx.fillStyle = "#4d6469";
  ctx.font = "600 18px 'JetBrains Mono', monospace";
  ctx.fillText(code, 0, 24, H - 36);

  ctx.restore();

  return toTexture(canvas, { anisotropy });
}

/**
 * High-resolution left inside page of an opened project folder (1024 x 1280):
 * displays real banner image, dossier code, index, and technology tags.
 */
export function createFolderInsideLeftTexture(
  project,
  bannerImg = null,
  index = 0,
  total = 4,
  anisotropy = 16
) {
  const W = 1024;
  const H = 1280;
  const { canvas, ctx } = makeCanvas(W, H);

  const isCreations = project.kind === "creations";
  if (isCreations) {
    // Warm cream paper background matching the right dossier page (spine shadow on right edge)
    const paperGrad = ctx.createLinearGradient(0, 0, W, 0);
    paperGrad.addColorStop(0, "#f9f3e7");
    paperGrad.addColorStop(0.92, "#f4ede0");
    paperGrad.addColorStop(1, "#e5dac2");
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, W, H);

    const padX = 68;
    const maxW = W - padX - 82;

    // Subtle horizontal dossier lines
    ctx.strokeStyle = "rgba(80, 100, 105, 0.11)";
    ctx.lineWidth = 1.5;
    for (let ly = 330; ly < 860; ly += 46) {
      ctx.beginPath();
      ctx.moveTo(padX, ly);
      ctx.lineTo(padX + maxW, ly);
      ctx.stroke();
    }

    // Accent bar & eyebrow
    ctx.fillStyle = project.folderColor;
    ctx.fillRect(padX, 68, 128, 9);

    ctx.fillStyle = "#526669";
    ctx.font = "700 24px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(`LAB ARCHIVE • ${project.code}`, padX, 126);

    // Section Full Title
    ctx.fillStyle = "#1c2427";
    ctx.font = "700 52px 'Be Vietnam Pro', sans-serif";
    let y = wrapText(ctx, project.title, padX, 206, maxW, 66, 3);

    // Divider
    ctx.strokeStyle = "rgba(44, 33, 25, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y + 14);
    ctx.lineTo(padX + maxW, y + 14);
    ctx.stroke();

    // Intro description
    ctx.fillStyle = "#4b3f35";
    ctx.font = "400 28px 'Be Vietnam Pro', sans-serif";
    y = wrapText(ctx, project.description, padX, y + 66, maxW, 42, 4);

    // Numbered creations & experiments list
    y += 32;
    ctx.fillStyle = "#226f6d";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    ctx.fillText("HIGHLIGHTED EXPERIMENTS", padX, y);
    y += 32;

    (project.items || []).forEach((item, i) => {
      const cardH = 104;
      drawRoundedRect(ctx, padX, y, maxW, cardH, 14);
      ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
      ctx.fill();
      ctx.strokeStyle = "rgba(44, 33, 25, 0.16)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Index pill
      drawRoundedRect(ctx, padX + 20, y + 26, 62, 52, 10);
      ctx.fillStyle = "rgba(34, 111, 109, 0.14)";
      ctx.fill();
      ctx.fillStyle = "#195e5c";
      ctx.font = "700 24px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1).padStart(2, "0"), padX + 51, y + 60);
      ctx.textAlign = "left";

      // Item text
      ctx.fillStyle = "#241b14";
      ctx.font = "500 27px 'Be Vietnam Pro', sans-serif";
      const textWidth = ctx.measureText(item).width;
      const textMaxW = maxW - 124;
      const textStartY = textWidth > textMaxW ? y + 44 : y + 61;
      wrapText(ctx, item, padX + 102, textStartY, textMaxW, 34, 2);

      y += cardH + 18;
    });

    // Bottom separator
    ctx.strokeStyle = "rgba(44, 33, 25, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, 1086);
    ctx.lineTo(padX + maxW, 1086);
    ctx.stroke();

    // Page index & drag-to-flip hint
    const hasPrev = index > 0;
    const hasNext = index < total - 1;

    ctx.fillStyle = "#4b5e62";
    ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(
      `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
      padX,
      1156
    );

    ctx.fillStyle = "rgba(56, 74, 78, 0.72)";
    ctx.font = "500 22px 'Be Vietnam Pro', sans-serif";
    ctx.textAlign = "right";
    const flipHint =
      hasPrev && hasNext
        ? "◀ Drag to flip pages ▶"
        : hasNext
        ? "Drag left for next page ▶"
        : hasPrev
        ? "◀ Drag right for previous page"
        : "";
    if (flipHint) {
      ctx.fillText(flipHint, padX + maxW, 1156);
    }
    ctx.textAlign = "left";

    return toTexture(canvas, { anisotropy });
  }

  // Deep slate-teal studio dossier backing
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#152024");
  grad.addColorStop(1, "#1c2a30");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle blueprint grid
  ctx.strokeStyle = "rgba(78, 242, 255, 0.05)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Header metadata
  ctx.fillStyle = project.accentColor;
  ctx.font = "700 28px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText(`${project.code} // VISUAL BRIEF`, 68, 96);

  ctx.fillStyle = "rgba(210, 236, 240, 0.72)";
  ctx.textAlign = "right";
  ctx.fillText(
    `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
    W - 68,
    96
  );
  ctx.textAlign = "left";

  // Banner frame
  const bx = 68;
  const by = 148;
  const bw = W - 136;
  const bh = 620;

  ctx.save();
  drawRoundedRect(ctx, bx, by, bw, bh, 18);
  ctx.clip();
  ctx.fillStyle = "#0e1518";
  ctx.fillRect(bx, by, bw, bh);

  if (bannerImg && bannerImg.complete && bannerImg.naturalWidth > 0) {
    const scale = Math.max(bw / bannerImg.naturalWidth, bh / bannerImg.naturalHeight);
    const sw = bw / scale;
    const sh = bh / scale;
    const sx = (bannerImg.naturalWidth - sw) / 2;
    const sy = (bannerImg.naturalHeight - sh) / 2;
    ctx.drawImage(bannerImg, sx, sy, sw, sh, bx, by, bw, bh);
  } else {
    ctx.fillStyle = project.folderColor;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#f4efe2";
    ctx.font = "700 54px 'Space Grotesk', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(project.tab, W / 2, by + bh / 2 + 16);
    ctx.textAlign = "left";
  }
  ctx.restore();

  // Banner accent border
  drawRoundedRect(ctx, bx, by, bw, bh, 18);
  ctx.strokeStyle = project.accentColor;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Tags section
  ctx.fillStyle = "rgba(208, 232, 236, 0.65)";
  ctx.font = "600 22px 'JetBrains Mono', monospace";
  ctx.fillText("TAGS & DOMAIN", 68, 842);

  let tx = 68;
  let ty = 874;
  ctx.font = "600 24px 'JetBrains Mono', monospace";
  project.tags.forEach((tag) => {
    const tw = ctx.measureText(tag).width + 40;
    if (tx + tw > W - 68) {
      tx = 68;
      ty += 64;
    }
    drawRoundedRect(ctx, tx, ty, tw, 50, 10);
    ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
    ctx.fill();
    ctx.strokeStyle = project.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#eef9fa";
    ctx.fillText(tag, tx + 20, ty + 33);
    tx += tw + 16;
  });

  // Short summary footer card
  const sumY = 1042;
  drawRoundedRect(ctx, 68, sumY, bw, 156, 14);
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  ctx.fill();
  ctx.strokeStyle = "rgba(78, 242, 255, 0.22)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "rgba(230, 244, 246, 0.88)";
  ctx.font = "500 26px 'Be Vietnam Pro', sans-serif";
  wrapText(ctx, project.shortSummary, 96, sumY + 56, bw - 56, 40, 3);

  return toTexture(canvas, { anisotropy });
}

/**
 * High-resolution right inside page of an opened project folder (1024 x 1280):
 * displays full title, description, clickable CTA button, and Prev/Next buttons.
 */
export function createFolderInsideRightTexture(project, index = 0, total = 4, anisotropy = 16) {
  const W = 1024;
  const H = 1280;
  const { canvas, ctx } = makeCanvas(W, H);

  // Warm dossier cream paper
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "#e5dac2");
  grad.addColorStop(0.08, "#f4ede0");
  grad.addColorStop(1, "#f9f3e7");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const isCreations = project.kind === "creations";
  if (isCreations) {
    const quoteRaw =
      project.quote || "Any sufficiently advanced technology is indistinguishable from magic.";
    const quoteText = `“${quoteRaw}”`;
    const quoteAuthor = project.quoteAuthor || "Arthur C. Clarke";

    ctx.font = "600 54px 'Caveat', cursive";
    const maxQuoteW = W - 184;
    const lineHeight = 68;
    const words = quoteText.split(/\s+/);
    const lines = [];
    let curLine = "";
    for (let i = 0; i < words.length; i++) {
      const testLine = curLine ? `${curLine} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxQuoteW && curLine) {
        lines.push(curLine);
        curLine = words[i];
      } else {
        curLine = testLine;
      }
    }
    if (curLine) lines.push(curLine);

    const authorGap = 28;
    const authorHeight = 44;
    const totalBlockH = lines.length * lineHeight + authorGap + authorHeight;
    const firstBaselineY = H / 2 - totalBlockH / 2 + 44;

    ctx.textAlign = "center";
    ctx.fillStyle = "#2c221b";
    ctx.font = "600 54px 'Caveat', cursive";
    lines.forEach((line, i) => {
      ctx.fillText(line, W / 2, firstBaselineY + i * lineHeight);
    });

    ctx.fillStyle = "#5e4c3d";
    ctx.font = "500 38px 'Caveat', cursive";
    ctx.fillText(
      `— ${quoteAuthor}`,
      W / 2,
      firstBaselineY + lines.length * lineHeight + authorGap
    );
    ctx.textAlign = "left";

    return toTexture(canvas, { anisotropy });
  }

  // Subtle horizontal dossier lines
  ctx.strokeStyle = "rgba(80, 100, 105, 0.11)";
  ctx.lineWidth = 1.5;
  for (let y = 330; y < 860; y += 46) {
    ctx.beginPath();
    ctx.moveTo(82, y);
    ctx.lineTo(W - 68, y);
    ctx.stroke();
  }

  const padX = 82;
  const maxW = W - padX - 68;

  // Accent bar & eyebrow
  ctx.fillStyle = project.folderColor;
  ctx.fillRect(padX, 68, 128, 9);

  ctx.fillStyle = "#526669";
  ctx.font = "700 24px 'JetBrains Mono', monospace";
  ctx.fillText(`PROJECT DOSSIER • ${project.code}`, padX, 126);

  // Project Full Title
  ctx.fillStyle = "#1c2427";
  ctx.font = "700 52px 'Be Vietnam Pro', sans-serif";
  let y = wrapText(ctx, project.title, padX, 206, maxW, 66, 3);

  // Divider
  ctx.strokeStyle = "rgba(44, 33, 25, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, y + 14);
  ctx.lineTo(padX + maxW, y + 14);
  ctx.stroke();

  // Full Description
  ctx.fillStyle = "#362d26";
  ctx.font = "400 32px 'Be Vietnam Pro', sans-serif";
  y = wrapText(ctx, project.description, padX, y + 76, maxW, 50, 7);

  // Link preview line
  if (project.url) {
    ctx.fillStyle = "#4c6266";
    ctx.font = "500 22px 'JetBrains Mono', monospace";
    const shortUrl = project.url.replace(/^https?:\/\//, "");
    ctx.fillText(`URL: ${shortUrl}`, padX, Math.min(y + 42, 828));

    // Primary Interactive 3D Button: Open Project Link
    const cta = FOLDER_BTN_REGIONS.openUrl;
    const ctaW = cta.cw * W;
    const ctaH = cta.ch * H;
    const ctaX = cta.cx * W - ctaW / 2;
    const ctaY = cta.cy * H - ctaH / 2;

    drawRoundedRect(ctx, ctaX, ctaY, ctaW, ctaH, 16);
    ctx.fillStyle = "#16262b";
    ctx.fill();
    ctx.strokeStyle = project.accentColor;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#4ef2ff";
    ctx.font = "700 30px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(project.urlLabel || "Open Project ↗", cta.cx * W, cta.cy * H + 11);
  }

  // Bottom separator
  ctx.strokeStyle = "rgba(44, 33, 25, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 1086);
  ctx.lineTo(padX + maxW, 1086);
  ctx.stroke();

  // Page index & drag-to-flip hint (no navigation buttons)
  const hasPrev = index > 0;
  const hasNext = index < total - 1;

  ctx.fillStyle = "#4b5e62";
  ctx.font = "700 26px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText(
    `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
    padX,
    1156
  );

  ctx.fillStyle = "rgba(56, 74, 78, 0.72)";
  ctx.font = "500 22px 'Be Vietnam Pro', sans-serif";
  ctx.textAlign = "right";
  const flipHint =
    hasPrev && hasNext
      ? "◀ Drag to flip pages ▶"
      : hasNext
      ? "Drag left for next page ▶"
      : hasPrev
      ? "◀ Drag right for previous page"
      : "";
  if (flipHint) {
    ctx.fillText(flipHint, padX + maxW, 1156);
  }

  // Subtle folded corner cue on bottom-right when a next project page exists
  if (hasNext) {
    const fold = 54;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W - fold, H);
    ctx.lineTo(W, H - fold);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = "rgba(38, 52, 56, 0.14)";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W - fold, H);
    ctx.lineTo(W - fold, H - fold);
    ctx.lineTo(W, H - fold);
    ctx.closePath();
    ctx.fillStyle = "#e6dbc3";
    ctx.fill();
    ctx.strokeStyle = "rgba(44, 33, 25, 0.18)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  return toTexture(canvas, { anisotropy });
}

function drawDimensionLine(ctx, x1, y1, x2, y2, label) {
  ctx.save();
  ctx.strokeStyle = "rgba(18, 44, 56, 0.44)";
  ctx.fillStyle = "#2a4452";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  const isHoriz = Math.abs(y2 - y1) < 2;
  const tick = 7;
  ctx.beginPath();
  if (isHoriz) {
    ctx.moveTo(x1, y1 - tick);
    ctx.lineTo(x1, y1 + tick);
    ctx.moveTo(x2, y2 - tick);
    ctx.lineTo(x2, y2 + tick);
  } else {
    ctx.moveTo(x1 - tick, y1);
    ctx.lineTo(x1 + tick, y1);
    ctx.moveTo(x2 - tick, y2);
    ctx.lineTo(x2 + tick, y2);
  }
  ctx.stroke();

  if (label) {
    ctx.font = "600 13px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (isHoriz) {
      ctx.fillText(label, (x1 + x2) / 2, y1 - 14);
    } else {
      ctx.save();
      ctx.translate(x1 - 16, (y1 + y2) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawTankBlueprint2D(ctx, box, mods = {}) {
  const cx = box.x + box.w * 0.49;
  const baseY = box.y + box.h * 0.69;
  const turretType = mods.turretType || "gun";
  const gunWeapon = mods.gunWeapon || "heavy-cannon";
  const missileWeapon = mods.missileWeapon || "guided-missile";
  const mobility = mods.mobility || "tracked";

  ctx.save();
  // Subtle centerline construction lines
  ctx.strokeStyle = "rgba(18, 44, 56, 0.2)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(box.x + 60, baseY - 92);
  ctx.lineTo(box.x + box.w - 60, baseY - 92);
  ctx.moveTo(cx - 35, box.y + 100);
  ctx.lineTo(cx - 35, baseY + 60);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ground line
  ctx.strokeStyle = "rgba(18, 44, 56, 0.36)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(box.x + 90, baseY + 26);
  ctx.lineTo(box.x + box.w - 90, baseY + 26);
  ctx.stroke();

  if (mobility === "wheeled") {
    // 8x8 Wheeled armored chassis (4 large rugged tires visible on side)
    const wheelXs = [cx - 196, cx - 72, cx + 52, cx + 176];
    wheelXs.forEach((wx) => {
      ctx.strokeStyle = "rgba(24, 52, 66, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(wx, baseY - 14, 48, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();

      ctx.strokeStyle = "#102029";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(wx, baseY - 14, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#223c4a";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(wx, baseY - 14, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(wx, baseY - 14, 8, 0, Math.PI * 2);
      ctx.stroke();

      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(wx + Math.cos(a) * 8, baseY - 14 + Math.sin(a) * 8);
        ctx.lineTo(wx + Math.cos(a) * 22, baseY - 14 + Math.sin(a) * 22);
        ctx.stroke();
      }
      ctx.strokeStyle = "#0b7a6c";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(wx, baseY - 14);
      ctx.lineTo(wx, baseY - 56);
      ctx.stroke();
    });
  } else {
    // Tracked chassis: track loop + drive/idler sprockets + 6 road wheels
    ctx.strokeStyle = "#102029";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, cx - 255, baseY - 56, 460, 82, 41);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(24, 52, 66, 0.65)";
    drawRoundedRect(ctx, cx - 243, baseY - 46, 436, 62, 31);
    ctx.stroke();

    [cx - 214, cx + 164].forEach((wx) => {
      ctx.strokeStyle = "#102029";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wx, baseY - 26, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(24, 52, 66, 0.65)";
      ctx.beginPath();
      ctx.arc(wx, baseY - 26, 10, 0, Math.PI * 2);
      ctx.stroke();
    });

    for (let i = 0; i < 6; i++) {
      const wx = cx - 156 + i * 52;
      ctx.strokeStyle = "#102029";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wx, baseY - 8, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#2a4452";
      ctx.beginPath();
      ctx.arc(wx, baseY - 8, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx, baseY - 8);
      ctx.lineTo(wx - 12, baseY - 36);
      ctx.stroke();
    }
  }

  // Sloped armored hull
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 270, baseY - 56);
  ctx.lineTo(cx - 270, baseY - 104);
  ctx.lineTo(cx - 120, baseY - 104);
  ctx.lineTo(cx - 108, baseY - 118);
  ctx.lineTo(cx + 150, baseY - 118);
  ctx.lineTo(cx + 245, baseY - 78);
  ctx.lineTo(cx + 216, baseY - 56);
  ctx.closePath();
  ctx.stroke();

  // Skirt segment seams & rear engine deck louvers
  ctx.strokeStyle = "rgba(24, 52, 66, 0.45)";
  ctx.lineWidth = 1.5;
  for (let sx = cx - 220; sx <= cx + 170; sx += 56) {
    ctx.beginPath();
    ctx.moveTo(sx, baseY - 104);
    ctx.lineTo(sx, baseY - 56);
    ctx.stroke();
  }
  for (let lx = cx - 252; lx <= cx - 165; lx += 14) {
    ctx.beginPath();
    ctx.moveTo(lx, baseY - 104);
    ctx.lineTo(lx - 8, baseY - 118);
    ctx.stroke();
  }

  // Turret & Weapon System
  if (turretType === "missile") {
    // Missile turret pedestal base
    ctx.strokeStyle = "#102029";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - 134, baseY - 118);
    ctx.lineTo(cx - 118, baseY - 162);
    ctx.lineTo(cx + 68, baseY - 162);
    ctx.lineTo(cx + 88, baseY - 118);
    ctx.closePath();
    ctx.stroke();

    if (missileWeapon === "rocket") {
      // Multi-tube unguided Rocket Pod (MLRS angled launcher)
      ctx.save();
      ctx.translate(cx - 18, baseY - 188);
      ctx.rotate(-0.44);
      ctx.strokeStyle = "#0b7a6c";
      ctx.lineWidth = 2.8;
      ctx.strokeRect(-108, -46, 216, 86);
      ctx.lineWidth = 1.6;
      for (let r = 1; r <= 3; r++) {
        const ry = -46 + (86 * r) / 4;
        ctx.beginPath();
        ctx.moveTo(-108, ry);
        ctx.lineTo(108, ry);
        ctx.stroke();
      }
      ctx.strokeStyle = "#102029";
      for (let r = 0; r < 4; r++) {
        const ry = -46 + 11 + (86 * r) / 4;
        ctx.beginPath();
        ctx.moveTo(108, ry - 6);
        ctx.lineTo(126, ry);
        ctx.lineTo(108, ry + 6);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = "#223c4a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + 38, baseY - 162);
      ctx.lineTo(cx + 52, baseY - 210);
      ctx.stroke();
    } else {
      // Guided Missile Launcher + electro-optical targeting radar
      ctx.save();
      ctx.translate(cx - 8, baseY - 196);
      ctx.rotate(-0.24);
      ctx.strokeStyle = "#0b7a6c";
      ctx.lineWidth = 2.8;
      ctx.strokeRect(-110, -34, 224, 30);
      ctx.strokeRect(-110, 4, 224, 30);
      ctx.strokeStyle = "#102029";
      ctx.lineWidth = 2.2;
      [-19, 19].forEach((my) => {
        ctx.beginPath();
        ctx.moveTo(114, my - 11);
        ctx.lineTo(154, my);
        ctx.lineTo(114, my + 11);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(120, my - 9);
        ctx.lineTo(114, my - 17);
        ctx.moveTo(120, my + 9);
        ctx.lineTo(114, my + 17);
        ctx.stroke();
      });
      ctx.restore();

      ctx.strokeStyle = "#223c4a";
      ctx.lineWidth = 2.2;
      ctx.strokeRect(cx - 102, baseY - 208, 34, 46);
      ctx.beginPath();
      ctx.arc(cx - 85, baseY - 224, 22, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = "rgba(11, 122, 108, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(cx - 85, baseY - 224, 38, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  } else {
    // Gun Turret
    ctx.strokeStyle = "#102029";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 154, baseY - 118);
    ctx.lineTo(cx - 164, baseY - 172);
    ctx.lineTo(cx - 98, baseY - 196);
    ctx.lineTo(cx + 38, baseY - 196);
    ctx.lineTo(cx + 112, baseY - 152);
    ctx.lineTo(cx + 96, baseY - 118);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = "rgba(24, 52, 66, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 164, baseY - 172);
    ctx.lineTo(cx + 18, baseY - 172);
    ctx.lineTo(cx + 76, baseY - 134);
    ctx.stroke();

    ctx.strokeStyle = "#223c4a";
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 86, baseY - 220, 44, 24);
    ctx.strokeRect(cx - 24, baseY - 216, 28, 20);
    ctx.beginPath();
    ctx.moveTo(cx - 136, baseY - 180);
    ctx.lineTo(cx - 152, baseY - 280);
    ctx.moveTo(cx - 122, baseY - 184);
    ctx.lineTo(cx - 130, baseY - 252);
    ctx.stroke();

    if (gunWeapon === "machine-gun") {
      ctx.strokeStyle = "#0b7a6c";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(cx + 94, baseY - 178, 48, 36);
      ctx.strokeStyle = "#102029";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(cx + 142, baseY - 172, 165, 8);
      ctx.strokeRect(cx + 142, baseY - 156, 165, 8);
      ctx.strokeStyle = "#0b7a6c";
      ctx.lineWidth = 1.6;
      for (let bx = cx + 166; bx <= cx + 286; bx += 28) {
        ctx.beginPath();
        ctx.moveTo(bx, baseY - 174);
        ctx.lineTo(bx, baseY - 146);
        ctx.stroke();
      }
      ctx.strokeRect(cx + 307, baseY - 175, 22, 14);
      ctx.strokeRect(cx + 307, baseY - 159, 22, 14);
    } else {
      ctx.strokeStyle = "#102029";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(cx + 104, baseY - 168);
      ctx.lineTo(cx + 365, baseY - 168);
      ctx.lineTo(cx + 365, baseY - 150);
      ctx.lineTo(cx + 102, baseY - 150);
      ctx.stroke();
      ctx.strokeStyle = "#0b7a6c";
      ctx.strokeRect(cx + 210, baseY - 176, 56, 34);
      ctx.beginPath();
      ctx.moveTo(cx + 356, baseY - 168);
      ctx.lineTo(cx + 356, baseY - 182);
      ctx.stroke();
    }
  }

  // Compact top-view wireframe inset (top right of CAD viewport)
  const insetX = box.x + box.w - 270;
  const insetY = box.y + 84;
  ctx.strokeStyle = "rgba(18, 44, 56, 0.34)";
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, insetX, insetY, 232, 134, 8);
  ctx.stroke();
  ctx.fillStyle = "#2a4452";
  ctx.font = "600 12px 'JetBrains Mono', monospace";
  ctx.fillText("TOP VIEW // REF", insetX + 14, insetY + 22);

  const tx = insetX + 102;
  const ty = insetY + 76;
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 1.6;
  if (mobility === "wheeled") {
    [-46, -15, 16, 47].forEach((ox) => {
      ctx.strokeRect(tx + ox - 9, ty - 34, 18, 12);
      ctx.strokeRect(tx + ox - 9, ty + 22, 18, 12);
    });
  } else {
    ctx.strokeRect(tx - 66, ty - 34, 118, 16);
    ctx.strokeRect(tx - 66, ty + 18, 118, 16);
  }
  ctx.strokeRect(tx - 58, ty - 18, 102, 36);
  if (turretType === "missile") {
    ctx.strokeStyle = "#0b7a6c";
    ctx.strokeRect(tx - 34, ty - 14, 52, 28);
  } else {
    ctx.beginPath();
    ctx.arc(tx - 8, ty, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    if (gunWeapon === "machine-gun") {
      ctx.moveTo(tx + 11, ty - 5);
      ctx.lineTo(tx + 78, ty - 5);
      ctx.moveTo(tx + 11, ty + 5);
      ctx.lineTo(tx + 78, ty + 5);
    } else {
      ctx.moveTo(tx + 11, ty - 3);
      ctx.lineTo(tx + 96, ty - 3);
      ctx.lineTo(tx + 96, ty + 3);
      ctx.lineTo(tx + 11, ty + 3);
    }
    ctx.stroke();
  }

  drawDimensionLine(
    ctx,
    cx - 270,
    baseY + 66,
    cx + 335,
    baseY + 66,
    mobility === "wheeled" ? "8X8 WHEELED CHASSIS" : "TRACKED ARMORED BASE"
  );
  drawDimensionLine(ctx, cx - 310, baseY - 220, cx - 310, baseY + 26, "H: 2.45M");
  ctx.restore();
}

function drawRoverBlueprint2D(ctx, box, mods = {}) {
  const cx = box.x + box.w * 0.45;
  const baseY = box.y + box.h * 0.71;
  const vision = mods.vision || "camera";
  const roboticArm = mods.roboticArm !== false;
  const solarPanel = mods.solarPanel !== false;

  ctx.save();
  // Construction grid crosshairs
  ctx.strokeStyle = "rgba(18, 44, 56, 0.2)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(box.x + 80, baseY - 120);
  ctx.lineTo(box.x + box.w - 80, baseY - 120);
  ctx.moveTo(cx, box.y + 100);
  ctx.lineTo(cx, baseY + 55);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ground line
  ctx.strokeStyle = "rgba(18, 44, 56, 0.36)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(box.x + 95, baseY + 24);
  ctx.lineTo(box.x + box.w - 95, baseY + 24);
  ctx.stroke();

  // Modular electronics chassis
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, cx - 188, baseY - 208, 376, 108, 12);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "rgba(24, 52, 66, 0.55)";
  ctx.strokeRect(cx - 166, baseY - 190, 332, 72);
  ctx.beginPath();
  ctx.moveTo(cx - 56, baseY - 190);
  ctx.lineTo(cx - 56, baseY - 118);
  ctx.moveTo(cx + 68, baseY - 190);
  ctx.lineTo(cx + 68, baseY - 118);
  ctx.stroke();

  // Optional Upper-Deck Solar Panel Array
  if (solarPanel) {
    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.6;
    ctx.strokeRect(cx - 178, baseY - 236, 332, 22);
    ctx.fillStyle = "rgba(11, 122, 108, 0.1)";
    ctx.fillRect(cx - 178, baseY - 236, 332, 22);
    ctx.lineWidth = 1.4;
    for (let sx = cx - 144; sx < cx + 150; sx += 34) {
      ctx.beginPath();
      ctx.moveTo(sx, baseY - 236);
      ctx.lineTo(sx, baseY - 214);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - 120, baseY - 214);
    ctx.lineTo(cx - 120, baseY - 208);
    ctx.moveTo(cx + 96, baseY - 214);
    ctx.lineTo(cx + 96, baseY - 208);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#223c4a";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(cx - 150, baseY - 220, 300, 12);
  }

  // Rocker-bogie suspension arms
  const wheels = [cx - 210, cx, cx + 210];
  ctx.strokeStyle = "#223c4a";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(wheels[0], baseY - 34);
  ctx.lineTo(cx - 105, baseY - 126);
  ctx.lineTo(wheels[1], baseY - 34);
  ctx.moveTo(cx - 105, baseY - 126);
  ctx.lineTo(cx + 55, baseY - 148);
  ctx.lineTo(wheels[2], baseY - 34);
  ctx.stroke();

  [
    [cx - 105, baseY - 126],
    [cx + 55, baseY - 148],
  ].forEach(([jx, jy]) => {
    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(jx, jy, 11, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 3 visible side wheels (6WD total)
  wheels.forEach((wx) => {
    ctx.strokeStyle = "#102029";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx, baseY - 34, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#223c4a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(wx, baseY - 34, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx, baseY - 34, 14, 0, Math.PI * 2);
    ctx.stroke();
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(a) * 14, baseY - 34 + Math.sin(a) * 14);
      ctx.lineTo(wx + Math.cos(a) * 38, baseY - 34 + Math.sin(a) * 38);
      ctx.stroke();
    }
  });

  // Sensor Mast + Vision Module (Optical Camera vs Infrared IR)
  const mastBaseY = solarPanel ? baseY - 236 : baseY - 220;
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(cx + 38, mastBaseY - 82, 22, 82);

  if (vision === "infrared") {
    ctx.strokeStyle = "#c84b26";
    ctx.lineWidth = 2.8;
    drawRoundedRect(ctx, cx + 10, mastBaseY - 134, 86, 52, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 76, mastBaseY - 108, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 76, mastBaseY - 108, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(200, 75, 38, 0.58)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx + 96, mastBaseY - 108);
    ctx.lineTo(cx + 258, mastBaseY - 166);
    ctx.moveTo(cx + 96, mastBaseY - 108);
    ctx.lineTo(cx + 258, mastBaseY - 52);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#c84b26";
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.fillText("IR THERMAL", cx + 124, mastBaseY - 118);
  } else {
    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.8;
    drawRoundedRect(ctx, cx + 12, mastBaseY - 128, 82, 46, 8);
    ctx.stroke();
    ctx.strokeStyle = "#102029";
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 74, mastBaseY - 119, 18, 28);
    ctx.strokeStyle = "rgba(11, 122, 108, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(cx + 94, mastBaseY - 105);
    ctx.lineTo(cx + 258, mastBaseY - 156);
    ctx.moveTo(cx + 94, mastBaseY - 105);
    ctx.lineTo(cx + 258, mastBaseY - 56);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#0b7a6c";
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.fillText("OPTICAL CAM", cx + 122, mastBaseY - 114);
  }

  // Optional 3-joint Robotic Arm with Gripper mounted at front hull
  if (roboticArm) {
    const ax0 = cx + 188;
    const ay0 = baseY - 172;
    const ax1 = cx + 262;
    const ay1 = baseY - 236;
    const ax2 = cx + 346;
    const ay2 = baseY - 186;
    const ax3 = cx + 382;
    const ay3 = baseY - 154;

    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 3;
    ctx.strokeRect(ax0 - 6, ay0 - 16, 24, 32);
    ctx.beginPath();
    ctx.moveTo(ax0 + 12, ay0 - 6);
    ctx.lineTo(ax1 - 4, ay1 - 6);
    ctx.moveTo(ax0 + 12, ay0 + 6);
    ctx.lineTo(ax1 + 4, ay1 + 6);
    ctx.moveTo(ax1, ay1 - 5);
    ctx.lineTo(ax2, ay2 - 5);
    ctx.moveTo(ax1, ay1 + 5);
    ctx.lineTo(ax2, ay2 + 5);
    ctx.stroke();

    [
      [ax1, ay1],
      [ax2, ay2],
    ].forEach(([jx, jy]) => {
      ctx.strokeStyle = "#102029";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(jx, jy, 11, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ax2 + 8, ay2 + 6);
    ctx.lineTo(ax3, ay3);
    ctx.moveTo(ax3, ay3);
    ctx.lineTo(ax3 + 22, ay3 - 14);
    ctx.lineTo(ax3 + 38, ay3 - 4);
    ctx.moveTo(ax3, ay3);
    ctx.lineTo(ax3 + 12, ay3 + 22);
    ctx.lineTo(ax3 + 30, ay3 + 16);
    ctx.stroke();
  }

  // Rear telemetry antenna
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 134, mastBaseY);
  ctx.lineTo(cx - 154, mastBaseY - 155);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 154, mastBaseY - 161, 6, 0, Math.PI * 2);
  ctx.stroke();

  // Compact top-view inset
  const insetX = box.x + box.w - 266;
  const insetY = box.y + 84;
  ctx.strokeStyle = "rgba(18, 44, 56, 0.34)";
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, insetX, insetY, 228, 134, 8);
  ctx.stroke();
  ctx.fillStyle = "#2a4452";
  ctx.font = "600 12px 'JetBrains Mono', monospace";
  ctx.fillText("6WD CHASSIS // TOP", insetX + 14, insetY + 22);
  const rx = insetX + 114;
  const ry = insetY + 78;
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(rx - 44, ry - 26, 88, 52);
  if (solarPanel) {
    ctx.strokeStyle = "#0b7a6c";
    ctx.strokeRect(rx - 38, ry - 20, 76, 40);
    ctx.beginPath();
    ctx.moveTo(rx - 12, ry - 20);
    ctx.lineTo(rx - 12, ry + 20);
    ctx.moveTo(rx + 12, ry - 20);
    ctx.lineTo(rx + 12, ry + 20);
    ctx.moveTo(rx - 38, ry);
    ctx.lineTo(rx + 38, ry);
    ctx.stroke();
  }
  ctx.strokeStyle = "#102029";
  [-50, 0, 50].forEach((ox) => {
    ctx.strokeRect(rx + ox - 12, ry - 44, 24, 12);
    ctx.strokeRect(rx + ox - 12, ry + 32, 24, 12);
  });

  drawDimensionLine(ctx, cx - 266, baseY + 66, cx + 266, baseY + 66, "WHEELBASE: 680MM");
  drawDimensionLine(ctx, cx - 310, baseY - 356, cx - 310, baseY + 24, "H: 520MM");
  ctx.restore();
}

function drawSolarUavBlueprint2D(ctx, box, mods = {}) {
  const cx = box.x + box.w * 0.5;
  const wingY = box.y + 286;
  const reconCamera = mods.reconCamera !== false;
  const propulsion = mods.propulsion || "nose";

  ctx.save();
  // Centerlines
  ctx.strokeStyle = "rgba(18, 44, 56, 0.2)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(cx, box.y + 118);
  ctx.lineTo(cx, box.y + 506);
  ctx.moveTo(box.x + 62, wingY);
  ctx.lineTo(box.x + box.w - 62, wingY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#0b7a6c";
  ctx.font = "600 13px 'JetBrains Mono', monospace";
  ctx.fillText("TOP PLANFORM // UPPER-WING SOLAR ARRAY", box.x + 56, box.y + 128);

  // Main high-aspect-ratio fixed wing outline (wingspan 790px)
  const wingHalf = 395;
  const wingChord = 108;
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, cx - wingHalf, wingY - wingChord / 2, wingHalf * 2, wingChord, 16);
  ctx.stroke();

  // Dense solar panel cell grid arrays on BOTH upper wings
  [-1, 1].forEach((side) => {
    const startX = side === -1 ? cx - wingHalf + 24 : cx + 38;
    const panelW = wingHalf - 62;
    const panelY = wingY - 38;
    const panelH = 76;

    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(startX, panelY, panelW, panelH);

    ctx.fillStyle = "rgba(11, 122, 108, 0.08)";
    ctx.fillRect(startX, panelY, panelW, panelH);

    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "rgba(11, 122, 108, 0.72)";
    for (let c = 1; c < 7; c++) {
      const lx = startX + (panelW * c) / 7;
      ctx.beginPath();
      ctx.moveTo(lx, panelY);
      ctx.lineTo(lx, panelY + panelH);
      ctx.stroke();
    }
    for (let r = 1; r < 3; r++) {
      const ly = panelY + (panelH * r) / 3;
      ctx.beginPath();
      ctx.moveTo(startX, ly);
      ctx.lineTo(startX + panelW, ly);
      ctx.stroke();
    }
  });

  // Slender fuselage (top view)
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(cx, box.y + 148);
  ctx.quadraticCurveTo(cx + 28, box.y + 196, cx + 22, wingY - 22);
  ctx.lineTo(cx + 12, box.y + 462);
  ctx.lineTo(cx - 12, box.y + 462);
  ctx.lineTo(cx - 22, wingY - 22);
  ctx.quadraticCurveTo(cx - 28, box.y + 196, cx, box.y + 148);
  ctx.closePath();
  ctx.stroke();

  // Propulsion layout: Nose Prop vs Twin Wing Props
  if (propulsion === "twin-wing") {
    [-168, 168].forEach((px) => {
      ctx.strokeStyle = "#102029";
      ctx.lineWidth = 2.2;
      drawRoundedRect(ctx, cx + px - 12, wingY - wingChord / 2 - 32, 24, 42, 6);
      ctx.stroke();
      ctx.strokeStyle = "#0b7a6c";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx + px - 48, wingY - wingChord / 2 - 38);
      ctx.lineTo(cx + px + 48, wingY - wingChord / 2 - 38);
      ctx.stroke();
    });
  } else {
    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 64, box.y + 140);
    ctx.lineTo(cx + 64, box.y + 140);
    ctx.stroke();
  }

  // Optional Recon Camera footprint under nose fuselage
  if (reconCamera) {
    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, box.y + 214, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Horizontal tail stabilizer
  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 2.6;
  drawRoundedRect(ctx, cx - 122, box.y + 428, 244, 40, 8);
  ctx.stroke();

  drawDimensionLine(
    ctx,
    cx - wingHalf,
    wingY - 78,
    cx + wingHalf,
    wingY - 78,
    propulsion === "twin-wing"
      ? "WINGSPAN: 2.40M  //  TWIN WING PROPS"
      : "WINGSPAN: 2.40M  //  NOSE PROP"
  );

  // Compact side elevation inset below
  const sideY = box.y + 586;
  ctx.strokeStyle = "rgba(18, 44, 56, 0.3)";
  ctx.lineWidth = 1.3;
  drawRoundedRect(ctx, box.x + 86, sideY - 68, box.w - 172, 118, 10);
  ctx.stroke();
  ctx.fillStyle = "#2a4452";
  ctx.font = "600 12px 'JetBrains Mono', monospace";
  ctx.fillText("SIDE ELEVATION // AIRFOIL & PAYLOAD", box.x + 108, sideY - 46);

  ctx.strokeStyle = "#102029";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 260, sideY + 4);
  ctx.lineTo(cx - 210, sideY - 14);
  ctx.lineTo(cx + 228, sideY - 6);
  ctx.lineTo(cx + 242, sideY - 46);
  ctx.lineTo(cx + 266, sideY - 46);
  ctx.lineTo(cx + 258, sideY + 10);
  ctx.lineTo(cx - 220, sideY + 18);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = "#0b7a6c";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(cx - 64, sideY - 16);
  ctx.quadraticCurveTo(cx - 10, sideY - 32, cx + 66, sideY - 14);
  ctx.stroke();

  if (propulsion === "twin-wing") {
    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(cx - 88, sideY - 22, 30, 12);
    ctx.beginPath();
    ctx.moveTo(cx - 94, sideY - 38);
    ctx.lineTo(cx - 94, sideY + 6);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 268, sideY - 24);
    ctx.lineTo(cx - 268, sideY + 32);
    ctx.stroke();
  }

  if (reconCamera) {
    const gx = cx - 128;
    const gy = sideY + 24;
    ctx.strokeStyle = "#0b7a6c";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(gx, gy, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx - 4, gy + 2, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(11, 122, 108, 0.52)";
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(gx - 6, gy + 8);
    ctx.lineTo(gx - 54, sideY + 46);
    ctx.moveTo(gx + 6, gy + 8);
    ctx.lineTo(gx + 26, sideY + 46);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/**
 * High-resolution AI Workspace Assistant Wall Screen (1680 x 900) — Light Engineering Theme:
 * - Bright drafting background with crisp dark ink CAD lines for strong contrast on dark studio walls
 * - Header: ARIA // AI WORKSPACE ASSISTANT + PROJECT // <PROJECT NAME> + ACTIVE CAD
 * - Left ~60%: pure line-art CAD blueprint dynamically reflecting active modules
 * - Right ~40%: MODULE CONFIGURATION (top) + WORK DISCUSSION // ARIA (bottom)
 * Returns { texture, cursorUv } so a lightweight 3D blinking text cursor aligns exactly.
 */
export function createAIScreenTexture(
  aiData,
  activeBlueprintId = "tank",
  activeModules = {},
  anisotropy = 16
) {
  const W = 1680;
  const H = 900;
  const { canvas, ctx } = makeCanvas(W, H);

  const blueprints = aiData?.blueprints || [];
  const blueprint =
    blueprints.find((bp) => bp.id === activeBlueprintId) || blueprints[0] || {
      id: "tank",
      code: "CAD-01",
      projectName: "Ares",
      name: "Main Battle Tank",
      category: "Armored Concept",
      defaultModules: {},
      moduleGroups: [],
      chat: [],
      typingPrompt: "VU: Reviewing loadout",
    };

  const mods = { ...(blueprint.defaultModules || {}), ...(activeModules || {}) };
  const visibleGroups = (blueprint.moduleGroups || []).filter(
    (g) => !g.when || mods[g.when.key] === g.when.value
  );

  // Soft muted warm drafting-paper background (slightly darker, non-glaring)
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#dcd5c6");
  grad.addColorStop(1, "#cbc2b0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle deterministic paper grain & fine fibers across the drafting sheet
  for (let i = 0; i < 3600; i++) {
    const px = hash(i * 3.17) * W;
    const py = hash(i * 5.73) * H;
    const size = 1.5 + hash(i * 1.91) * 1.5;
    ctx.fillStyle = i % 2 === 0 ? "rgba(45, 34, 22, 0.045)" : "rgba(255, 250, 240, 0.06)";
    ctx.fillRect(px, py, size, size);
  }
  ctx.strokeStyle = "rgba(58, 44, 28, 0.035)";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 260; i++) {
    const fx = hash(i * 7.13) * W;
    const fy = hash(i * 2.41) * H;
    const len = 12 + hash(i * 4.87) * 22;
    const ang = (hash(i * 6.29) - 0.5) * 0.6;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Subtle inward warm paper edge vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.65);
  vig.addColorStop(0, "rgba(46, 36, 24, 0)");
  vig.addColorStop(1, "rgba(46, 36, 24, 0.14)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Crisp subtle drafting grid (minor 36px, major 144px)
  ctx.strokeStyle = "rgba(24, 38, 44, 0.065)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(24, 38, 44, 0.13)";
  for (let x = 0; x < W; x += 144) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 144) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Outer frame border
  drawRoundedRect(ctx, 18, 18, W - 36, H - 36, 18);
  ctx.strokeStyle = "rgba(28, 42, 48, 0.32)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top Header Bar (y: 32..88) — Warm muted paper fill
  ctx.fillStyle = "rgba(241, 236, 224, 0.86)";
  drawRoundedRect(ctx, 42, 32, W - 84, 56, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(28, 42, 48, 0.22)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0c6e78";
  ctx.font = "700 20px 'JetBrains Mono', monospace";
  ctx.fillText("WORKPLACE", 66, 60);

  ctx.fillStyle = "#0f1f28";
  ctx.font = "700 22px 'Space Grotesk', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PROJECT", W / 2, 60);
  ctx.textAlign = "left";

  // Active CAD badge on header right
  drawRoundedRect(ctx, W - 332, 42, 266, 36, 8);
  ctx.fillStyle = "rgba(11, 138, 114, 0.12)";
  ctx.fill();
  ctx.strokeStyle = "#0b8a72";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#086957";
  ctx.font = "700 16px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText(`ACTIVE CAD // ${blueprint.code}`, W - 199, 60);
  ctx.textAlign = "left";

  // Left Main CAD Viewport (x: 42, y: 108, w: 970, h: 748)
  const cadBox = { x: 42, y: 108, w: 970, h: 748 };
  drawRoundedRect(ctx, cadBox.x, cadBox.y, cadBox.w, cadBox.h, 14);
  ctx.fillStyle = "rgba(245, 240, 230, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(28, 42, 48, 0.28)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Light fine paper grain specks directly inside CAD drafting sheet
  ctx.save();
  drawRoundedRect(ctx, cadBox.x, cadBox.y, cadBox.w, cadBox.h, 14);
  ctx.clip();
  for (let i = 0; i < 1200; i++) {
    const gx = cadBox.x + hash(i * 4.31 + 17) * cadBox.w;
    const gy = cadBox.y + hash(i * 6.19 + 31) * cadBox.h;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255, 252, 244, 0.08)" : "rgba(52, 40, 26, 0.038)";
    ctx.fillRect(gx, gy, 1.8, 1.8);
  }
  ctx.restore();

  // Registration corner brackets inside CAD viewport
  const m = 22;
  const bl = 26;
  ctx.strokeStyle = "#152c38";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cadBox.x + m, cadBox.y + m + bl);
  ctx.lineTo(cadBox.x + m, cadBox.y + m);
  ctx.lineTo(cadBox.x + m + bl, cadBox.y + m);
  ctx.moveTo(cadBox.x + cadBox.w - m - bl, cadBox.y + m);
  ctx.lineTo(cadBox.x + cadBox.w - m, cadBox.y + m);
  ctx.lineTo(cadBox.x + cadBox.w - m, cadBox.y + m + bl);
  ctx.moveTo(cadBox.x + m, cadBox.y + cadBox.h - m - bl);
  ctx.lineTo(cadBox.x + m, cadBox.y + cadBox.h - m);
  ctx.lineTo(cadBox.x + m + bl, cadBox.y + cadBox.h - m);
  ctx.moveTo(cadBox.x + cadBox.w - m - bl, cadBox.y + cadBox.h - m);
  ctx.lineTo(cadBox.x + cadBox.w - m, cadBox.y + cadBox.h - m);
  ctx.lineTo(cadBox.x + cadBox.w - m, cadBox.y + cadBox.h - m - bl);
  ctx.stroke();

  // Blueprint title header
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#0c6e78";
  ctx.font = "600 15px 'JetBrains Mono', monospace";
  ctx.fillText(
    `${blueprint.code} // ${String(blueprint.category || "").toUpperCase()}`,
    cadBox.x + 56,
    cadBox.y + 56
  );

  ctx.fillStyle = "#0f1f28";
  ctx.font = "700 34px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(`${blueprint.projectName} — ${blueprint.name}`, cadBox.x + 56, cadBox.y + 96);

  // Dark-ink line-art CAD blueprint drawing synchronized with active modules
  if (blueprint.id === "tank") {
    drawTankBlueprint2D(ctx, cadBox, mods);
  } else if (blueprint.id === "rover") {
    drawRoverBlueprint2D(ctx, cadBox, mods);
  } else {
    drawSolarUavBlueprint2D(ctx, cadBox, mods);
  }

  // Dynamic bottom spec chips showing active modules
  let chipX = cadBox.x + 48;
  const chipY = cadBox.y + cadBox.h - 68;
  visibleGroups.forEach((group) => {
    const selectedOpt = (group.options || []).find((o) => o.value === mods[group.key]);
    const label = (selectedOpt?.shortLabel || selectedOpt?.label || "").toUpperCase();
    if (!label) return;
    ctx.font = "600 14px 'JetBrains Mono', monospace";
    const chipW = Math.max(118, ctx.measureText(label).width + 28);
    drawRoundedRect(ctx, chipX, chipY, chipW, 38, 7);
    ctx.fillStyle = "rgba(16, 42, 54, 0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(16, 42, 54, 0.28)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = "#142a35";
    ctx.textBaseline = "middle";
    ctx.fillText(label, chipX + 14, chipY + 19);
    chipX += chipW + 10;
  });

  ctx.fillStyle = "#0b7a6c";
  ctx.font = "600 14px 'JetBrains Mono', monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("CLICK CAD TO SWITCH PROJECT", cadBox.x + cadBox.w - 48, chipY + 19);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Right Column (x: 1036, w: 602)
  const rx = 1036;
  const rw = 602;

  // Card 1: MODULE CONFIGURATION (y: 108, h: 418)
  const c1 = { x: rx, y: 108, w: rw, h: 418 };
  drawRoundedRect(ctx, c1.x, c1.y, c1.w, c1.h, 14);
  ctx.fillStyle = "rgba(241, 236, 224, 0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(28, 42, 48, 0.24)";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = "#0c6e78";
  ctx.font = "700 16px 'JetBrains Mono', monospace";
  ctx.fillText("MODULE CONFIGURATION", c1.x + 26, c1.y + 38);

  ctx.fillStyle = "#0b7a6c";
  ctx.font = "600 13px 'JetBrains Mono', monospace";
  ctx.textAlign = "right";
  ctx.fillText(
    `${String(blueprint.projectName || "").toUpperCase()} LOADOUT`,
    c1.x + c1.w - 26,
    c1.y + 38
  );
  ctx.textAlign = "left";

  const rowStartY = c1.y + 70;
  const rowH = visibleGroups.length <= 2 ? 116 : 94;
  visibleGroups.forEach((group, idx) => {
    const ry = rowStartY + idx * (rowH + 12);
    drawRoundedRect(ctx, c1.x + 22, ry, c1.w - 44, rowH, 10);
    ctx.fillStyle = "rgba(224, 217, 203, 0.78)";
    ctx.fill();
    ctx.strokeStyle = "rgba(28, 42, 48, 0.18)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = "#385360";
    ctx.font = "700 13px 'JetBrains Mono', monospace";
    ctx.fillText(group.label.toUpperCase(), c1.x + 38, ry + 26);

    const opts = group.options || [];
    const pillGap = 14;
    const pillW = (c1.w - 44 - 32 - pillGap * (opts.length - 1)) / Math.max(1, opts.length);
    const pillH = rowH - 48;
    const pillY = ry + 38;

    opts.forEach((opt, oi) => {
      const px = c1.x + 38 + oi * (pillW + pillGap);
      const isSelected = mods[group.key] === opt.value;

      drawRoundedRect(ctx, px, pillY, pillW, pillH, 8);
      ctx.fillStyle = isSelected ? "#0e3a42" : "rgba(244, 240, 230, 0.9)";
      ctx.fill();
      ctx.strokeStyle = isSelected ? "#0b8a72" : "rgba(28, 42, 48, 0.24)";
      ctx.lineWidth = isSelected ? 2.2 : 1.3;
      ctx.stroke();

      ctx.fillStyle = isSelected ? "#ffffff" : "#4a6470";
      ctx.font = `${isSelected ? 700 : 500} 17px 'Space Grotesk', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(opt.label, px + pillW / 2, pillY + pillH / 2);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    });
  });

  ctx.fillStyle = "#0b7a6c";
  ctx.font = "600 14px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText("CLICK PANEL TO CONFIGURE MODULES", c1.x + c1.w / 2, c1.y + c1.h - 20);
  ctx.textAlign = "left";

  // Card 2: WORK DISCUSSION // ARIA (y: 544, h: 312) with live dark cursor prompt
  const c2 = { x: rx, y: 544, w: rw, h: 312 };
  drawRoundedRect(ctx, c2.x, c2.y, c2.w, c2.h, 14);
  ctx.fillStyle = "rgba(241, 236, 224, 0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(28, 42, 48, 0.24)";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = "#0b7a6c";
  ctx.font = "700 15px 'JetBrains Mono', monospace";
  ctx.fillText(`WORK DISCUSSION // ${aiData?.assistantName || "ARIA"}`, c2.x + 26, c2.y + 34);

  let chatY = c2.y + 52;
  (blueprint.chat || []).forEach((msg) => {
    const isAria = msg.sender === (aiData?.assistantName || "ARIA");
    const bx = isAria ? c2.x + 22 : c2.x + 68;
    const bw = c2.w - 90;
    const bh = 62;

    drawRoundedRect(ctx, bx, chatY, bw, bh, 9);
    ctx.fillStyle = isAria ? "rgba(11, 138, 114, 0.09)" : "rgba(16, 78, 104, 0.08)";
    ctx.fill();
    ctx.strokeStyle = isAria ? "rgba(11, 138, 114, 0.34)" : "rgba(16, 78, 104, 0.28)";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.fillStyle = isAria ? "#086957" : "#0c5a70";
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.fillText(msg.sender, bx + 14, chatY + 19);

    ctx.fillStyle = "#152933";
    ctx.font = "500 15px 'Space Grotesk', sans-serif";
    wrapText(ctx, msg.text, bx + 14, chatY + 40, bw - 28, 19, 2);
    chatY += bh + 10;
  });

  // Live terminal prompt line at bottom of discussion card for 3D blinking dark cursor
  const promptBoxX = c2.x + 22;
  const promptBoxY = c2.y + c2.h - 44;
  const promptBoxW = c2.w - 44;
  const promptBoxH = 30;
  drawRoundedRect(ctx, promptBoxX, promptBoxY, promptBoxW, promptBoxH, 7);
  ctx.fillStyle = "#f3eee2";
  ctx.fill();
  ctx.strokeStyle = "rgba(28, 42, 48, 0.28)";
  ctx.lineWidth = 1.3;
  ctx.stroke();

  const promptText = `> ${blueprint.typingPrompt || "VU: Discussing loadout with ARIA"}`;
  ctx.fillStyle = "#102029";
  ctx.font = "600 14px 'JetBrains Mono', monospace";
  ctx.textBaseline = "middle";
  const textStartX = promptBoxX + 12;
  const textMidY = promptBoxY + promptBoxH / 2;
  ctx.fillText(promptText, textStartX, textMidY);
  const measuredW = ctx.measureText(promptText).width;

  const cursorUv = {
    u: Math.min((textStartX + measuredW + 8) / W, (promptBoxX + promptBoxW - 10) / W),
    v: textMidY / H,
  };

  return { texture: toTexture(canvas, { anisotropy }), cursorUv };
}

/**
 * Soft rectangular backlight glow halo cast onto the dark back wall behind the AI Screen.
 */
export function createScreenGlowHaloTexture() {
  const W = 512;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(1.0, 0.56);
  const grad = ctx.createRadialGradient(0, 0, 110, 0, 0, 250);
  grad.addColorStop(0, "rgba(232, 236, 228, 0.9)");
  grad.addColorStop(0.58, "rgba(175, 212, 222, 0.35)");
  grad.addColorStop(0.82, "rgba(120, 182, 202, 0.10)");
  grad.addColorStop(1, "rgba(120, 182, 202, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(-260, -260, 520, 520);
  ctx.restore();

  return toTexture(canvas, { anisotropy: 4 });
}

/**
 * Transparent hologram label texture floating beneath each 3D wireframe blueprint.
 */
export function createBlueprintLabelTexture(
  blueprint,
  { active = false, hovered = false, anisotropy = 8 } = {}
) {
  const W = 512;
  const H = 128;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  drawRoundedRect(ctx, 18, 16, W - 36, H - 32, 14);
  ctx.fillStyle = hovered
    ? "rgba(18, 52, 58, 0.88)"
    : active
      ? "rgba(12, 42, 40, 0.78)"
      : "rgba(9, 24, 30, 0.72)";
  ctx.fill();
  ctx.strokeStyle = hovered
    ? "#96fbff"
    : active
      ? "#3ef0b4"
      : "rgba(78, 242, 255, 0.55)";
  ctx.lineWidth = hovered ? 3.5 : 2.2;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = active ? "#3ef0b4" : "#4ef2ff";
  ctx.font = "600 18px 'JetBrains Mono', monospace";
  ctx.fillText(
    active ? `${blueprint.code}  •  ACTIVE` : blueprint.code,
    W / 2,
    52
  );

  ctx.fillStyle = hovered ? "#ffffff" : "#e8f8fa";
  ctx.font = "700 32px 'Space Grotesk', sans-serif";
  ctx.fillText(blueprint.shortName || blueprint.projectName || blueprint.name, W / 2, 91);

  return toTexture(canvas, { anisotropy });
}

/**
 * Transparent hologram header label above each row of 3D module cards.
 */
export function createModuleGroupHeaderTexture(label, anisotropy = 8) {
  const W = 512;
  const H = 64;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#4ef2ff";
  ctx.font = "600 22px 'JetBrains Mono', monospace";
  ctx.fillText(String(label || "").toUpperCase(), W / 2, H / 2);

  return toTexture(canvas, { anisotropy });
}

/**
 * Transparent hologram card texture for floating 3D module selection options.
 */
export function createModuleCardTexture(
  label,
  { selected = false, hovered = false, isDone = false, anisotropy = 8 } = {}
) {
  const W = 512;
  const H = 128;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  drawRoundedRect(ctx, 10, 10, W - 20, H - 20, 14);
  if (isDone) {
    ctx.fillStyle = hovered ? "rgba(38, 128, 102, 0.88)" : "rgba(14, 52, 46, 0.82)";
  } else if (hovered) {
    ctx.fillStyle = "rgba(22, 68, 76, 0.9)";
  } else if (selected) {
    ctx.fillStyle = "rgba(14, 54, 48, 0.84)";
  } else {
    ctx.fillStyle = "rgba(9, 24, 30, 0.78)";
  }
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (isDone) {
    ctx.fillStyle = hovered ? "#ffffff" : "#3ef0b4";
    ctx.font = "700 30px 'JetBrains Mono', monospace";
    ctx.fillText(label, W / 2, H / 2);
  } else {
    if (selected) {
      ctx.fillStyle = "#3ef0b4";
      ctx.font = "600 18px 'JetBrains Mono', monospace";
      ctx.fillText("ACTIVE", W / 2, 40);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 32px 'Space Grotesk', sans-serif";
      ctx.fillText(label, W / 2, 82);
    } else {
      ctx.fillStyle = hovered ? "#ffffff" : "#d9f4f8";
      ctx.font = "600 32px 'Space Grotesk', sans-serif";
      ctx.fillText(label, W / 2, H / 2);
    }
  }

  return toTexture(canvas, { anisotropy });
}

/**
 * High-resolution diegetic 3D Contact Stand display (1200 x 800):
 * renders Email, GitHub, LinkedIn rows and Copy Email button directly on the 3D card.
 */
export function createContactStandTexture(profile, { copied = false, anisotropy = 16 } = {}) {
  const W = 1200;
  const H = 800;
  const { canvas, ctx } = makeCanvas(W, H);

  // Deep AR visor teal-slate background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#0b161b");
  grad.addColorStop(1, "#13242b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle blueprint grid
  ctx.strokeStyle = "rgba(78, 242, 255, 0.045)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Outer AR frame border
  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 22);
  ctx.strokeStyle = "rgba(78, 242, 255, 0.55)";
  ctx.lineWidth = 4;
  ctx.stroke();

  const padX = 64;
  const contentW = W - padX * 2;

  // Header eyebrow & status indicator
  ctx.fillStyle = "#3ef0b4";
  ctx.font = "700 22px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText("CONTACT // CHANNELS", padX, 72);

  ctx.fillStyle = "#3ef0b4";
  ctx.beginPath();
  ctx.arc(W - padX - 8, 64, 8, 0, Math.PI * 2);
  ctx.fill();

  // Name & subtitle
  ctx.fillStyle = "#f3f7f7";
  ctx.font = "700 48px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(profile.name, padX, 130);

  ctx.fillStyle = "#9ad8d1";
  ctx.font = "500 22px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(`${profile.title} — ${profile.location}`, padX, 168);

  // Subtle divider
  ctx.strokeStyle = "rgba(78, 242, 255, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 196);
  ctx.lineTo(W - padX, 196);
  ctx.stroke();

  // Interactive contact rows (Email, GitHub, LinkedIn)
  const badges = {
    email: "@",
    github: "</>",
    linkedin: "in",
  };

  (profile.socials || []).forEach((item) => {
    const region = CONTACT_BTN_REGIONS[item.id];
    if (!region) return;

    const rw = region.cw * W;
    const rh = region.ch * H;
    const rx = region.cx * W - rw / 2;
    const ry = region.cy * H - rh / 2;

    drawRoundedRect(ctx, rx, ry, rw, rh, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
    ctx.fill();
    ctx.strokeStyle = "rgba(78, 242, 255, 0.28)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Left icon emblem badge
    const bx = rx + 24;
    const by = ry + (rh - 64) / 2;
    drawRoundedRect(ctx, bx, by, 64, 64, 14);
    ctx.fillStyle = "rgba(78, 242, 255, 0.12)";
    ctx.fill();
    ctx.strokeStyle = "rgba(78, 242, 255, 0.42)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#4ef2ff";
    ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(badges[item.id] || "•", bx + 32, by + 41);

    // Label & value
    ctx.textAlign = "left";
    ctx.fillStyle = "#3ef0b4";
    ctx.font = "600 20px 'JetBrains Mono', monospace";
    ctx.fillText(item.label.toUpperCase(), bx + 86, ry + 44);

    ctx.fillStyle = "#f3f7f7";
    ctx.font = "600 30px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(item.value, bx + 86, ry + 84);

    // Right external arrow
    ctx.fillStyle = "#4ef2ff";
    ctx.font = "700 32px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("↗", rx + rw - 32, ry + rh / 2 + 11);
  });

  // Bottom interactive Copy Email button
  const copyRegion = CONTACT_BTN_REGIONS.copyEmail;
  const cw = copyRegion.cw * W;
  const ch = copyRegion.ch * H;
  const cx = copyRegion.cx * W - cw / 2;
  const cy = copyRegion.cy * H - ch / 2;

  drawRoundedRect(ctx, cx, cy, cw, ch, 14);
  ctx.fillStyle = copied ? "rgba(62, 240, 180, 0.18)" : "rgba(78, 242, 255, 0.1)";
  ctx.fill();
  ctx.strokeStyle = copied ? "#3ef0b4" : "rgba(78, 242, 255, 0.52)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = copied ? "#3ef0b4" : "#4ef2ff";
  ctx.font = "600 26px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText(
    copied ? `✓ Copied: ${profile.email}` : `Copy email: ${profile.email}`,
    copyRegion.cx * W,
    copyRegion.cy * H + 9
  );
  ctx.textAlign = "left";

  return toTexture(canvas, { anisotropy });
}

export function createEsp32PcbTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(256, 512);
  ctx.fillStyle = "#173c2f";
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = "rgba(110, 220, 165, 0.35)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const y = 60 + i * 34;
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(74, y);
    ctx.lineTo(94, y + 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(228, y);
    ctx.lineTo(182, y);
    ctx.lineTo(162, y + 12);
    ctx.stroke();
  }

  ctx.fillStyle = "#d9b45b";
  for (let i = 0; i < 14; i++) {
    const y = 34 + i * 33;
    ctx.beginPath();
    ctx.arc(16, y, 6, 0, Math.PI * 2);
    ctx.arc(240, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#9da7ab";
  ctx.fillRect(58, 70, 140, 160);
  ctx.fillStyle = "#2b3236";
  ctx.font = "700 22px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText("ESP32", 128, 152);
  ctx.font = "500 13px 'JetBrains Mono', monospace";
  ctx.fillText("WROOM-32", 128, 178);

  return toTexture(canvas, { anisotropy });
}

/**
 * Minimalist OLED 2-eye facial expression texture for the dome Desk Robot (256 x 128).
 * Supports three moods:
 * - "normal": "- -" calm horizontal bars
 * - "fun": "^ ^" cheerful upward arcs
 * - "angry": sharp inward-slanted eyebrows ("\ /") in warm red-orange
 */
export function createRobotFaceTexture(
  mood = "normal",
  { blink = false, anisotropy = 8 } = {}
) {
  const W = 256;
  const H = 128;
  const { canvas, ctx } = makeCanvas(W, H);

  // Deep glossy OLED screen background
  const bg = ctx.createRadialGradient(W / 2, H / 2, 12, W / 2, H / 2, W * 0.65);
  bg.addColorStop(0, "#0b171c");
  bg.addColorStop(1, "#050a0d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Faint OLED scanline texture
  ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 1);
  }

  const leftX = 82;
  const rightX = 174;
  const centerY = 66;

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (mood === "angry") {
    ctx.strokeStyle = "#ff5a5f";
    ctx.shadowColor = "#ff454a";
    ctx.shadowBlur = 16;
    ctx.lineWidth = blink ? 5 : 11;

    // Left eye slanted downward toward center (\)
    ctx.beginPath();
    ctx.moveTo(leftX - 24, centerY - 12);
    ctx.lineTo(leftX + 20, centerY + 8);
    ctx.stroke();

    // Right eye slanted downward toward center (/)
    ctx.beginPath();
    ctx.moveTo(rightX + 24, centerY - 12);
    ctx.lineTo(rightX - 20, centerY + 8);
    ctx.stroke();

    if (!blink) {
      // Intense lower angry eye glints
      ctx.fillStyle = "#ff8578";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(leftX + 2, centerY + 13, 5.5, 0, Math.PI * 2);
      ctx.arc(rightX - 2, centerY + 13, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mood === "fun") {
    ctx.strokeStyle = "#3ef0b4";
    ctx.shadowColor = "#3ef0b4";
    ctx.shadowBlur = 16;
    ctx.lineWidth = blink ? 5 : 10;

    if (blink) {
      ctx.beginPath();
      ctx.moveTo(leftX - 22, centerY + 2);
      ctx.lineTo(leftX + 22, centerY + 2);
      ctx.moveTo(rightX - 22, centerY + 2);
      ctx.lineTo(rightX + 22, centerY + 2);
      ctx.stroke();
    } else {
      // Cheerful "^ ^" curved eyes
      ctx.beginPath();
      ctx.moveTo(leftX - 22, centerY + 11);
      ctx.quadraticCurveTo(leftX, centerY - 22, leftX + 22, centerY + 11);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rightX - 22, centerY + 11);
      ctx.quadraticCurveTo(rightX, centerY - 22, rightX + 22, centerY + 11);
      ctx.stroke();
    }
  } else {
    // Normal "- -" eyes
    ctx.strokeStyle = "#4ef2ff";
    ctx.shadowColor = "#4ef2ff";
    ctx.shadowBlur = 15;
    ctx.lineWidth = blink ? 4 : 10;

    ctx.beginPath();
    ctx.moveTo(leftX - 22, centerY);
    ctx.lineTo(leftX + 22, centerY);
    ctx.moveTo(rightX - 22, centerY);
    ctx.lineTo(rightX + 22, centerY);
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  return toTexture(canvas, { anisotropy });
}
