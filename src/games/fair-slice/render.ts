import { centroid, side, type Line, type Pt, type Shape } from './logic';

/**
 * Fair Slice drawing, in the app's sticker style. Logical units: 360 wide, as tall as
 * the screen's aspect needs. Shapes live in shape space and are placed with a centre,
 * a scale and a rotation (the spin twist turns them).
 */

type Ctx = CanvasRenderingContext2D;

export const LW = 360;
const INK = '#231942';

export interface View {
  c: Pt;
  s: number;
  rot: number;
}

export function viewFor(lh: number, rot: number): View {
  return { c: [LW / 2, Math.round(lh * 0.47)], s: Math.min(128, lh * 0.25), rot };
}

export function toScreen(v: View, [x, y]: Pt, off: Pt = [0, 0]): Pt {
  const px = x + off[0];
  const py = y + off[1];
  const cos = Math.cos(v.rot);
  const sin = Math.sin(v.rot);
  return [v.c[0] + v.s * (px * cos - py * sin), v.c[1] + v.s * (px * sin + py * cos)];
}

function path(g: Ctx, v: View, pts: readonly Pt[], off?: Pt, close = true) {
  g.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = toScreen(v, p, off);
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  });
  if (close) g.closePath();
}

export function drawTable(g: Ctx, lh: number) {
  g.fillStyle = '#c98b5a';
  g.fillRect(0, 0, LW, lh);
  g.strokeStyle = 'rgba(90,50,20,.25)';
  g.lineWidth = 2;
  for (let y = 0; y < lh; y += 46) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(LW, y);
    g.stroke();
  }
  g.strokeStyle = 'rgba(90,50,20,.12)';
  g.lineWidth = 1;
  for (let i = 0; i < 30; i++) {
    const y = (i * 53) % lh;
    const x = (i * 97) % LW;
    g.beginPath();
    g.moveTo(x, y + 10);
    g.quadraticCurveTo(x + 40, y + 4, x + 80, y + 12);
    g.stroke();
  }
  // Cutting board.
  const v = viewFor(lh, 0);
  const w = v.s * 2.7;
  const h = v.s * 2.7;
  const x = v.c[0] - w / 2;
  const y = v.c[1] - h / 2;
  g.fillStyle = 'rgba(35,25,66,.18)';
  roundRect(g, x + 6, y + 8, w, h, 26);
  g.fill();
  roundRect(g, x, y, w, h, 26);
  g.fillStyle = '#f3d9a8';
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.stroke();
  g.strokeStyle = 'rgba(160,110,60,.22)';
  g.lineWidth = 1.5;
  for (let k = 1; k < 7; k++) {
    g.beginPath();
    g.moveTo(x + 14, y + (h * k) / 7);
    g.quadraticCurveTo(x + w / 2, y + (h * k) / 7 + 6, x + w - 14, y + (h * k) / 7 - 2);
    g.stroke();
  }
  g.beginPath();
  g.arc(x + w - 22, y + 22, 7, 0, 7);
  g.fillStyle = '#c98b5a';
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.stroke();
}

function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export interface PieceView {
  poly: Pt[];
  /** Offset in shape space (pieces slide apart after the cut). */
  off: Pt;
}

