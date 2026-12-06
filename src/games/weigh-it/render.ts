import type { Food, Material } from './logic';

/**
 * Kitchen scene for Weigh It Right, in the app's sticker style (ink outlines, flat
 * colours). Drawn in logical units: 360 wide, as tall as the screen's aspect needs.
 */

type Ctx = CanvasRenderingContext2D;

export const LW = 360;
const INK = '#231942';

export interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  /** Lands in the bowl (true) or was blown past it. */
  inBowl: boolean;
}

function rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function ink(g: Ctx, fill: string, width = 3) {
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = width;
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  g.stroke();
}

/** Where things sit, from the view height. */
export function layout(lh: number) {
  const counterY = Math.round(lh * 0.66);
  return {
    counterY,
    platformY: counterY - 112,
    spout: { x: LW / 2 - 6, y: Math.max(175, counterY - 285) },
  };
}

export function drawKitchen(g: Ctx, lh: number, t: number) {
  const { counterY } = layout(lh);
  g.fillStyle = '#fde9cf';
  g.fillRect(0, 0, LW, counterY);
  g.strokeStyle = 'rgba(214,170,120,.35)';
  g.lineWidth = 1.5;
  for (let y = 40; y < counterY; y += 34) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(LW, y);
    g.stroke();
  }
  for (let row = 0; row * 34 + 40 < counterY; row++)
    for (let x = row % 2 ? 0 : 17; x < LW; x += 34) {
      g.beginPath();
      g.moveTo(x, 40 + row * 34);
      g.lineTo(x, 74 + row * 34);
      g.stroke();
    }
  // Window with a little sun.
  rr(g, 24, 34, 92, 74, 12);
  ink(g, '#bfe8ff');
  g.fillStyle = '#ffd34d';
  g.beginPath();
  g.arc(92, 58, 12, 0, 7);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(70, 34);
  g.lineTo(70, 108);
  g.moveTo(24, 71);
  g.lineTo(116, 71);
  g.stroke();
  // Wall clock with moving hands.
  g.beginPath();
  g.arc(300, 70, 26, 0, 7);
  ink(g, '#fff');
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(300, 70);
  g.lineTo(300 + Math.cos(t * 0.6 - 1.57) * 17, 70 + Math.sin(t * 0.6 - 1.57) * 17);
  g.moveTo(300, 70);
  g.lineTo(300 + Math.cos(t * 0.05) * 11, 70 + Math.sin(t * 0.05) * 11);
  g.stroke();
  // Counter top and cabinets.
  rr(g, -6, counterY, LW + 12, 18, 4);
  ink(g, '#e3a86b');
  g.fillStyle = '#9fd6c8';
  g.fillRect(0, counterY + 18, LW, lh - counterY);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  for (let x = 12; x < LW; x += 116) {
    rr(g, x, counterY + 32, 104, lh - counterY - 20, 10);
    g.stroke();
    g.beginPath();
    g.arc(x + 90, counterY + 60, 5, 0, 7);
    ink(g, '#ffd34d', 2.5);
  }
}

