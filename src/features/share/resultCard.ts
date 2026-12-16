/**
 * Draws a shareable result card (1080×1350, the 4:5 size feeds and chats show whole)
 * onto a canvas. All art comes in as already-loaded images, so this stays synchronous.
 */
export const CARD_W = 1080;
export const CARD_H = 1350;

export interface CardRow {
  placement: number;
  name: string;
  score: string;
  color: string;
  avatar: HTMLImageElement | null;
}

export interface CardData {
  gameName: string;
  cover: string;
  art: HTMLImageElement | null;
  /** Shown instead of art when the game has none. */
  emoji: string;
  logo: HTMLImageElement | null;
  /** "Bank wins!" or "Bank scored 4200". */
  headline: string;
  /** Solo: the big score under the headline. */
  bigScore?: string;
  winners: { avatar: HTMLImageElement | null; color: string }[];
  rows: CardRow[];
  /** Small line above the headline: daily challenge, tournament match… */
  context?: string;
  badges: string[];
  date: string;
  footer: string;
  /** "+N more" when not every row fits. */
  more: (n: number) => string;
}

const INK = '#231942';
const SOFT = '#625c82';
const DISPLAY = (size: number) => `600 ${size}px Mitr, Kanit, system-ui, sans-serif`;
const SANS = (size: number, weight = 500) => `${weight} ${size}px Kanit, system-ui, sans-serif`;
const MEDALS = ['🥇', '🥈', '🥉'];

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Write text centred (or from x) shrinking the font until it fits maxW. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  size: number,
  font: (s: number) => string,
  min = 18,
) {
  let s = size;
  ctx.font = font(s);
  while (s > min && ctx.measureText(text).width > maxW) {
    s -= 2;
    ctx.font = font(s);
  }
  ctx.fillText(text, x, y, maxW);
}