/** The shape, whole or in pieces. `alpha` fades it (ghost twist). */
export function drawShape(
  g: Ctx,
  v: View,
  shape: Shape,
  parts: PieceView[] | null,
  alpha = 1,
  lines: Line[] = [],
) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha;
  const list = parts ?? [{ poly: shape.poly, off: [0, 0] as Pt }];
  for (const part of list) {
    if (part.poly.length < 3) continue;
    // Shadow.
    g.save();
    g.translate(4, 6);
    path(g, v, part.poly, part.off);
    g.fillStyle = 'rgba(35,25,66,.18)';
    g.fill();
    g.restore();
    path(g, v, part.poly, part.off);
    g.fillStyle = shape.fill;
    g.fill();
    g.save();
    path(g, v, part.poly, part.off);
    g.clip();
    for (const f of shape.decor.fills) {
      path(g, v, f.pts, part.off);
      g.fillStyle = f.color;
      g.fill();
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const st of shape.decor.strokes) {
      path(g, v, st.pts, part.off, false);
      g.strokeStyle = st.color;
      g.lineWidth = Math.max(1, st.w * v.s);
      g.stroke();
    }
    for (const d of shape.decor.dots) {
      const [x, y] = toScreen(v, d.p, part.off);
      g.beginPath();
      g.arc(x, y, Math.max(1, d.r * v.s), 0, 7);
      g.fillStyle = d.color;
      g.fill();
    }
    g.restore();
    path(g, v, part.poly, part.off);
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.lineJoin = 'round';
    g.stroke();
  }
  // Toppings sit on the piece on their side of the cut.
  for (const tp of shape.toppings) {
    let off: Pt = [0, 0];
    if (parts && lines[0]) off = side(lines[0], tp) > 0 ? parts[0]!.off : parts[1]!.off;
    const [x, y] = toScreen(v, tp, off);
    const r = v.s * 0.12;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fillStyle = '#d63b3b';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath();
    g.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, 7);
    g.fill();
  }
  g.restore();
}

/** Where a straight line through a and b crosses the screen edges. */
function spanLine(a: Pt, b: Pt, lh: number): [Pt, Pt] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const k = (LW + lh) / len;
  return [
    [a[0] - dx * k, a[1] - dy * k],
    [a[0] + dx * k, a[1] + dy * k],
  ];
}

/** The knife guide while dragging (dashed), or the slash just after a cut. */
export function drawCutLine(g: Ctx, lh: number, a: Pt, b: Pt, kind: 'guide' | 'slash', fade = 1) {
  const [p, q] = spanLine(a, b, lh);
  g.save();
  g.lineCap = 'round';
  if (kind === 'guide') {
    g.setLineDash([10, 8]);
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.lineTo(q[0], q[1]);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
    g.strokeStyle = '#fff';
    g.lineWidth = 2.5;
    g.stroke();
  } else {
    g.globalAlpha = fade;
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.shadowColor = '#fff';
    g.shadowBlur = 12;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.lineTo(q[0], q[1]);
    g.stroke();
  }
  g.restore();
}

/** A finished first cut (quarters): stays on screen as a thin line in shape space. */
export function drawPlannedCut(g: Ctx, v: View, l: Line, lh: number) {
  const a = toScreen(v, l.a);
  const b = toScreen(v, l.b);
  const [p, q] = spanLine(a, b, lh);
  g.save();
  g.strokeStyle = 'rgba(35,25,66,.6)';
  g.lineWidth = 2.5;
  g.setLineDash([6, 6]);
  g.beginPath();
  g.moveTo(p[0], p[1]);
  g.lineTo(q[0], q[1]);
  g.stroke();
  g.restore();
}

/** Percent labels on each piece. */
export function drawShares(
  g: Ctx,
  v: View,
  parts: PieceView[],
  values: number[],
  good: (pct: number) => boolean,
) {
  parts.forEach((part, i) => {
    if (part.poly.length < 3 || values[i] === undefined) return;
    const [x, y] = toScreen(v, centroid(part.poly), part.off);
    const text = `${values[i]!.toFixed(1)}%`;
    g.font = 'bold 16px Mitr, Kanit, sans-serif';
    const w = g.measureText(text).width + 16;
    roundRect(g, x - w / 2, y - 14, w, 26, 13);
    g.fillStyle = good(values[i]!) ? '#2ec27e' : '#ffffff';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = good(values[i]!) ? '#fff' : INK;
    g.textAlign = 'center';
    g.fillText(text, x, y + 5);
    g.textAlign = 'left';
  });
}