/** Kitchen scale: platform, dial with a needle and an LCD. */
export function drawScale(
  g: Ctx,
  lh: number,
  reading: number,
  dialMax: number,
  lcd: string | null,
  blind: boolean,
  notch: number | null,
) {
  const { counterY } = layout(lh);
  const cx = LW / 2;
  g.fillStyle = 'rgba(35,25,66,.15)';
  g.beginPath();
  g.ellipse(cx, counterY + 4, 120, 10, 0, 0, 7);
  g.fill();
  rr(g, cx - 112, counterY - 100, 224, 100, 22);
  ink(g, '#ff8fab');
  rr(g, cx - 98, counterY - 114, 196, 16, 8);
  ink(g, '#e8e6f0');
  // Dial.
  const dx = cx - 46;
  const dy = counterY - 50;
  g.beginPath();
  g.arc(dx, dy, 40, 0, 7);
  ink(g, '#fff');
  const a0 = -Math.PI * 0.75 - Math.PI / 2;
  const span = Math.PI * 1.5;
  g.strokeStyle = INK;
  for (let i = 0; i <= 20; i++) {
    const a = a0 + (span * i) / 20;
    const r0 = i % 5 === 0 ? 29 : 33;
    g.lineWidth = i % 5 === 0 ? 2.5 : 1.2;
    g.beginPath();
    g.moveTo(dx + Math.cos(a) * r0, dy + Math.sin(a) * r0);
    g.lineTo(dx + Math.cos(a) * 37, dy + Math.sin(a) * 37);
    g.stroke();
  }
  // End labels so the dial can be read without numbers in between.
  g.fillStyle = INK;
  g.font = 'bold 8px sans-serif';
  g.textAlign = 'center';
  g.fillText('0', dx + Math.cos(a0) * 21, dy + Math.sin(a0) * 21 + 3);
  g.fillText(
    dialMax >= 1000 ? `${dialMax / 1000}kg` : `${dialMax}g`,
    dx + Math.cos(a0 + span) * 19,
    dy + Math.sin(a0 + span) * 19 + 3,
  );
  g.textAlign = 'left';
  if (notch !== null && !blind) {
    // Target mark on the rim.
    const a = a0 + span * Math.min(1, notch / dialMax);
    g.fillStyle = '#2ec27e';
    g.strokeStyle = INK;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(dx + Math.cos(a) * 30, dy + Math.sin(a) * 30);
    g.lineTo(dx + Math.cos(a - 0.12) * 41, dy + Math.sin(a - 0.12) * 41);
    g.lineTo(dx + Math.cos(a + 0.12) * 41, dy + Math.sin(a + 0.12) * 41);
    g.closePath();
    g.fill();
    g.stroke();
  }
  if (!blind) {
    const f = Math.max(-0.03, Math.min(1.06, reading / dialMax));
    const a = a0 + span * f;
    g.strokeStyle = '#e5383b';
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(dx, dy);
    g.lineTo(dx + Math.cos(a) * 32, dy + Math.sin(a) * 32);
    g.stroke();
  } else {
    g.fillStyle = 'rgba(35,25,66,.75)';
    g.beginPath();
    g.arc(dx, dy, 38, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 22px sans-serif';
    g.textAlign = 'center';
    g.fillText('?', dx, dy + 8);
  }
  g.beginPath();
  g.arc(dx, dy, 4.5, 0, 7);
  ink(g, INK, 1);
  // LCD.
  rr(g, cx + 2, counterY - 70, 92, 38, 8);
  const off = blind || lcd === null;
  ink(g, off ? '#2b2d33' : '#304a36');
  g.fillStyle = off ? 'rgba(255,255,255,.2)' : '#b8ff9e';
  g.font = 'bold 20px monospace';
  g.textAlign = 'center';
  g.fillText(off ? '- - -' : lcd, cx + 48, counterY - 44);
  g.textAlign = 'left';
}

/** The bowl on the scale, filled in proportion to `fill` (0…1). */
export function drawBowl(g: Ctx, lh: number, fill: number, mat: Material) {
  const { platformY } = layout(lh);
  const cx = LW / 2;
  const w = 86;
  const h = 62;
  const top = platformY - h;
  const bowlPath = () => {
    g.beginPath();
    g.moveTo(cx - w, top);
    g.quadraticCurveTo(cx - w, platformY + 2, cx, platformY + 2);
    g.quadraticCurveTo(cx + w, platformY + 2, cx + w, top);
    g.closePath();
  };
  // Glass tint behind, then the grains pile clipped to the bowl, then the outline.
  bowlPath();
  g.fillStyle = 'rgba(126,200,227,.45)';
  g.fill();
  if (fill > 0.002) {
    g.save();
    bowlPath();
    g.clip();
    const k = Math.min(1, fill);
    const level = platformY - 4 - k * (h + 10);
    const hump = 6 + 16 * Math.min(1, k * 2);
    g.beginPath();
    g.moveTo(cx - w - 4, platformY + 4);
    g.lineTo(cx - w - 4, level + hump * 0.6);
    g.quadraticCurveTo(cx, level - hump, cx + w + 4, level + hump * 0.6);
    g.lineTo(cx + w + 4, platformY + 4);
    g.closePath();
    g.fillStyle = mat.colors[0];
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = mat.colors[1];
    g.stroke();
    g.fillStyle = mat.colors[1];
    for (let i = 0; i < 60; i++) {
      const x = cx - w + ((i * 37) % (2 * w));
      const y = level + 4 + ((i * 53) % 70);
      g.fillRect(x, y, 3, 2);
    }
    g.restore();
  }
  bowlPath();
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.stroke();
  g.beginPath();
  g.ellipse(cx, top, w, 9, 0, 0, 7);
  g.stroke();
}

/** The sack tipping over the bowl; tilt 0…1. */
export function drawSack(g: Ctx, lh: number, tilt: number, mat: Material, label: string) {
  const { spout } = layout(lh);
  g.save();
  g.translate(spout.x, spout.y);
  g.rotate(-0.5 - tilt * 0.55);
  rr(g, -26, -150, 70, 130, 18);
  ink(g, '#d9b98a');
  g.beginPath();
  g.moveTo(-10, -22);
  g.lineTo(26, -22);
  g.lineTo(14, 4);
  g.lineTo(2, 4);
  g.closePath();
  ink(g, '#c9a571');
  rr(g, -16, -118, 50, 40, 8);
  ink(g, '#fff6e9', 2);
  g.fillStyle = mat.colors[1];
  g.beginPath();
  g.arc(9, -98, 9, 0, 7);
  g.fill();
  g.restore();
  g.fillStyle = INK;
  g.font = 'bold 13px Kanit, sans-serif';
  g.textAlign = 'center';
  g.fillText(label, spout.x - 40, spout.y - 150);
  g.textAlign = 'left';
}

export function drawGrains(g: Ctx, grains: Grain[]) {
  for (const p of grains) {
    g.fillStyle = p.color;
    g.fillRect(p.x - 1.5, p.y - 2, 3, 4);
  }
}

/** Advance cosmetic grains; returns the survivors. */
export function stepGrains(grains: Grain[], dt: number, lh: number, gust: boolean): Grain[] {
  const { platformY, counterY } = layout(lh);
  const surface = platformY - 40;
  const out: Grain[] = [];
  for (const p of grains) {
    p.vy += 1900 * dt;
    if (gust) p.vx += 420 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const overBowl = Math.abs(p.x - LW / 2) < 80;
    if (p.inBowl && overBowl && p.y >= surface) continue;
    if (p.y >= counterY) continue;
    out.push(p);
  }
  return out;
}

const SIZE: Record<string, number> = { melon: 62, pineapple: 54, coconut: 48, mango: 40, corn: 40 };

/** Foods on a plate on the scale, newest on top. */
export function drawPlate(g: Ctx, lh: number, items: Food[]) {
  const { platformY } = layout(lh);
  const cx = LW / 2;
  g.beginPath();
  g.ellipse(cx, platformY - 4, 92, 13, 0, 0, 7);
  ink(g, '#ffffff');
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  items.forEach((f, i) => {
    const size = SIZE[f.def.id] ?? 32;
    const row = Math.floor(i / 4);
    const col = i % 4;
    const x = cx - 60 + col * 40 + (row % 2) * 20;
    const y = platformY - 6 - row * 24;
    g.font = `${size}px sans-serif`;
    g.fillText(f.def.emoji, x, y);
  });
  g.textAlign = 'left';
}

/** A cat sitting on the scale (cat twist); `k` 0…1 is how far it has jumped on. */
export function drawCat(g: Ctx, lh: number, k: number) {
  const { platformY } = layout(lh);
  g.font = '64px sans-serif';
  g.textAlign = 'center';
  g.fillText('🐈', LW / 2 + 70 - (1 - k) * 120, platformY - 6 - Math.sin(k * Math.PI) * 60);
  g.textAlign = 'left';
}

// ------------------------------------------------------------------ balance

const WEIGHT_COLOR: Record<number, string> = {
  1000: '#8b5cf6',
  500: '#3a86ff',
  200: '#2ec27e',
  100: '#ffc93c',
  50: '#ff6b3d',
  20: '#ff4d8d',
  10: '#9aa0a6',
};

function weightBlock(g: Ctx, x: number, y: number, grams: number) {
  const w = 18 + Math.sqrt(grams) * 1.1;
  const h = 10 + Math.sqrt(grams) * 0.45;
  rr(g, x - w / 2, y - h, w, h, 4);
  ink(g, WEIGHT_COLOR[grams] ?? '#ccc', 2);
  rr(g, x - w / 4, y - h - 5, w / 2, 6, 3);
  ink(g, WEIGHT_COLOR[grams] ?? '#ccc', 2);
  g.fillStyle = '#fff';
  g.font = `bold ${grams >= 100 ? 10 : 8}px sans-serif`;
  g.textAlign = 'center';
  g.fillText(grams >= 1000 ? '1kg' : String(grams), x, y - h / 2 + 3.5);
  g.textAlign = 'left';
  return h + 5;
}

/** Two-pan balance: mystery box on the left, chosen weights on the right. */
export function drawBalance(g: Ctx, lh: number, angle: number, weights: number[], cat: number) {
  const { counterY } = layout(lh);
  const cx = LW / 2;
  const pivotY = counterY - 250;
  const half = 122;
  // Base and post.
  rr(g, cx - 60, counterY - 18, 120, 18, 8);
  ink(g, '#c9a571');
  rr(g, cx - 9, pivotY, 18, counterY - 18 - pivotY, 6);
  ink(g, '#e3a86b');
  // Pointer under the pivot shows level.
  g.save();
  g.translate(cx, pivotY);
  g.rotate(angle);
  g.strokeStyle = '#e5383b';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, 80);
  g.stroke();
  rr(g, -half - 8, -7, 2 * half + 16, 14, 7);
  ink(g, '#ffd34d');
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, pivotY + 80, 26, Math.PI * 0.35, Math.PI * 0.65);
  g.stroke();
  g.beginPath();
  g.arc(cx, pivotY, 8, 0, 7);
  ink(g, '#fff6e9');
  const ends = [-1, 1].map((s) => ({
    x: cx + Math.cos(angle) * half * s,
    y: pivotY + Math.sin(angle) * half * s,
  }));
  ends.forEach((e, i) => {
    const panY = e.y + 96;
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(e.x, e.y);
    g.lineTo(e.x - 42, panY);
    g.moveTo(e.x, e.y);
    g.lineTo(e.x + 42, panY);
    g.stroke();
    if (i === 0) {
      // Mystery box.
      rr(g, e.x - 30, panY - 54, 60, 52, 6);
      ink(g, '#ff8fab');
      g.fillStyle = '#ffd34d';
      g.fillRect(e.x - 5, panY - 54, 10, 52);
      g.strokeStyle = INK;
      g.lineWidth = 2;
      g.strokeRect(e.x - 5, panY - 54, 10, 52);
      g.fillStyle = INK;
      g.font = 'bold 26px Mitr, sans-serif';
      g.textAlign = 'center';
      g.fillText('?', e.x + 18, panY - 20);
      g.textAlign = 'left';
      if (cat > 0) {
        g.font = '44px sans-serif';
        g.textAlign = 'center';
        g.fillText('🐈', e.x - 14, panY - 50 - Math.sin(cat * Math.PI) * 30);
        g.textAlign = 'left';
      }
    } else {
      // Weights in rows of three, heaviest at the bottom.
      const sorted = [...weights].sort((a, b) => b - a);
      let y = panY - 2;
      for (let r = 0; r < sorted.length; r += 3) {
        const row = sorted.slice(r, r + 3);
        let hMax = 0;
        row.forEach((wg, k) => {
          hMax = Math.max(hMax, weightBlock(g, e.x + (k - (row.length - 1) / 2) * 30, y, wg));
        });
        y -= hMax;
      }
    }
    g.beginPath();
    g.ellipse(e.x, panY, 50, 8, 0, 0, 7);
    ink(g, '#e8e6f0');
  });
}