/** Avatar in a white ring with the player's colour behind it. */
function drawAvatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  color: string,
  cx: number,
  cy: number,
  r: number,
) {
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, r + r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `${color}33`;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  if (img) ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

/** Simple seeded random so the confetti looks the same for the same result. */
function seeded(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function hash(text: string): number {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  return h;
}

export function drawResultCard(ctx: CanvasRenderingContext2D, d: CardData): void {
  ctx.textBaseline = 'alphabetic';

  // Background: cover colour, a soft light spot and confetti.
  ctx.fillStyle = d.cover;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const glow = ctx.createRadialGradient(CARD_W * 0.3, 160, 40, CARD_W * 0.3, 160, 900);
  glow.addColorStop(0, 'rgba(255,255,255,0.45)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const rnd = seeded(hash(d.gameName + d.headline + d.date));
  const confetti = ['#ff4d8d', '#ffc93c', '#3d7bff', '#22c58b', '#8b5cf6', '#ffffff'];
  for (let i = 0; i < 46; i++) {
    const x = rnd() * CARD_W;
    const y = rnd() * CARD_H;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * Math.PI);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = confetti[i % confetti.length]!;
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, 6 + rnd() * 6, 0, Math.PI * 2);
      ctx.fill();
    } else ctx.fillRect(-10, -4, 20 + rnd() * 10, 8);
    ctx.restore();
  }

  // Header: logo and date.
  if (d.logo) ctx.drawImage(d.logo, 60, 44, 84, 84);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.font = DISPLAY(52);
  ctx.fillText('PLAY', 160, 106);
  const playW = ctx.measureText('PLAY').width;
  ctx.fillStyle = '#ff4d8d';
  ctx.fillText('VERSE', 160 + playW, 106);
  ctx.fillStyle = INK;
  ctx.textAlign = 'right';
  ctx.font = SANS(32);
  ctx.fillText(d.date, CARD_W - 60, 100);

  // Main panel.
  const px = 60;
  const py = 168;
  const pw = CARD_W - 120;
  const ph = CARD_H - 168 - 120;
  ctx.save();
  ctx.shadowColor = 'rgba(35,25,66,0.28)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, px, py, pw, ph, 56);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  roundRect(ctx, px, py, pw, ph, 56);
  ctx.stroke();

  // Game art on its cover colour.
  const aw = 420;
  const ah = 252;
  const ax = (CARD_W - aw) / 2;
  const ay = py + 36;
  ctx.fillStyle = d.cover;
  roundRect(ctx, ax, ay, aw, ah, 36);
  ctx.fill();
  if (d.art) ctx.drawImage(d.art, ax + 10, ay + 6, aw - 20, ah - 12);
  else {
    ctx.textAlign = 'center';
    ctx.font = '150px system-ui, sans-serif';
    ctx.fillText(d.emoji, CARD_W / 2, ay + ah / 2 + 52);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  fitText(ctx, d.gameName, CARD_W / 2, ay + ah + 76, pw - 80, 58, DISPLAY);
  let y = ay + ah + 76;
  if (d.context) {
    ctx.fillStyle = SOFT;
    fitText(ctx, d.context, CARD_W / 2, y + 48, pw - 80, 30, (s) => SANS(s));
    y += 40;
  }

  // Winner avatars, overlapping like the Results page.
  const solo = !!d.bigScore;
  const wr = solo ? 100 : 62;
  const shown = d.winners.slice(0, 4);
  const step = wr * 1.55;
  const startX = CARD_W / 2 - ((shown.length - 1) * step) / 2;
  const wy = y + (solo ? 84 : 72) + wr + 8;
  shown.forEach((w, i) => drawAvatar(ctx, w.avatar, w.color, startX + i * step, wy, wr));
  ctx.font = `${solo ? 72 : 56}px system-ui, sans-serif`;
  ctx.fillText('👑', CARD_W / 2 + (shown.length > 1 ? 0 : wr * 0.75), wy - wr - 2);
  y = wy + wr + (solo ? 80 : 70);
  ctx.fillStyle = INK;
  fitText(ctx, d.headline, CARD_W / 2, y, pw - 80, solo ? 72 : 66, DISPLAY);

  if (d.bigScore) {
    y += 150;
    ctx.fillStyle = '#ff4d8d';
    fitText(ctx, d.bigScore, CARD_W / 2, y, pw - 80, 150, DISPLAY);
  }

  // Badges (new record, level-ups…) as pills.
  if (d.badges.length) {
    // Always inside the panel, even when the headline block ran long.
    y = Math.min(y + 34, py + ph - 40 - 56);
    ctx.font = SANS(30);
    const pad = 26;
    const gap = 14;
    const widths = d.badges.map((b) => ctx.measureText(b).width + pad * 2);
    let bx = CARD_W / 2 - (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)) / 2;
    d.badges.forEach((b, i) => {
      ctx.fillStyle = '#ffc93c';
      roundRect(ctx, bx, y, widths[i]!, 56, 28);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.textAlign = 'left';
      ctx.fillText(b, bx + pad, y + 39);
      bx += widths[i]! + gap;
    });
    ctx.textAlign = 'center';
    y += 56;
  }

  // Standings.
  if (d.rows.length > 1) {
    y += 34;
    const bottom = py + ph - 24;
    // Rows shrink (down to 50px) so bigger groups still fit on the card.
    const rowH = Math.max(50, Math.min(74, Math.floor((bottom - y) / d.rows.length)));
    const fits = Math.max(1, Math.floor((bottom - y) / rowH));
    const rows = d.rows.length > fits ? d.rows.slice(0, fits - 1) : d.rows;
    const rx = px + 50;
    const rw = pw - 100;
    rows.forEach((r, i) => {
      const ry = y + i * rowH;
      ctx.fillStyle = r.placement === 1 ? '#fff4cc' : '#f5f4fa';
      roundRect(ctx, rx, ry, rw, rowH - 12, 24);
      ctx.fill();
      const mid = ry + (rowH - 12) / 2;
      ctx.textAlign = 'center';
      ctx.font =
        r.placement <= 3
          ? `${Math.round(40 * (rowH / 74))}px system-ui, sans-serif`
          : DISPLAY(Math.round(34 * (rowH / 74)));
      ctx.fillStyle = SOFT;
      ctx.fillText(MEDALS[r.placement - 1] ?? String(r.placement), rx + 44, mid + 14 * (rowH / 74));
      const k = rowH / 74;
      drawAvatar(ctx, r.avatar, r.color, rx + 118, mid, 24 * k);
      ctx.textAlign = 'left';
      ctx.fillStyle = INK;
      fitText(ctx, r.name, rx + 160, mid + 12 * k, rw - 160 - 250, Math.round(34 * k), (s) => SANS(s));
      ctx.textAlign = 'right';
      ctx.font = DISPLAY(Math.round(38 * k));
      ctx.fillText(r.score, rx + rw - 28, mid + 14 * k, 240);
    });
    if (rows.length < d.rows.length) {
      ctx.textAlign = 'center';
      ctx.fillStyle = SOFT;
      ctx.font = SANS(30);
      ctx.fillText(d.more(d.rows.length - rows.length), CARD_W / 2, y + rows.length * rowH + 30);
    }
  }

  // Footer.
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  fitText(ctx, d.footer, CARD_W / 2, CARD_H - 50, CARD_W - 120, 34, (s) => SANS(s));
}

/** Load an SVG element (already in the page) as an image the canvas can draw. */
export function svgToImage(
  svg: SVGSVGElement | null,
  size?: { w: number; h: number },
): Promise<HTMLImageElement | null> {
  if (!svg) return Promise.resolve(null);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (size) {
    clone.setAttribute('width', String(size.w));
    clone.setAttribute('height', String(size.h));
  }
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
