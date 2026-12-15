import type { BallId } from './balls';
import { REACH } from './sim';

/**
 * Hand-drawn (canvas) look of every ball, drawn at the origin with radius `r`.
 * The same code draws the balls in the arena and on the pick cards, so a ball looks
 * the same everywhere. `s` carries live state (heat, shell, facing…) where it exists.
 *
 * Style: glossy cartoon spheres. Every ball is a shaded sphere (light top-left,
 * dark bottom-right), a thick dark outline, a big soft highlight with a small sparkle,
 * a faint rim light along the bottom, and one bold icon in the middle. Special balls
 * get a coloured glow around them.
 */
export interface BallLook {
  /** Seconds, for idle animation. */
  t: number;
  /** Direction of travel or aim (radians). */
  facing: number;
  heat: number;
  shell: number;
  hiding: boolean;
  stored: number;
  hatched: boolean;
  lives: number;
  bladeAngle: number;
  gacha: string | null;
  dashing: boolean;
  /** Magnet pole. */
  polarity: 'pull' | 'push';
  /** Ghost is a passing spirit right now. */
  phasing: boolean;
  /** Bomb fuse left, 1 = just lit, 0 = about to blow. */
  fuse: number;
  /** Pufferfish is puffed up. */
  puffed: boolean;
  /** Tornado is spinning. */
  spinning: boolean;
  /** Basketball wall bounces stored. */
  stacks: number;
  /** Mask has used its swap. */
  masked: boolean;
  /** Drum beats stored. */
  beats: number;
  /** Raccoon steals so far. */
  steals: number;
  /** Seer can see the next attack coming. */
  foresight: boolean;
  /** Samurai is in its draw-sword stance. */
  stance: boolean;
  /** Energy wave charge, 0 (idle) to 1 (about to fire). */
  charging: number;
  /** Barrier is up. */
  shielded: boolean;
  /** Kangaroo leap, 0 (on the ground) to 1 (landing). */
  jump: number;
  /** Dice: the face waiting for the next hit (0 = none yet). */
  face: number;
  /** Coin: the latest flip. */
  coin: 'heads' | 'tails' | null;
  /** Sniper aim, 0 (not aiming) to 1 (about to fire). */
  aiming: number;
  /** Watermelon has burst open. */
  split: boolean;
}

export const IDLE_LOOK: BallLook = {
  t: 0,
  facing: -Math.PI / 2,
  heat: 0,
  shell: 40,
  hiding: false,
  stored: 0,
  hatched: false,
  lives: 2,
  bladeAngle: 0.4,
  gacha: null,
  dashing: false,
  polarity: 'pull',
  phasing: false,
  fuse: 0.7,
  puffed: false,
  spinning: false,
  stacks: 0,
  masked: false,
  beats: 0,
  steals: 0,
  foresight: false,
  stance: true,
  charging: 0,
  shielded: false,
  jump: 0,
  face: 6,
  coin: 'heads',
  aiming: 0,
  split: false,
};

type G = CanvasRenderingContext2D;
const INK = '#1d1537';
const FONT = "'Chakra Petch', Kanit, sans-serif";

function circle(g: G, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

function dot(g: G, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  circle(g, x, y, r);
  g.fill();
}

/** Soft coloured aura behind a special ball. */
function glow(g: G, r: number, color: string, strength = 1) {
  const grad = g.createRadialGradient(0, 0, r * 0.8, 0, 0, r * (1.45 + 0.25 * strength));
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = Math.min(1, 0.75 * strength);
  g.fillStyle = grad;
  circle(g, 0, 0, r * (1.45 + 0.25 * strength));
  g.fill();
  g.globalAlpha = 1;
}

/** The shaded sphere body. */
function body(g: G, r: number, light: string, base: string, dark: string) {
  const grad = g.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.05, -r * 0.1, -r * 0.1, r * 1.2);
  grad.addColorStop(0, light);
  grad.addColorStop(0.45, base);
  grad.addColorStop(1, dark);
  g.fillStyle = grad;
  circle(g, 0, 0, r);
  g.fill();
}

/** Clip further drawing to the ball, run `fn`, then restore. */
function inside(g: G, r: number, fn: () => void) {
  g.save();
  circle(g, 0, 0, r * 0.995);
  g.clip();
  fn();
  g.restore();
}

/** Outline, bottom rim light, big highlight and sparkle: the finish every ball gets. */
function finish(g: G, r: number, opts: { shine?: number; rim?: string } = {}) {
  const shine = opts.shine ?? 1;
  inside(g, r, () => {
    // Rim light along the bottom edge.
    g.strokeStyle = opts.rim ?? 'rgba(255,255,255,0.28)';
    g.lineWidth = r * 0.12;
    g.beginPath();
    g.arc(0, 0, r * 0.9, Math.PI * 0.2, Math.PI * 0.8);
    g.stroke();
    // Big soft highlight.
    const hx = -r * 0.36;
    const hy = -r * 0.44;
    const hl = g.createRadialGradient(hx, hy, 0, hx, hy, r * 0.42);
    hl.addColorStop(0, `rgba(255,255,255,${0.85 * shine})`);
    hl.addColorStop(0.6, `rgba(255,255,255,${0.35 * shine})`);
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl;
    g.beginPath();
    g.ellipse(hx, hy, r * 0.42, r * 0.28, -0.6, 0, Math.PI * 2);
    g.fill();
  });
  dot(g, -r * 0.5, -r * 0.56, r * 0.1, `rgba(255,255,255,${0.95 * shine})`);
  dot(g, -r * 0.68, -r * 0.26, r * 0.05, `rgba(255,255,255,${0.7 * shine})`);
  // Thick dark outline.
  g.strokeStyle = INK;
  g.lineWidth = r * 0.13;
  circle(g, 0, 0, r);
  g.stroke();
}

/** Fill + outline a path built by `path` (for icons). */
function icon(g: G, r: number, fill: string, path: () => void, line = 0.07) {
  g.beginPath();
  path();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = r * line;
  g.lineJoin = 'round';
  g.stroke();
}

function starPath(g: G, x: number, y: number, R: number, k = 0.45, spikes = 5, rot = -Math.PI / 2) {
  for (let i = 0; i < spikes * 2; i++) {
    const a = rot + (i * Math.PI) / spikes;
    const rr = i % 2 ? R * k : R;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

function eyes(g: G, r: number, look: number, angry = false, y = -0.05) {
  const ex = Math.cos(look) * r * 0.07;
  const ey = Math.sin(look) * r * 0.07;
  for (const sx of [-1, 1]) {
    g.fillStyle = '#fff';
    g.strokeStyle = INK;
    g.lineWidth = r * 0.06;
    g.beginPath();
    g.ellipse(sx * r * 0.27, r * y, r * 0.16, r * 0.19, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    dot(g, sx * r * 0.27 + ex, r * (y + 0.02) + ey, r * 0.085, INK);
    dot(g, sx * r * 0.27 + ex - r * 0.03, r * (y - 0.02) + ey, r * 0.03, '#fff');
    if (angry) {
      g.strokeStyle = INK;
      g.lineWidth = r * 0.08;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(sx * r * 0.46, r * (y - 0.3));
      g.lineTo(sx * r * 0.12, r * (y - 0.2));
      g.stroke();
      g.lineCap = 'butt';
    }
  }
}

/** Warm skin-tone sphere (the anime characters' faces). */
function skin(g: G, r: number) {
  body(g, r, '#fff4ea', '#fcd9bd', '#c98b6b');
  // Rosy cheeks.
  for (const sx of [-1, 1]) dot(g, sx * r * 0.48, r * 0.28, r * 0.12, 'rgba(244,114,182,0.3)');
}

/** Big anime eyes: tall, coloured iris, two catch-lights; brows when fierce. */
function animeEyes(
  g: G,
  r: number,
  look: number,
  iris: string,
  opts: { angry?: boolean; y?: number; glow?: number } = {},
) {
  const y = r * (opts.y ?? 0);
  const ex = Math.cos(look) * r * 0.05;
  const ey = Math.sin(look) * r * 0.05;
  for (const sx of [-1, 1]) {
    const cx = sx * r * 0.3;
    g.fillStyle = '#fff';
    g.strokeStyle = INK;
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.ellipse(cx, y, r * 0.17, r * 0.23, 0, 0, Math.PI * 2);
    g.fill();
    const grad = g.createLinearGradient(0, y - r * 0.2, 0, y + r * 0.2);
    grad.addColorStop(0, INK);
    grad.addColorStop(0.45, iris);
    grad.addColorStop(1, '#ffffff');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(cx + ex, y + ey + r * 0.02, r * 0.13, r * 0.18, 0, 0, Math.PI * 2);
    g.fill();
    if (opts.glow) {
      g.fillStyle = `rgba(165,243,252,${0.7 * opts.glow})`;
      g.beginPath();
      g.ellipse(cx + ex, y + ey + r * 0.02, r * 0.13, r * 0.18, 0, 0, Math.PI * 2);
      g.fill();
    }
    dot(g, cx + ex, y + ey + r * 0.02, r * 0.06, INK);
    dot(g, cx + ex - r * 0.05, y + ey - r * 0.07, r * 0.05, '#fff');
    dot(g, cx + ex + r * 0.05, y + ey + r * 0.08, r * 0.025, '#fff');
    // Upper lash line.
    g.lineWidth = r * 0.07;
    g.beginPath();
    g.ellipse(cx, y, r * 0.17, r * 0.23, 0, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
    if (opts.angry) {
      g.lineWidth = r * 0.07;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(sx * r * 0.5, y - r * 0.33);
      g.lineTo(sx * r * 0.14, y - r * 0.24);
      g.stroke();
      g.lineCap = 'butt';
    }
  }
}

/** A hood over the top of the head, open at the face. */
function hood(g: G, r: number, dark: string, light: string) {
  const grad = g.createLinearGradient(0, -r * 1.1, 0, r);
  grad.addColorStop(0, light);
  grad.addColorStop(1, dark);
  g.fillStyle = grad;
  g.strokeStyle = INK;
  g.lineWidth = r * 0.06;
  g.beginPath();
  g.arc(0, 0, r * 1.08, Math.PI * 0.92, Math.PI * 2.08);
  g.quadraticCurveTo(r * 0.85, -r * 0.55, 0, -r * 0.62);
  g.quadraticCurveTo(-r * 0.85, -r * 0.55, -r * 1.07, r * 0.08);
  g.closePath();
  g.fill();
  g.stroke();
}

const ART: Record<BallId, (g: G, r: number, s: BallLook) => void> = {
  chili(g, r, s) {
    const hot = Math.min(1, s.heat / 4);
    if (hot > 0) glow(g, r, '#ff6a1a', 0.5 + hot);
    body(g, r, '#ff8a7a', hot > 0.6 ? '#ff2e1f' : '#e5323f', '#7a0f1c');
    inside(g, r, () => {
      // Lava cracks glow through as it heats up.
      if (hot > 0.3) {
        g.strokeStyle = `rgba(255,214,102,${hot})`;
        g.lineWidth = r * 0.08;
        g.beginPath();
        g.moveTo(-r * 0.9, r * 0.3);
        g.lineTo(-r * 0.4, r * 0.45);
        g.lineTo(-r * 0.1, r * 0.8);
        g.moveTo(r * 0.3, r * 0.9);
        g.lineTo(r * 0.5, r * 0.35);
        g.lineTo(r * 0.95, r * 0.2);
        g.stroke();
      }
    });
    // Chili pepper icon.
    g.save();
    g.rotate(-0.35);
    g.scale(1.3, 1.3);
    icon(g, r, '#ff4d3d', () => {
      g.moveTo(-r * 0.18, -r * 0.32);
      g.quadraticCurveTo(r * 0.38, -r * 0.3, r * 0.22, r * 0.2);
      g.quadraticCurveTo(r * 0.1, r * 0.55, -r * 0.05, r * 0.62);
      g.quadraticCurveTo(r * 0.02, r * 0.2, -r * 0.3, -r * 0.1);
      g.closePath();
    });
    icon(g, r, '#3ccf6e', () => {
      g.moveTo(-r * 0.32, -r * 0.34);
      g.quadraticCurveTo(-r * 0.05, -r * 0.52, r * 0.08, -r * 0.3);
      g.quadraticCurveTo(-r * 0.12, -r * 0.24, -r * 0.32, -r * 0.34);
    });
    g.strokeStyle = INK;
    g.lineWidth = r * 0.07;
    g.beginPath();
    g.moveTo(-r * 0.12, -r * 0.4);
    g.quadraticCurveTo(-r * 0.1, -r * 0.62, r * 0.08, -r * 0.66);
    g.stroke();
    g.restore();
    finish(g, r);
  },
  dagger(g, r, s) {
    // Long orbiting blades, reaching well beyond the ball (as far as they cut).
    const tip = r * REACH.blade;
    for (let i = 0; i < 3; i++) {
      g.save();
      g.rotate(s.bladeAngle + (i * Math.PI * 2) / 3);
      icon(g, r, '#eef4fb', () => {
        g.moveTo(r * 0.95, -r * 0.16);
        g.lineTo(tip - r * 0.45, -r * 0.2);
        g.lineTo(tip, 0);
        g.lineTo(tip - r * 0.45, r * 0.08);
        g.lineTo(r * 0.95, r * 0.12);
        g.closePath();
      });
      // A bright edge down the blade.
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = r * 0.05;
      g.beginPath();
      g.moveTo(r * 1.1, -r * 0.1);
      g.lineTo(tip - r * 0.35, -r * 0.13);
      g.stroke();
      icon(g, r, '#f4a52a', () => g.rect(r * 0.78, -r * 0.24, r * 0.18, r * 0.48));
      g.restore();
    }
    body(g, r, '#f1f5fb', '#9aa6ba', '#3b4457');
    // Crossed swords icon.
    for (const sx of [-1, 1]) {
      g.save();
      g.rotate(sx * Math.PI * 0.25);
      icon(g, r, '#ffffff', () => {
        g.moveTo(-r * 0.07, r * 0.25);
        g.lineTo(-r * 0.07, -r * 0.45);
        g.lineTo(0, -r * 0.58);
        g.lineTo(r * 0.07, -r * 0.45);
        g.lineTo(r * 0.07, r * 0.25);
        g.closePath();
      });
      icon(g, r, '#f4a52a', () => g.rect(-r * 0.2, r * 0.22, r * 0.4, r * 0.1));
      icon(g, r, '#7a4a22', () => g.rect(-r * 0.06, r * 0.32, r * 0.12, r * 0.2));
      g.restore();
    }
    finish(g, r);
  },
  rocket(g, r, s) {
    if (s.dashing) glow(g, r, '#ff9d2e', 1);
    g.save();
    g.rotate(s.facing + Math.PI / 2);
    if (s.dashing) {
      const fl = g.createLinearGradient(0, r * 0.6, 0, r * 2.3);
      fl.addColorStop(0, '#fff3a0');
      fl.addColorStop(0.4, '#ffb13d');
      fl.addColorStop(1, 'rgba(255,80,30,0)');
      g.fillStyle = fl;
      g.beginPath();
      g.moveTo(-r * 0.45, r * 0.7);
      g.quadraticCurveTo(0, r * (2.4 + Math.sin(s.t * 40) * 0.2), r * 0.45, r * 0.7);
      g.fill();
    }
    for (const sx of [-1, 1])
      icon(g, r, '#ff4d6d', () => {
        g.moveTo(sx * r * 0.62, r * 0.25);
        g.lineTo(sx * r * 1.28, r * 1.05);
        g.lineTo(sx * r * 0.3, r * 0.88);
        g.closePath();
      });
    g.restore();
    body(g, r, '#c7b6ff', '#7651f5', '#2e1b8a');
    g.save();
    g.rotate(s.facing + Math.PI / 2);
    // Rocket icon: white body, red nose, porthole.
    icon(g, r, '#ffffff', () => {
      g.moveTo(0, -r * 0.62);
      g.quadraticCurveTo(r * 0.36, -r * 0.3, r * 0.26, r * 0.42);
      g.lineTo(-r * 0.26, r * 0.42);
      g.quadraticCurveTo(-r * 0.36, -r * 0.3, 0, -r * 0.62);
    });
    icon(g, r, '#ff4d6d', () => {
      g.moveTo(0, -r * 0.62);
      g.quadraticCurveTo(r * 0.22, -r * 0.45, r * 0.27, -r * 0.3);
      g.lineTo(-r * 0.27, -r * 0.3);
      g.quadraticCurveTo(-r * 0.22, -r * 0.45, 0, -r * 0.62);
    });
    icon(g, r, '#7dd3fc', () => g.arc(0, 0, r * 0.15, 0, Math.PI * 2));
    g.restore();
    finish(g, r);
  },
  coconut(g, r, s) {
    if (s.shell <= 0) {
      body(g, r, '#ffffff', '#f3efe4', '#c9bea4');
      inside(g, r, () => {
        g.strokeStyle = '#6b3f22';
        g.lineWidth = r * 0.22;
        circle(g, 0, 0, r);
        g.stroke();
      });
      // Coconut water drop icon.
      icon(g, r, '#bfe8ff', () => {
        g.moveTo(0, -r * 0.4);
        g.quadraticCurveTo(r * 0.32, 0, r * 0.2, r * 0.2);
        g.arc(0, r * 0.18, r * 0.2, 0, Math.PI);
        g.quadraticCurveTo(-r * 0.32, 0, 0, -r * 0.4);
      });
    } else {
      body(g, r, '#d39b6a', '#8a5532', '#3d2010');
      inside(g, r, () => {
        g.strokeStyle = 'rgba(40,18,6,0.45)';
        g.lineWidth = r * 0.05;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          g.beginPath();
          g.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
          g.quadraticCurveTo(
            Math.cos(a + 0.2) * r * 0.8,
            Math.sin(a + 0.2) * r * 0.8,
            Math.cos(a + 0.35) * r,
            Math.sin(a + 0.35) * r,
          );
          g.stroke();
        }
      });
      for (const [x, y] of [
        [-0.2, -0.18],
        [0.2, -0.18],
        [0, 0.14],
      ])
        icon(g, r, '#2b170b', () => g.arc(r * x!, r * y!, r * 0.11, 0, Math.PI * 2), 0.04);
      if (s.shell < 20) {
        g.strokeStyle = '#ffe7c2';
        g.lineWidth = r * 0.07;
        g.beginPath();
        g.moveTo(-r * 0.72, -r * 0.42);
        g.lineTo(-r * 0.3, -r * 0.05);
        g.lineTo(-r * 0.46, r * 0.36);
        g.lineTo(-r * 0.12, r * 0.72);
        g.stroke();
      }
    }
    finish(g, r, { shine: 0.8 });
  },
  turtle(g, r, s) {
    if (s.hiding) glow(g, r, '#4ade80', 1);
    if (!s.hiding) {
      const hx = Math.cos(s.facing) * r * 1.02;
      const hy = Math.sin(s.facing) * r * 1.02;
      for (const k of [0.8, -0.8, 2.4, -2.4])
        icon(g, r, '#9be3a8', () =>
          g.arc(
            Math.cos(s.facing + k) * r * 0.95,
            Math.sin(s.facing + k) * r * 0.95,
            r * 0.2,
            0,
            Math.PI * 2,
          ),
        );
      icon(g, r, '#9be3a8', () => g.arc(hx, hy, r * 0.3, 0, Math.PI * 2));
      dot(g, hx + Math.cos(s.facing) * r * 0.1, hy + Math.sin(s.facing) * r * 0.1, r * 0.06, INK);
    }
    body(g, r, '#8ff0a8', s.hiding ? '#1f8a49' : '#29a35a', '#0d4d27');
    // Shell plates.
    const hex = (cx: number, cy: number, rr: number, fill: string) =>
      icon(
        g,
        r,
        fill,
        () => {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
            g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          }
          g.closePath();
        },
        0.05,
      );
    inside(g, r, () => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        hex(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.3, 'rgba(255,255,255,0.12)');
      }
    });
    hex(0, 0, r * 0.38, s.hiding ? '#bbf7d0' : '#56c97a');
    if (s.hiding && s.stored > 0) {
      g.fillStyle = INK;
      g.font = `700 ${r * 0.5}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(Math.round(s.stored)), 0, r * 0.03);
    }
    finish(g, r);
  },
  brick(g, r) {
    body(g, r, '#f2a07a', '#c4572d', '#6e2612');
    inside(g, r, () => {
      g.strokeStyle = 'rgba(255,232,210,0.9)';
      g.lineWidth = r * 0.09;
      for (let row = -2; row <= 2; row++) {
        const y = row * r * 0.42;
        g.beginPath();
        g.moveTo(-r, y);
        g.lineTo(r, y);
        g.stroke();
        for (let c = -2; c <= 2; c++) {
          const x = c * r * 0.6 + (row % 2 ? r * 0.3 : 0);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y + r * 0.42);
          g.stroke();
        }
      }
    });
    eyes(g, r, 0, true, 0.05);
    finish(g, r, { shine: 0.7 });
  },
  math(g, r, s) {
    body(g, r, '#8cc4ff', '#2f7bea', '#0b3a8f');
    inside(g, r, () => {
      g.save();
      g.rotate(s.t * 0.8);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.font = `700 ${r * 0.36}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      ['+', '−', '×', '÷'].forEach((sym, i) => {
        const a = (i / 4) * Math.PI * 2;
        g.fillText(sym, Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
      });
      g.restore();
    });
    g.font = `700 ${r * 0.95}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = r * 0.12;
    g.strokeStyle = INK;
    g.lineJoin = 'round';
    g.strokeText('?', 0, r * 0.06);
    g.fillStyle = '#ffd166';
    g.fillText('?', 0, r * 0.06);
    finish(g, r);
  },
  mirror(g, r, s) {
    glow(g, r, '#bfdbfe', 0.6);
    body(g, r, '#ffffff', '#a8c4ec', '#3f5f94');
    // Gem facets.
    inside(g, r, () => {
      const facets: [number, number][] = [
        [0, -1],
        [0.87, -0.5],
        [0.87, 0.5],
        [0, 1],
        [-0.87, 0.5],
        [-0.87, -0.5],
      ];
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = r * 0.05;
      for (const [x, y] of facets) {
        g.beginPath();
        g.moveTo(x * r * 0.45, y * r * 0.45);
        g.lineTo(x * r, y * r);
        g.stroke();
      }
      icon(
        g,
        r,
        'rgba(255,255,255,0.35)',
        () => {
          for (const [x, y] of facets) g.lineTo(x * r * 0.45, y * r * 0.45);
          g.closePath();
        },
        0.04,
      );
      // Sweeping shine.
      const x = ((s.t * 0.6) % 2) * r * 3 - r * 2;
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.beginPath();
      g.moveTo(x, -r);
      g.lineTo(x + r * 0.3, -r);
      g.lineTo(x - r * 0.3, r);
      g.lineTo(x - r * 0.6, r);
      g.closePath();
      g.fill();
    });
    finish(g, r);
  },
  blackhole(g, r, s) {
    glow(g, r, '#8b5cf6', 1.4);
    // Flickering purple flames around it.
    g.save();
    g.rotate(s.t * 1.5);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const len = r * (1.25 + Math.sin(s.t * 6 + i * 1.7) * 0.1);
      g.fillStyle = i % 2 ? '#a855f7' : '#7c3aed';
      g.beginPath();
      g.moveTo(Math.cos(a - 0.25) * r * 0.9, Math.sin(a - 0.25) * r * 0.9);
      g.quadraticCurveTo(
        Math.cos(a) * len * 1.05,
        Math.sin(a) * len * 1.05,
        Math.cos(a + 0.25) * r * 0.9,
        Math.sin(a + 0.25) * r * 0.9,
      );
      g.fill();
    }
    g.restore();
    body(g, r, '#6d28d9', '#2a0f5c', '#07020f');
    // Swirl icon.
    inside(g, r, () => {
      g.save();
      g.rotate(-s.t * 2.5);
      g.strokeStyle = '#c084fc';
      g.lineCap = 'round';
      for (let arm = 0; arm < 2; arm++) {
        g.lineWidth = r * 0.13;
        g.beginPath();
        for (let i = 0; i <= 30; i++) {
          const f = i / 30;
          const a = arm * Math.PI + f * Math.PI * 1.6;
          const rr = r * (0.1 + f * 0.65);
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.stroke();
      }
      g.lineCap = 'butt';
      g.restore();
      dot(g, 0, 0, r * 0.14, '#000');
    });
    finish(g, r, { shine: 0.7, rim: 'rgba(192,132,252,0.5)' });
  },
  hook(g, r, s) {
    body(g, r, '#ffd3a8', '#f08c3a', '#8a3a0c');
    // Reel ring.
    inside(g, r, () => {
      g.save();
      g.rotate(s.t * 2);
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = r * 0.08;
      g.setLineDash([r * 0.2, r * 0.15]);
      circle(g, 0, 0, r * 0.72);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    });
    // Fish hook icon.
    g.strokeStyle = INK;
    g.lineCap = 'round';
    g.lineWidth = r * 0.24;
    const hookPath = () => {
      g.beginPath();
      g.moveTo(r * 0.12, -r * 0.55);
      g.lineTo(r * 0.12, r * 0.15);
      g.arc(-r * 0.1, r * 0.15, r * 0.22, 0, Math.PI * 0.95);
      g.lineTo(-r * 0.36, -r * 0.02);
    };
    hookPath();
    g.stroke();
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = r * 0.12;
    hookPath();
    g.stroke();
    g.lineCap = 'butt';
    icon(g, r, '#e5e7eb', () => g.arc(r * 0.12, -r * 0.6, r * 0.1, 0, Math.PI * 2), 0.05);
    finish(g, r);
  },
  crossbow(g, r, s) {
    body(g, r, '#e7b07a', '#a85d2a', '#4a2410');
    // Wood rings.
    inside(g, r, () => {
      g.strokeStyle = 'rgba(70,30,8,0.35)';
      g.lineWidth = r * 0.05;
      for (const k of [0.35, 0.6, 0.85]) {
        circle(g, r * 0.1, r * 0.1, r * k);
        g.stroke();
      }
    });
    // Target + arrow pointing at the enemy.
    icon(g, r, '#ffffff', () => g.arc(0, 0, r * 0.42, 0, Math.PI * 2), 0.06);
    icon(g, r, '#ef4444', () => g.arc(0, 0, r * 0.28, 0, Math.PI * 2), 0.05);
    icon(g, r, '#ffffff', () => g.arc(0, 0, r * 0.12, 0, Math.PI * 2), 0.04);
    g.save();
    g.rotate(s.facing);
    g.strokeStyle = INK;
    g.lineWidth = r * 0.16;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-r * 0.55, 0);
    g.lineTo(r * 0.7, 0);
    g.stroke();
    g.strokeStyle = '#ffd166';
    g.lineWidth = r * 0.08;
    g.stroke();
    g.lineCap = 'butt';
    icon(g, r, '#e5e7eb', () => {
      g.moveTo(r * 0.95, 0);
      g.lineTo(r * 0.62, -r * 0.18);
      g.lineTo(r * 0.62, r * 0.18);
      g.closePath();
    });
    g.restore();
    finish(g, r);
  },
  bubble(g, r, s) {
    const grad = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.55, 'rgba(165,233,255,0.6)');
    grad.addColorStop(1, 'rgba(59,130,246,0.85)');
    g.fillStyle = grad;
    circle(g, 0, 0, r);
    g.fill();
    inside(g, r, () => {
      g.save();
      g.rotate(s.t * 0.7);
      const sheen = g.createLinearGradient(-r, 0, r, 0);
      sheen.addColorStop(0, 'rgba(255,111,165,0.55)');
      sheen.addColorStop(0.35, 'rgba(255,209,102,0.45)');
      sheen.addColorStop(0.7, 'rgba(74,222,128,0.45)');
      sheen.addColorStop(1, 'rgba(96,165,250,0.55)');
      g.strokeStyle = sheen;
      g.lineWidth = r * 0.2;
      circle(g, 0, 0, r * 0.85);
      g.stroke();
      g.restore();
    });
    // Three little bubbles icon.
    for (const [x, y, k] of [
      [0.08, 0.12, 0.3],
      [-0.3, -0.12, 0.16],
      [0.3, -0.3, 0.12],
    ])
      icon(g, r, 'rgba(255,255,255,0.65)', () => g.arc(r * x!, r * y!, r * k!, 0, Math.PI * 2), 0.05);
    finish(g, r, { rim: 'rgba(255,255,255,0.5)' });
  },
  mosquito(g, r, s) {
    const flap = Math.sin(s.t * 40) * 0.35;
    g.save();
    g.rotate(s.facing + Math.PI / 2);
    for (const sx of [-1, 1]) {
      g.save();
      g.rotate(sx * (0.5 + flap));
      icon(
        g,
        r,
        'rgba(219,234,254,0.85)',
        () => g.ellipse(sx * r * 0.95, r * 0.05, r * 0.72, r * 0.32, 0, 0, Math.PI * 2),
        0.05,
      );
      g.restore();
    }
    g.strokeStyle = INK;
    g.lineWidth = r * 0.1;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -r * 0.9);
    g.lineTo(0, -r * 1.6);
    g.stroke();
    g.lineCap = 'butt';
    g.restore();
    body(g, r, '#8b8fb5', '#3f4366', '#12142a');
    inside(g, r, () => {
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = r * 0.15;
      for (const k of [-0.5, 0, 0.5]) {
        g.beginPath();
        g.moveTo(-r, r * k + r * 0.25);
        g.lineTo(r, r * k - r * 0.25);
        g.stroke();
      }
    });
    // Red compound eyes.
    for (const sx of [-1, 1]) {
      icon(g, r, '#ff3355', () => g.arc(sx * r * 0.3, -r * 0.18, r * 0.17, 0, Math.PI * 2), 0.05);
      dot(g, sx * r * 0.3 - r * 0.05, -r * 0.24, r * 0.05, '#fff');
    }
    finish(g, r);
  },
  mushroom(g, r) {
    body(g, r, '#ff9aa6', '#e2283f', '#7a0a1a');
    // Big white spots.
    for (const [x, y, k] of [
      [-0.42, -0.4, 0.2],
      [0.22, -0.55, 0.16],
      [0.5, -0.05, 0.18],
      [-0.5, 0.25, 0.14],
      [0.05, 0.05, 0.13],
    ])
      icon(g, r, '#ffffff', () => g.arc(r * x!, r * y!, r * k!, 0, Math.PI * 2), 0.04);
    // Little face on the stem band.
    inside(g, r, () => {
      g.fillStyle = '#fbe9d0';
      g.fillRect(-r, r * 0.42, r * 2, r);
      g.strokeStyle = INK;
      g.lineWidth = r * 0.06;
      g.beginPath();
      g.moveTo(-r, r * 0.42);
      g.quadraticCurveTo(0, r * 0.3, r, r * 0.42);
      g.stroke();
    });
    dot(g, -r * 0.2, r * 0.62, r * 0.07, INK);
    dot(g, r * 0.2, r * 0.62, r * 0.07, INK);
    finish(g, r);
  },
  ice(g, r, s) {
    glow(g, r, '#7dd3fc', 0.7);
    body(g, r, '#ffffff', '#7fd3f5', '#1d6fa8');
    // Faceted crystal.
    inside(g, r, () => {
      const pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        return [Math.cos(a) * r, Math.sin(a) * r] as const;
      });
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineWidth = r * 0.05;
      for (const [x, y] of pts) {
        g.beginPath();
        g.moveTo(x * 0.4, y * 0.4);
        g.lineTo(x, y);
        g.stroke();
      }
      g.beginPath();
      pts.forEach(([x, y]) => g.lineTo(x * 0.4, y * 0.4));
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fill();
      g.stroke();
    });
    // Snowflake icon.
    g.save();
    g.rotate(s.t * 0.3);
    g.lineCap = 'round';
    for (const [w, c] of [
      [0.2, INK],
      [0.1, '#ffffff'],
    ] as const) {
      g.strokeStyle = c;
      g.lineWidth = r * w;
      for (let i = 0; i < 3; i++) {
        g.save();
        g.rotate((i * Math.PI) / 3);
        g.beginPath();
        g.moveTo(0, -r * 0.42);
        g.lineTo(0, r * 0.42);
        for (const yy of [-0.25, 0.25]) {
          g.moveTo(-r * 0.12, r * yy - Math.sign(yy) * r * 0.1);
          g.lineTo(0, r * yy);
          g.lineTo(r * 0.12, r * yy - Math.sign(yy) * r * 0.1);
        }
        g.stroke();
        g.restore();
      }
    }
    g.lineCap = 'butt';
    g.restore();
    finish(g, r);
  },
  gacha(g, r, s) {
    g.save();
    g.rotate(Math.sin(s.t * 2) * 0.15);
    inside(g, r, () => {
      // Rainbow top half, white bottom half.
      const bands = ['#ff4d6d', '#ff9f1c', '#ffd166', '#4ade80', '#38bdf8', '#a78bfa'];
      bands.forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(-r, -r + (i * r) / bands.length, r * 2, r / bands.length + 0.5);
      });
      g.fillStyle = '#f8fafc';
      g.fillRect(-r, 0, r * 2, r);
      const shade = g.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.1, 0, 0, r * 1.2);
      shade.addColorStop(0, 'rgba(255,255,255,0.35)');
      shade.addColorStop(1, 'rgba(20,10,40,0.45)');
      g.fillStyle = shade;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.fillStyle = INK;
      g.fillRect(-r, -r * 0.08, r * 2, r * 0.16);
    });
    g.restore();
    // Centre button with the current roll.
    icon(g, r, '#ffd166', () => g.arc(0, 0, r * 0.36, 0, Math.PI * 2), 0.08);
    const glyph: Record<string, string> = { dash: '»', heal: '+', freeze: '❄', bolt: '➶', blast: '✸' };
    g.fillStyle = INK;
    g.font = `700 ${r * 0.48}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (s.gacha) g.fillText(glyph[s.gacha] ?? '★', 0, r * 0.03);
    else {
      g.beginPath();
      starPath(g, 0, 0, r * 0.22);
      g.fill();
    }
    finish(g, r);
  },
  cat(g, r, s) {
    // Ears.
    for (const sx of [-1, 1]) {
      icon(
        g,
        r,
        '#ffffff',
        () => {
          g.moveTo(sx * r * 0.22, -r * 0.82);
          g.lineTo(sx * r * 0.78, -r * 1.22);
          g.lineTo(sx * r * 0.85, -r * 0.42);
          g.closePath();
        },
        0.1,
      );
      icon(
        g,
        r,
        '#ffb3c7',
        () => {
          g.moveTo(sx * r * 0.42, -r * 0.82);
          g.lineTo(sx * r * 0.72, -r * 1.05);
          g.lineTo(sx * r * 0.74, -r * 0.62);
          g.closePath();
        },
        0.001,
      );
    }
    body(g, r, '#ffffff', '#f6f3ff', '#c5bddb');
    // Face: eyes, blush, little mouth.
    eyes(g, r, s.facing, false, 0.02);
    dot(g, -r * 0.5, r * 0.25, r * 0.12, 'rgba(255,120,150,0.55)');
    dot(g, r * 0.5, r * 0.25, r * 0.12, 'rgba(255,120,150,0.55)');
    g.strokeStyle = INK;
    g.lineWidth = r * 0.06;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(-r * 0.07, r * 0.28, r * 0.07, 0, Math.PI);
    g.arc(r * 0.07, r * 0.28, r * 0.07, Math.PI, 0, true);
    g.stroke();
    g.lineCap = 'butt';
    finish(g, r, { shine: 0.8 });
    // Lives left as hearts under the chin.
    g.font = `700 ${r * 0.36}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f43f5e';
    for (let i = 0; i < s.lives; i++) g.fillText('♥', (i - (s.lives - 1) / 2) * r * 0.4, r * 0.66);
  },
  egg(g, r, s) {
    if (s.hatched) {
      glow(g, r, '#4ade80', 0.6);
      for (let i = -2; i <= 2; i++) {
        const a = -Math.PI / 2 + i * 0.42;
        icon(g, r, '#ffd166', () => {
          g.moveTo(Math.cos(a - 0.17) * r * 0.92, Math.sin(a - 0.17) * r * 0.92);
          g.lineTo(Math.cos(a) * r * 1.38, Math.sin(a) * r * 1.38);
          g.lineTo(Math.cos(a + 0.17) * r * 0.92, Math.sin(a + 0.17) * r * 0.92);
          g.closePath();
        });
      }
      body(g, r, '#b7f7cf', '#3bd17f', '#126a3c');
      for (const [x, y] of [
        [-0.55, 0.35],
        [0.55, 0.38],
        [0.1, 0.62],
      ])
        dot(g, r * x!, r * y!, r * 0.12, 'rgba(255,255,255,0.35)');
      eyes(g, r, s.facing, true);
      for (const sx of [-1, 1])
        icon(
          g,
          r,
          '#ffffff',
          () => {
            g.moveTo(sx * r * 0.26, r * 0.3);
            g.lineTo(sx * r * 0.16, r * 0.48);
            g.lineTo(sx * r * 0.06, r * 0.3);
            g.closePath();
          },
          0.04,
        );
      finish(g, r);
      return;
    }
    g.save();
    g.scale(0.92, 1.08);
    body(g, r, '#ffffff', '#f4ead0', '#c4b088');
    inside(g, r, () => {
      for (const [x, y, k] of [
        [-0.42, -0.3, 0.17],
        [0.35, -0.52, 0.13],
        [0.48, 0.3, 0.18],
        [-0.22, 0.48, 0.12],
      ])
        icon(g, r, '#7fc96b', () => g.arc(r * x!, r * y!, r * k!, 0, Math.PI * 2), 0.03);
      const crack = Math.min(1, s.t / 8);
      if (crack > 0.3) {
        g.strokeStyle = INK;
        g.lineWidth = r * 0.07;
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(-r, -r * 0.02);
        const n = Math.ceil(crack * 7);
        for (let i = 1; i <= n; i++) g.lineTo(-r + i * r * 0.3, (i % 2 ? -1 : 1) * r * 0.14);
        g.stroke();
      }
    });
    finish(g, r);
    g.restore();
  },
  magnet(g, r, s) {
    const pull = s.polarity === 'pull';
    glow(g, r, pull ? '#60a5fa' : '#f87171', 0.6);
    body(g, r, '#d7dde8', '#9aa3b5', '#454d60');
    // Horseshoe magnet: red and blue arms, silver tips.
    g.save();
    g.rotate(Math.PI);
    g.lineCap = 'butt';
    g.strokeStyle = INK;
    g.lineWidth = r * 0.46;
    g.beginPath();
    g.arc(0, r * 0.05, r * 0.38, Math.PI, 0);
    g.lineTo(r * 0.38, r * 0.5);
    g.moveTo(-r * 0.38, r * 0.05);
    g.lineTo(-r * 0.38, r * 0.5);
    g.stroke();
    g.lineWidth = r * 0.3;
    g.strokeStyle = '#ef4444';
    g.beginPath();
    g.arc(0, r * 0.05, r * 0.38, Math.PI, Math.PI * 1.5);
    g.moveTo(-r * 0.38, r * 0.05);
    g.lineTo(-r * 0.38, r * 0.32);
    g.stroke();
    g.strokeStyle = '#3b82f6';
    g.beginPath();
    g.arc(0, r * 0.05, r * 0.38, Math.PI * 1.5, 0);
    g.lineTo(r * 0.38, r * 0.32);
    g.stroke();
    g.fillStyle = '#f1f5f9';
    g.fillRect(-r * 0.53, r * 0.32, r * 0.3, r * 0.18);
    g.fillRect(r * 0.23, r * 0.32, r * 0.3, r * 0.18);
    g.restore();
    finish(g, r);
  },
  lightning(g, r, s) {
    glow(g, r, '#60a5fa', 0.9 + Math.sin(s.t * 9) * 0.2);
    body(g, r, '#6d8cf5', '#1e3a8a', '#070f33');
    // Crackles inside.
    inside(g, r, () => {
      g.strokeStyle = 'rgba(147,197,253,0.6)';
      g.lineWidth = r * 0.04;
      const k = Math.floor(s.t * 8);
      for (let i = 0; i < 3; i++) {
        const a = ((k + i * 7) % 12) * 0.52;
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
        g.lineTo(Math.cos(a + 0.3) * r * 0.65, Math.sin(a + 0.3) * r * 0.6);
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        g.stroke();
      }
    });
    icon(
      g,
      r,
      '#fde047',
      () => {
        g.moveTo(r * 0.12, -r * 0.65);
        g.lineTo(-r * 0.3, r * 0.08);
        g.lineTo(-r * 0.02, r * 0.08);
        g.lineTo(-r * 0.14, r * 0.65);
        g.lineTo(r * 0.32, -r * 0.1);
        g.lineTo(r * 0.04, -r * 0.1);
        g.closePath();
      },
      0.09,
    );
    finish(g, r);
  },
  slime(g, r, s) {
    const wob = Math.sin(s.t * 4) * 0.04;
    // Goo drips around the edge.
    for (const [a, k] of [
      [0.6, 1.18],
      [2.3, 1.12],
      [3.9, 1.16],
      [5.2, 1.1],
    ])
      icon(
        g,
        r,
        '#5ee58c',
        () => g.arc(Math.cos(a!) * r * 0.95, Math.sin(a!) * r * 0.95, r * (k! - 0.95), 0, Math.PI * 2),
        0.08,
      );
    g.save();
    g.scale(1 + wob, 1 - wob);
    body(g, r, '#b8f7c9', '#3fd170', '#137a3a');
    inside(g, r, () => {
      dot(g, r * 0.45, r * 0.4, r * 0.14, 'rgba(255,255,255,0.3)');
      dot(g, -r * 0.5, r * 0.5, r * 0.09, 'rgba(255,255,255,0.3)');
    });
    eyes(g, r, s.facing, false, -0.02);
    g.strokeStyle = INK;
    g.lineWidth = r * 0.07;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, r * 0.22, r * 0.16, 0.2, Math.PI - 0.2);
    g.stroke();
    g.lineCap = 'butt';
    finish(g, r);
    g.restore();
  },
  bomb(g, r, s) {
    // Fuse with a spark that burns down.
    const fuse = Math.max(0, Math.min(1, s.fuse));
    g.strokeStyle = INK;
    g.lineWidth = r * 0.16;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(r * 0.45, -r * 0.8);
    g.quadraticCurveTo(
      r * 0.75,
      -r * (0.95 + fuse * 0.3),
      r * (0.55 + fuse * 0.4),
      -r * (1.05 + fuse * 0.35),
    );
    g.stroke();
    g.strokeStyle = '#d6b48a';
    g.lineWidth = r * 0.08;
    g.stroke();
    g.lineCap = 'butt';
    const sx = r * (0.55 + fuse * 0.4);
    const sy = -r * (1.05 + fuse * 0.35);
    g.fillStyle = '#fde047';
    g.beginPath();
    starPath(g, sx, sy, r * (0.26 + Math.sin(s.t * 30) * 0.06), 0.4, 6, s.t * 5);
    g.fill();
    dot(g, sx, sy, r * 0.08, '#ffffff');
    icon(g, r, '#6b7280', () => g.rect(r * 0.25, -r * 0.95, r * 0.4, r * 0.3), 0.08);
    body(g, r, '#6b7088', '#2b2d42', '#0b0c16');
    // Warning stripe gets redder as it is about to blow.
    if (fuse < 0.35) glow(g, r * 0.6, '#ef4444', 0.6 + Math.sin(s.t * 20) * 0.3);
    eyes(g, r, s.facing, true, 0.05);
    finish(g, r, { shine: 0.9 });
  },
  ghost(g, r, s) {
    g.globalAlpha = s.phasing ? 0.45 + Math.sin(s.t * 12) * 0.1 : 1;
    glow(g, r, '#c4b5fd', s.phasing ? 1.2 : 0.5);
    // Wavy sheet bottom.
    icon(
      g,
      r,
      '#f5f3ff',
      () => {
        g.moveTo(-r, 0);
        g.arc(0, 0, r, Math.PI, 0);
        g.lineTo(r, r * 0.75);
        for (let i = 0; i < 4; i++) {
          const x = r - ((i + 0.5) * r * 2) / 4;
          g.quadraticCurveTo(x, r * (0.95 + Math.sin(s.t * 6 + i) * 0.1), x - r * 0.25, r * 0.75);
        }
        g.lineTo(-r, 0);
      },
      0.13,
    );
    inside(g, r * 1.2, () => {
      const hl = g.createRadialGradient(-r * 0.36, -r * 0.44, 0, -r * 0.36, -r * 0.44, r * 0.5);
      hl.addColorStop(0, 'rgba(255,255,255,0.9)');
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = hl;
      g.fillRect(-r, -r, r, r);
    });
    // Big eyes and an "o" mouth.
    for (const sx of [-1, 1]) {
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(sx * r * 0.3, -r * 0.08, r * 0.13, r * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      dot(g, sx * r * 0.3 - r * 0.04, -r * 0.16, r * 0.04, '#fff');
    }
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(0, r * 0.32, r * 0.1, r * 0.14, 0, 0, Math.PI * 2);
    g.fill();
    dot(g, -r * 0.52, r * 0.18, r * 0.1, 'rgba(244,114,182,0.5)');
    dot(g, r * 0.52, r * 0.18, r * 0.1, 'rgba(244,114,182,0.5)');
    g.globalAlpha = 1;
  },
  boomerang(g, r, s) {
    body(g, r, '#99f6e4', '#14b8a6', '#0f4f4a');
    inside(g, r, () => {
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = r * 0.12;
      for (const k of [-0.5, 0.1, 0.7]) {
        g.beginPath();
        g.moveTo(-r, r * k);
        g.lineTo(r, r * (k - 0.4));
        g.stroke();
      }
    });
    // A classic V-shaped boomerang, slowly spinning.
    g.save();
    g.rotate(s.t * 2.2);
    g.scale(1.35, 1.35);
    g.translate(0, r * 0.12);
    const arm = () => {
      g.moveTo(0, -r * 0.08);
      g.quadraticCurveTo(-r * 0.3, -r * 0.3, -r * 0.6, -r * 0.48);
      g.quadraticCurveTo(-r * 0.72, -r * 0.4, -r * 0.62, -r * 0.3);
      g.quadraticCurveTo(-r * 0.32, -r * 0.08, -r * 0.08, r * 0.14);
    };
    icon(
      g,
      r,
      '#f59e0b',
      () => {
        arm();
        g.quadraticCurveTo(0, r * 0.2, r * 0.08, r * 0.14);
        g.quadraticCurveTo(r * 0.32, -r * 0.08, r * 0.62, -r * 0.3);
        g.quadraticCurveTo(r * 0.72, -r * 0.4, r * 0.6, -r * 0.48);
        g.quadraticCurveTo(r * 0.3, -r * 0.3, 0, -r * 0.08);
        g.closePath();
      },
      0.08,
    );
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = r * 0.05;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-r * 0.5, -r * 0.38);
    g.quadraticCurveTo(-r * 0.25, -r * 0.2, -r * 0.05, -r * 0.02);
    g.moveTo(r * 0.5, -r * 0.38);
    g.quadraticCurveTo(r * 0.25, -r * 0.2, r * 0.05, -r * 0.02);
    g.stroke();
    g.lineCap = 'butt';
    g.restore();
    finish(g, r);
  },
  bee(g, r, s) {
    const flap = Math.sin(s.t * 45) * 0.35;
    g.save();
    g.rotate(s.facing + Math.PI / 2);
    for (const sx of [-1, 1]) {
      g.save();
      g.rotate(sx * (0.35 + flap));
      icon(
        g,
        r,
        'rgba(224,242,254,0.85)',
        () => g.ellipse(sx * r * 0.75, -r * 0.55, r * 0.42, r * 0.3, sx * 0.5, 0, Math.PI * 2),
        0.05,
      );
      g.restore();
    }
    // Stinger at the back.
    icon(
      g,
      r,
      INK,
      () => {
        g.moveTo(-r * 0.14, r * 0.92);
        g.lineTo(0, r * 1.32);
        g.lineTo(r * 0.14, r * 0.92);
        g.closePath();
      },
      0.02,
    );
    g.restore();
    body(g, r, '#fff3a3', '#facc15', '#9a6b00');
    inside(g, r, () => {
      g.save();
      g.rotate(s.facing + Math.PI / 2);
      g.fillStyle = INK;
      for (const y of [0.05, 0.5]) g.fillRect(-r, r * y, r * 2, r * 0.22);
      g.restore();
    });
    eyes(g, r, s.facing, false, -0.25);
    finish(g, r);
  },
  durian(g, r) {
    // Spikes all round.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      icon(
        g,
        r,
        '#8a9a2a',
        () => {
          g.moveTo(Math.cos(a - 0.2) * r * 0.9, Math.sin(a - 0.2) * r * 0.9);
          g.lineTo(Math.cos(a) * r * REACH.thorn, Math.sin(a) * r * REACH.thorn);
          g.lineTo(Math.cos(a + 0.2) * r * 0.9, Math.sin(a + 0.2) * r * 0.9);
          g.closePath();
        },
        0.06,
      );
    }
    body(g, r, '#e5ee8e', '#a3b13a', '#4b5512');
    // Studded husk and a peek of golden flesh.
    inside(g, r, () => {
      for (let row = -3; row <= 3; row++)
        for (let col = -3; col <= 3; col++) {
          const x = col * r * 0.32 + (row % 2 ? r * 0.16 : 0);
          const y = row * r * 0.28;
          if (x * x + y * y > r * r * 0.9) continue;
          icon(
            g,
            r,
            'rgba(120,135,30,0.9)',
            () => {
              g.moveTo(x, y - r * 0.1);
              g.lineTo(x + r * 0.09, y + r * 0.07);
              g.lineTo(x - r * 0.09, y + r * 0.07);
              g.closePath();
            },
            0.02,
          );
        }
    });
    icon(g, r, '#ffd54f', () => g.ellipse(0, r * 0.05, r * 0.26, r * 0.38, 0, 0, Math.PI * 2), 0.07);
    finish(g, r, { shine: 0.8 });
  },
  laser(g, r, s) {
    glow(g, r, '#ef4444', 0.6);
    body(g, r, '#5b5f6e', '#262833', '#07080c');
    // Metal ring and a glowing lens that looks at the enemy.
    icon(g, r, '#3a3d4a', () => g.arc(0, 0, r * 0.62, 0, Math.PI * 2), 0.08);
    const lx = Math.cos(s.facing) * r * 0.12;
    const ly = Math.sin(s.facing) * r * 0.12;
    const lens = g.createRadialGradient(lx, ly, 0, lx, ly, r * 0.42);
    lens.addColorStop(0, '#ffffff');
    lens.addColorStop(0.25, '#fecaca');
    lens.addColorStop(0.6, '#ef4444');
    lens.addColorStop(1, '#7f1d1d');
    g.fillStyle = lens;
    circle(g, lx, ly, r * 0.42);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = r * 0.07;
    g.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      dot(g, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, r * 0.06, '#9ca3af');
    }
    finish(g, r, { shine: 0.8 });
  },
  tornado(g, r, s) {
    if (s.spinning) glow(g, r, '#e2e8f0', 1);
    body(g, r, '#e2e8f0', '#94a3b8', '#334155');
    // Funnel stripes swirling round.
    inside(g, r, () => {
      g.save();
      g.rotate(s.t * (s.spinning ? 14 : 3));
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const y = -r * 0.55 + i * r * 0.27;
        const w = r * (0.75 - i * 0.12);
        g.lineWidth = r * 0.1;
        g.beginPath();
        g.ellipse(0, y, w, r * 0.1, 0, Math.PI * 0.1, Math.PI * 1.6);
        g.stroke();
      }
      g.lineCap = 'butt';
      g.restore();
    });
    finish(g, r);
  },
  bowling(g, r, s) {
    body(g, r, '#8b8fff', '#3730a3', '#110d3d');
    // Marbled swirl and three finger holes that roll with it.
    inside(g, r, () => {
      g.strokeStyle = 'rgba(196,181,253,0.35)';
      g.lineWidth = r * 0.1;
      g.beginPath();
      g.moveTo(-r, r * 0.2);
      g.bezierCurveTo(-r * 0.3, -r * 0.6, r * 0.3, r * 0.7, r, -r * 0.1);
      g.stroke();
    });
    g.save();
    g.rotate(s.t * 1.5);
    for (const [x, y, k] of [
      [-0.2, -0.3, 0.13],
      [0.18, -0.32, 0.13],
      [0, 0.05, 0.16],
    ])
      icon(g, r, '#0b0820', () => g.arc(r * x!, r * y!, r * k!, 0, Math.PI * 2), 0.05);
    g.restore();
    finish(g, r);
  },
  yinyang(g, r, s) {
    g.save();
    g.rotate(s.t * 0.8);
    inside(g, r, () => {
      g.fillStyle = '#f8fafc';
      g.fillRect(-r, -r, r * 2, r * 2);
      g.fillStyle = '#111827';
      g.beginPath();
      g.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5);
      g.arc(0, -r / 2, r / 2, Math.PI * 1.5, Math.PI / 2, true);
      g.arc(0, r / 2, r / 2, Math.PI * 1.5, Math.PI / 2);
      g.closePath();
      g.fill();
      dot(g, 0, -r / 2, r * 0.15, '#111827');
      dot(g, 0, r / 2, r * 0.15, '#f8fafc');
      const shade = g.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.1, 0, 0, r * 1.2);
      shade.addColorStop(0, 'rgba(255,255,255,0.25)');
      shade.addColorStop(1, 'rgba(10,10,30,0.4)');
      g.fillStyle = shade;
      g.fillRect(-r, -r, r * 2, r * 2);
    });
    g.restore();
    finish(g, r);
  },
  clock(g, r, s) {
    // Bells on top.
    for (const sx of [-1, 1])
      icon(g, r, '#fbbf24', () => g.arc(sx * r * 0.62, -r * 0.82, r * 0.26, Math.PI, 0), 0.08);
    body(g, r, '#fff7d6', '#fbbf24', '#9a6700');
    icon(g, r, '#fffbeb', () => g.arc(0, 0, r * 0.68, 0, Math.PI * 2), 0.07);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      dot(g, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * (i % 3 === 0 ? 0.06 : 0.03), INK);
    }
    g.strokeStyle = INK;
    g.lineCap = 'round';
    const hand = (a: number, len: number, w: number) => {
      g.lineWidth = r * w;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * r * len, Math.sin(a) * r * len);
      g.stroke();
    };
    hand(-Math.PI / 2 + s.t * 0.5, 0.32, 0.1);
    hand(-Math.PI / 2 + s.t * 4, 0.48, 0.06);
    g.lineCap = 'butt';
    dot(g, 0, 0, r * 0.07, '#ef4444');
    finish(g, r);
  },
  meteor(g, r, s) {
    glow(g, r, '#818cf8', 0.6);
    body(g, r, '#4f46e5', '#1e1b4b', '#05041a');
    // A starry night with a comet.
    inside(g, r, () => {
      for (const [x, y, k] of [
        [-0.5, -0.2, 0.16],
        [0.3, -0.55, 0.12],
        [0.55, 0.25, 0.14],
        [-0.2, 0.55, 0.1],
        [0.05, 0.05, 0.08],
      ]) {
        g.fillStyle = '#fde047';
        g.beginPath();
        starPath(g, r * x!, r * y!, r * k! * (1 + Math.sin(s.t * 3 + x! * 9) * 0.15));
        g.fill();
      }
      const tail = g.createLinearGradient(r * 0.6, -r * 0.6, -r * 0.2, r * 0.2);
      tail.addColorStop(0, 'rgba(255,255,255,0)');
      tail.addColorStop(1, 'rgba(255,210,120,0.9)');
      g.strokeStyle = tail;
      g.lineWidth = r * 0.14;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(r * 0.7, -r * 0.7);
      g.lineTo(-r * 0.15, r * 0.15);
      g.stroke();
      g.lineCap = 'butt';
      dot(g, -r * 0.18, r * 0.18, r * 0.1, '#fff7d6');
    });
    finish(g, r);
  },
  basketball(g, r, s) {
    if (s.stacks > 0) glow(g, r, '#fb923c', 0.3 + s.stacks * 0.2);
    body(g, r, '#ffb77a', '#f97316', '#8a3300');
    // Seams.
    inside(g, r, () => {
      g.strokeStyle = INK;
      g.lineWidth = r * 0.08;
      g.beginPath();
      g.moveTo(-r, 0);
      g.lineTo(r, 0);
      g.moveTo(0, -r);
      g.lineTo(0, r);
      g.stroke();
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.arc(
          sx * r * 1.25,
          0,
          r * 0.9,
          Math.PI / 2 + (sx > 0 ? 0 : Math.PI) - 0.9 * sx,
          Math.PI / 2 + (sx > 0 ? 0 : Math.PI) + 0.9 * sx,
          sx < 0,
        );
        g.stroke();
      }
    });
    // Stored bounces as little flames.
    for (let i = 0; i < s.stacks; i++) {
      const a = -Math.PI / 2 + (i - (s.stacks - 1) / 2) * 0.4;
      dot(g, Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, r * 0.12, '#fde047');
    }
    finish(g, r);
  },
  puffer(g, r, s) {
    const k = s.puffed ? 1 : 0;
    if (k) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        icon(
          g,
          r,
          '#fde68a',
          () => {
            g.moveTo(Math.cos(a - 0.12) * r * 0.92, Math.sin(a - 0.12) * r * 0.92);
            g.lineTo(Math.cos(a) * r * REACH.puffSpike, Math.sin(a) * r * REACH.puffSpike);
            g.lineTo(Math.cos(a + 0.12) * r * 0.92, Math.sin(a + 0.12) * r * 0.92);
            g.closePath();
          },
          0.05,
        );
      }
    }
    // Tail fin behind.
    const back = s.facing + Math.PI;
    icon(g, r, '#f59e0b', () => {
      g.moveTo(Math.cos(back) * r * 0.8, Math.sin(back) * r * 0.8);
      g.lineTo(Math.cos(back - 0.5) * r * 1.35, Math.sin(back - 0.5) * r * 1.35);
      g.lineTo(Math.cos(back + 0.5) * r * 1.35, Math.sin(back + 0.5) * r * 1.35);
      g.closePath();
    });
    body(g, r, '#fff3b0', '#fbbf24', '#a16207');
    inside(g, r, () => {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.ellipse(0, r * 0.55, r * 0.8, r * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(146,64,14,0.45)';
      for (const [x, y] of [
        [-0.45, -0.45],
        [0.1, -0.6],
        [0.5, -0.3],
        [-0.6, 0.05],
      ])
        dot(g, r * x!, r * y!, r * 0.07, 'rgba(146,64,14,0.45)');
    });
    eyes(g, r, s.facing, false, -0.1);
    g.strokeStyle = INK;
    g.lineWidth = r * 0.07;
    g.beginPath();
    g.ellipse(0, r * 0.3, r * 0.1, r * (k ? 0.12 : 0.06), 0, 0, Math.PI * 2);
    g.stroke();
    finish(g, r);
  },
  mask(g, r, s) {
    glow(g, r, s.masked ? '#fbbf24' : '#c084fc', s.masked ? 0.9 : 0.5);
    body(g, r, '#e9d5ff', '#a855f7', '#4c1d95');
    // A theatre mask: smiling until it has made its swap, then a sly gold grin.
    const face = s.masked ? '#fde68a' : '#fafafa';
    g.save();
    g.rotate(Math.sin(s.t * 1.5) * 0.08);
    icon(g, r, face, () => {
      g.moveTo(-r * 0.62, -r * 0.42);
      g.quadraticCurveTo(0, -r * 0.62, r * 0.62, -r * 0.42);
      g.quadraticCurveTo(r * 0.7, r * 0.25, 0, r * 0.66);
      g.quadraticCurveTo(-r * 0.7, r * 0.25, -r * 0.62, -r * 0.42);
    });
    for (const sx of [-1, 1]) {
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(sx * r * 0.26, -r * 0.12, r * 0.15, r * 0.09, sx * 0.35, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = INK;
    g.lineWidth = r * 0.08;
    g.lineCap = 'round';
    g.beginPath();
    if (s.masked) {
      g.moveTo(-r * 0.25, r * 0.22);
      g.quadraticCurveTo(0, r * 0.32, r * 0.28, r * 0.14);
    } else g.arc(0, r * 0.12, r * 0.24, 0.25, Math.PI - 0.25);
    g.stroke();
    g.lineCap = 'butt';
    g.restore();
    finish(g, r);
  },
  magician(g, r, s) {
    glow(g, r, '#818cf8', 0.5);
    body(g, r, '#6366f1', '#312e81', '#0f0b3a');
    // Little stars twinkle on the cloak.
    inside(g, r, () => {
      for (const [x, y, k] of [
        [-0.5, 0.35, 0.12],
        [0.45, 0.45, 0.1],
        [0.05, 0.62, 0.08],
      ]) {
        g.fillStyle = '#fde68a';
        g.beginPath();
        starPath(g, r * x!, r * y!, r * k! * (1 + Math.sin(s.t * 4 + x! * 7) * 0.3), 0.4, 4);
        g.fill();
      }
    });
    eyes(g, r, s.facing, false, 0.12);
    finish(g, r);
    // Top hat sitting on top, with a red band.
    icon(g, r, INK, () => {
      g.rect(-r * 0.75, -r * 0.62, r * 1.5, r * 0.16);
    });
    icon(g, r, '#1e1b4b', () => {
      g.rect(-r * 0.45, -r * 1.35, r * 0.9, r * 0.75);
    });
    g.fillStyle = '#ef4444';
    g.fillRect(-r * 0.43, -r * 0.84, r * 0.86, r * 0.14);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(-r * 0.36, -r * 1.28, r * 0.12, r * 0.42);
  },
  shark(g, r, s) {
    // Dorsal fin first so the body overlaps its base.
    const up = -Math.PI / 2;
    icon(g, r, '#475569', () => {
      g.moveTo(Math.cos(up - 0.45) * r * 0.85, Math.sin(up - 0.45) * r * 0.85);
      g.quadraticCurveTo(r * 0.05, -r * 1.55, r * 0.35, -r * 1.45);
      g.lineTo(Math.cos(up + 0.35) * r * 0.9, Math.sin(up + 0.35) * r * 0.9);
      g.closePath();
    });
    body(g, r, '#cbd5e1', '#64748b', '#1e293b');
    inside(g, r, () => {
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.ellipse(0, r * 0.62, r * 0.95, r * 0.55, 0, 0, Math.PI * 2);
      g.fill();
      // Gills.
      g.strokeStyle = 'rgba(15,23,42,0.5)';
      g.lineWidth = r * 0.05;
      for (const x of [0.55, 0.68]) {
        g.beginPath();
        g.arc(r * x, 0, r * 0.22, -0.9, 0.9);
        g.stroke();
      }
    });
    eyes(g, r, s.facing, true, -0.15);
    // Toothy grin.
    icon(g, r, '#7f1d1d', () => {
      g.moveTo(-r * 0.4, r * 0.25);
      g.quadraticCurveTo(0, r * 0.62, r * 0.4, r * 0.25);
      g.closePath();
    });
    g.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) {
      const x = -r * 0.32 + i * r * 0.16;
      g.beginPath();
      g.moveTo(x - r * 0.06, r * 0.27);
      g.lineTo(x + r * 0.06, r * 0.27);
      g.lineTo(x, r * 0.4);
      g.closePath();
      g.fill();
    }
    finish(g, r);
  },
  raccoon(g, r, s) {
    // Striped tail behind.
    const back = s.facing + Math.PI;
    g.save();
    g.rotate(back);
    icon(g, r, '#a8a29e', () => {
      g.ellipse(r * 1.15, 0, r * 0.55, r * 0.26, 0, 0, Math.PI * 2);
    });
    g.fillStyle = INK;
    for (const x of [0.95, 1.3]) g.fillRect(r * x, -r * 0.24, r * 0.12, r * 0.48);
    g.restore();
    // Ears.
    for (const sx of [-1, 1])
      icon(g, r, '#57534e', () => {
        g.moveTo(sx * r * 0.35, -r * 0.8);
        g.lineTo(sx * r * 0.75, -r * 1.12);
        g.lineTo(sx * r * 0.85, -r * 0.5);
        g.closePath();
      });
    body(g, r, '#e7e5e4', '#a8a29e', '#44403c');
    inside(g, r, () => {
      // The bandit mask.
      g.fillStyle = '#292524';
      g.beginPath();
      g.ellipse(0, -r * 0.05, r * 0.85, r * 0.26, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f5f5f4';
      g.beginPath();
      g.ellipse(0, r * 0.42, r * 0.45, r * 0.3, 0, 0, Math.PI * 2);
      g.fill();
    });
    eyes(g, r, s.facing, false, -0.05);
    dot(g, 0, r * 0.32, r * 0.09, INK);
    finish(g, r);
    // Loot so far: little gold coins.
    for (let i = 0; i < s.steals; i++) {
      const a = s.t * 2 + (i * Math.PI * 2) / Math.max(1, s.steals);
      dot(g, Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, r * 0.13, '#fbbf24');
    }
  },
  bell(g, r, s) {
    glow(g, r, '#fde047', 0.4);
    body(g, r, '#fef08a', '#eab308', '#713f12');
    // A swinging bell.
    g.save();
    g.rotate(Math.sin(s.t * 5) * 0.18);
    icon(g, r, '#fbbf24', () => {
      g.moveTo(-r * 0.15, -r * 0.6);
      g.quadraticCurveTo(-r * 0.45, -r * 0.55, -r * 0.45, -r * 0.05);
      g.quadraticCurveTo(-r * 0.5, r * 0.3, -r * 0.62, r * 0.38);
      g.lineTo(r * 0.62, r * 0.38);
      g.quadraticCurveTo(r * 0.5, r * 0.3, r * 0.45, -r * 0.05);
      g.quadraticCurveTo(r * 0.45, -r * 0.55, r * 0.15, -r * 0.6);
      g.closePath();
    });
    dot(g, 0, -r * 0.66, r * 0.1, INK);
    dot(g, Math.sin(s.t * 5) * r * 0.08, r * 0.5, r * 0.13, '#92400e');
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillRect(-r * 0.3, -r * 0.35, r * 0.08, r * 0.55);
    g.restore();
    finish(g, r);
  },
  drum(g, r, s) {
    if (s.beats > 0) glow(g, r, '#f87171', 0.3 + s.beats * 0.2);
    body(g, r, '#fca5a5', '#dc2626', '#7f1d1d');
    inside(g, r, () => {
      // Drum skin on top and the zig-zag rope around.
      g.fillStyle = '#fef3c7';
      g.beginPath();
      g.ellipse(0, -r * 0.45, r * 0.85, r * 0.36, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = r * 0.06;
      g.stroke();
      g.strokeStyle = '#fef3c7';
      g.lineWidth = r * 0.07;
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        const x = -r * 0.9 + i * r * 0.3;
        g.lineTo(x, i % 2 ? r * 0.55 : r * 0.0);
      }
      g.stroke();
    });
    finish(g, r);
    // Two sticks that tap with the beat.
    const tap = Math.max(0, Math.sin(s.t * 8)) * 0.25;
    for (const sx of [-1, 1]) {
      g.save();
      g.translate(sx * r * 0.55, -r * 0.95);
      g.rotate(sx * (0.6 - tap));
      icon(g, r, '#d97706', () => g.rect(-r * 0.05, -r * 0.55, r * 0.1, r * 0.6), 0.05);
      dot(g, 0, -r * 0.58, r * 0.1, '#fef3c7');
      g.restore();
    }
    // Stored beats.
    for (let i = 0; i < s.beats; i++) {
      const a = Math.PI / 2 + (i - (s.beats - 1) / 2) * 0.42;
      dot(g, Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2, r * 0.12, '#fde047');
    }
  },
  sprout(g, r, s) {
    body(g, r, '#d9a066', '#92400e', '#3b1d06');
    inside(g, r, () => {
      // Soil speckles.
      for (const [x, y] of [
        [-0.5, 0.3],
        [0.3, 0.5],
        [0.55, -0.1],
        [-0.15, 0.6],
        [-0.6, -0.25],
      ])
        dot(g, r * x!, r * y!, r * 0.06, 'rgba(59,29,6,0.6)');
    });
    eyes(g, r, s.facing, false, 0.1);
    finish(g, r);
    // The sprout: a stem and two leaves, swaying.
    g.save();
    g.translate(0, -r * 0.8);
    g.rotate(Math.sin(s.t * 2) * 0.15);
    g.strokeStyle = INK;
    g.lineWidth = r * 0.18;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r * 0.45);
    g.stroke();
    g.strokeStyle = '#4d7c0f';
    g.lineWidth = r * 0.09;
    g.stroke();
    for (const sx of [-1, 1])
      icon(g, r, '#84cc16', () => {
        g.ellipse(sx * r * 0.3, -r * 0.55, r * 0.3, r * 0.15, sx * -0.5, 0, Math.PI * 2);
      });
    g.restore();
  },
  balloon(g, r, s) {
    // String trailing behind.
    const back = s.facing + Math.PI;
    g.strokeStyle = '#f8fafc';
    g.lineWidth = r * 0.08;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(Math.cos(back) * r, Math.sin(back) * r);
    for (let i = 1; i <= 5; i++) {
      const k = r * (1 + i * 0.13);
      const wob = Math.sin(s.t * 6 + i) * r * 0.12;
      g.lineTo(Math.cos(back) * k - Math.sin(back) * wob, Math.sin(back) * k + Math.cos(back) * wob);
    }
    g.stroke();
    g.lineCap = 'butt';
    // The knot.
    icon(g, r, '#be123c', () => {
      const kx = Math.cos(back) * r * 0.98;
      const ky = Math.sin(back) * r * 0.98;
      g.moveTo(kx, ky);
      g.lineTo(kx + Math.cos(back - 0.6) * r * 0.22, ky + Math.sin(back - 0.6) * r * 0.22);
      g.lineTo(kx + Math.cos(back + 0.6) * r * 0.22, ky + Math.sin(back + 0.6) * r * 0.22);
      g.closePath();
    });
    body(g, r, '#fecdd3', '#f43f5e', '#881337');
    inside(g, r, () => {
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.ellipse(r * 0.35, r * 0.3, r * 0.12, r * 0.3, -0.5, 0, Math.PI * 2);
      g.fill();
    });
    eyes(g, r, s.facing, false, -0.05);
    g.strokeStyle = INK;
    g.lineWidth = r * 0.07;
    g.beginPath();
    g.arc(0, r * 0.2, r * 0.16, 0.3, Math.PI - 0.3);
    g.stroke();
    finish(g, r, { shine: 1.3 });
  },
  // The anime five: original chibi characters (a face on the ball), one per power.
  seer(g, r, s) {
    // A hooded oracle: one eye hidden under long bangs, the other a glowing rune eye.
    const on = s.foresight;
    if (on) glow(g, r, '#c084fc', 0.9 + Math.sin(s.t * 6) * 0.15);
    skin(g, r);
    const lx = Math.cos(s.facing) * r * 0.05;
    const ly = Math.sin(s.facing) * r * 0.05;
    // The rune eye (right).
    const ex = r * 0.3 + lx;
    const ey = r * 0.05 + ly;
    g.fillStyle = '#fff';
    g.strokeStyle = INK;
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.ellipse(ex, ey, r * 0.2, r * 0.25, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    const iris = g.createRadialGradient(ex, ey, 0, ex, ey, r * 0.2);
    iris.addColorStop(0, on ? '#fdf4ff' : '#e9d5ff');
    iris.addColorStop(0.45, on ? '#e879f9' : '#a78bfa');
    iris.addColorStop(1, on ? '#86198f' : '#4c1d95');
    g.fillStyle = iris;
    g.beginPath();
    g.ellipse(ex, ey + r * 0.02, r * 0.16, r * 0.2, 0, 0, Math.PI * 2);
    g.fill();
    // A six-point rune ring in the iris, turning while it sees ahead.
    g.strokeStyle = on ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.5)';
    g.lineWidth = r * 0.025;
    g.beginPath();
    starPath(g, ex, ey + r * 0.02, r * 0.11, 0.55, 6, on ? s.t * 3 : 0);
    g.stroke();
    dot(g, ex - r * 0.06, ey - r * 0.08, r * 0.05, '#fff');
    // Small knowing smile.
    g.strokeStyle = INK;
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.arc(r * 0.05, r * 0.42, r * 0.12, 0.2, Math.PI - 0.6);
    g.stroke();
    // Long bangs sweeping over the left eye.
    icon(
      g,
      r,
      '#7c3aed',
      () => {
        g.moveTo(-r * 0.9, -r * 0.35);
        g.quadraticCurveTo(-r * 0.4, -r * 0.55, r * 0.15, -r * 0.3);
        g.quadraticCurveTo(-r * 0.05, r * 0.05, -r * 0.2, r * 0.38);
        g.quadraticCurveTo(-r * 0.45, r * 0.05, -r * 0.9, r * 0.1);
        g.closePath();
      },
      0.04,
    );
    // The hood, with a star clasp.
    hood(g, r, '#4c1d95', '#7c3aed');
    g.beginPath();
    starPath(g, 0, -r * 0.83, r * 0.13, 0.45, 5);
    g.fillStyle = '#fde047';
    g.fill();
    finish(g, r, { shine: 0.7 });
  },
  samurai(g, r, s) {
    // A young swordswoman: high ponytail, headband, katana on her back.
    // Katana on her back: the hilt pokes up over the shoulder (higher, ready, in stance).
    g.save();
    g.rotate(s.stance ? -2.2 : -2.45);
    icon(g, r, '#1f2937', () => g.rect(-r * 0.6, -r * 0.08, r * 1.65, r * 0.16), 0.04);
    icon(g, r, '#fbbf24', () => g.ellipse(r * 1.05, 0, r * 0.07, r * 0.22, 0, 0, Math.PI * 2), 0.04);
    icon(g, r, '#7f1d1d', () => g.rect(r * 1.1, -r * 0.07, r * 0.55, r * 0.14), 0.04);
    g.strokeStyle = '#fde68a';
    g.lineWidth = r * 0.03;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(r * (1.17 + i * 0.12), -r * 0.07);
      g.lineTo(r * (1.23 + i * 0.12), r * 0.07);
      g.stroke();
    }
    g.restore();
    // Ponytail swinging behind.
    const sway = Math.sin(s.t * 6) * 0.15;
    icon(
      g,
      r,
      '#7f1d1d',
      () => {
        g.moveTo(r * 0.2, -r * 0.85);
        g.quadraticCurveTo(r * (1.3 + sway), -r * 1.2, r * (1.15 + sway), -r * 0.2);
        g.quadraticCurveTo(r * (0.95 + sway), -r * 0.7, r * 0.45, -r * 0.6);
        g.closePath();
      },
      0.05,
    );
    skin(g, r);
    animeEyes(g, r, s.facing, '#b91c1c', { angry: true, y: 0.05 });
    // Firm mouth.
    g.strokeStyle = INK;
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.moveTo(-r * 0.1, r * 0.45);
    g.lineTo(r * 0.1, r * 0.45);
    g.stroke();
    // Hair: dark red fringe in sharp locks.
    icon(
      g,
      r,
      '#991b1b',
      () => {
        g.moveTo(-r * 0.98, -r * 0.05);
        g.quadraticCurveTo(-r * 0.95, -r * 1.05, 0, -r * 1.02);
        g.quadraticCurveTo(r * 0.95, -r * 1.05, r * 0.98, -r * 0.05);
        g.lineTo(r * 0.7, -r * 0.35);
        g.lineTo(r * 0.5, -r * 0.1);
        g.lineTo(r * 0.3, -r * 0.42);
        g.lineTo(r * 0.05, -r * 0.18);
        g.lineTo(-r * 0.15, -r * 0.45);
        g.lineTo(-r * 0.4, -r * 0.15);
        g.lineTo(-r * 0.6, -r * 0.4);
        g.closePath();
      },
      0.05,
    );
    // White headband with its tails flying.
    g.save();
    circle(g, 0, 0, r * 1.02);
    g.clip();
    g.fillStyle = '#f8fafc';
    g.fillRect(-r, -r * 0.62, r * 2, r * 0.16);
    g.restore();
    g.strokeStyle = '#f8fafc';
    g.lineWidth = r * 0.1;
    g.lineCap = 'round';
    for (const k of [0, 0.22]) {
      g.beginPath();
      g.moveTo(-r * 0.95, -r * 0.55);
      g.lineTo(-r * 1.4, -r * (0.45 - k) + Math.sin(s.t * 9 + k * 9) * r * 0.1);
      g.stroke();
    }
    g.lineCap = 'butt';
    finish(g, r);
  },
  rubber(g, r, s) {
    // A scrappy street boxer: messy teal hair, plaster on the cheek, a huge grin.
    skin(g, r);
    animeEyes(g, r, s.facing, '#0f766e', { y: -0.02 });
    // The grin, teeth showing.
    g.fillStyle = '#7f1d1d';
    g.strokeStyle = INK;
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.moveTo(-r * 0.38, r * 0.32);
    g.quadraticCurveTo(0, r * 0.78, r * 0.38, r * 0.32);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.fillRect(-r * 0.3, r * 0.33, r * 0.6, r * 0.09);
    // Plaster.
    g.save();
    g.translate(-r * 0.5, r * 0.22);
    g.rotate(-0.4);
    icon(g, r, '#fcd34d', () => g.rect(-r * 0.16, -r * 0.06, r * 0.32, r * 0.12), 0.03);
    g.restore();
    // Messy hair: tufts going every which way.
    icon(
      g,
      r,
      '#115e59',
      () => {
        g.moveTo(-r * 0.97, 0);
        g.lineTo(-r * 1.15, -r * 0.4);
        g.lineTo(-r * 0.85, -r * 0.55);
        g.lineTo(-r * 0.95, -r * 0.95);
        g.lineTo(-r * 0.45, -r * 0.85);
        g.lineTo(-r * 0.3, -r * 1.25);
        g.lineTo(0, -r * 0.92);
        g.lineTo(r * 0.35, -r * 1.2);
        g.lineTo(r * 0.45, -r * 0.85);
        g.lineTo(r * 0.95, -r * 0.95);
        g.lineTo(r * 0.85, -r * 0.55);
        g.lineTo(r * 1.15, -r * 0.35);
        g.lineTo(r * 0.97, 0);
        g.lineTo(r * 0.7, -r * 0.35);
        g.lineTo(r * 0.45, -r * 0.18);
        g.lineTo(r * 0.25, -r * 0.42);
        g.lineTo(0, -r * 0.22);
        g.lineTo(-r * 0.3, -r * 0.45);
        g.lineTo(-r * 0.5, -r * 0.2);
        g.lineTo(-r * 0.75, -r * 0.4);
        g.closePath();
      },
      0.05,
    );
    finish(g, r);
    // Wrapped fist ready in front.
    const fx = Math.cos(s.facing) * r * 0.95;
    const fy = Math.sin(s.facing) * r * 0.95;
    g.save();
    g.translate(fx, fy);
    g.rotate(s.facing);
    icon(g, r, '#fcd9bd', () => g.ellipse(0, 0, r * 0.36, r * 0.32, 0, 0, Math.PI * 2));
    g.strokeStyle = '#f8fafc';
    g.lineWidth = r * 0.1;
    for (const x of [-0.18, 0, 0.18]) {
      g.beginPath();
      g.moveTo(r * x, -r * 0.3);
      g.lineTo(r * (x - 0.08), r * 0.3);
      g.stroke();
    }
    g.restore();
  },
  wave(g, r, s) {
    // An energy fighter: swept-back silver hair with ice-blue tips, a blue headband.
    // Charging, the hair lifts and glows and the eyes light up.
    const c = s.charging;
    glow(g, r, '#38bdf8', 0.35 + c * 1.5);
    const lift = c * r * 0.25;
    const tip = c > 0 ? '#a5f3fc' : '#7dd3fc';
    // Spikes swept back and up.
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.42;
      const len = r * (1.45 + (i % 2) * 0.18) + lift;
      icon(
        g,
        r,
        i % 2 ? '#e2e8f0' : '#cbd5e1',
        () => {
          g.moveTo(Math.cos(a - 0.3) * r * 0.75, Math.sin(a - 0.3) * r * 0.75);
          g.lineTo(Math.cos(a) * len, Math.sin(a) * len - lift * 0.3);
          g.lineTo(Math.cos(a + 0.3) * r * 0.75, Math.sin(a + 0.3) * r * 0.75);
          g.closePath();
        },
        0.04,
      );
      dot(g, Math.cos(a) * (len - r * 0.12), Math.sin(a) * (len - r * 0.12) - lift * 0.3, r * 0.07, tip);
    }
    skin(g, r);
    animeEyes(g, r, s.facing, c > 0.3 ? '#22d3ee' : '#0369a1', { angry: true, y: 0.08, glow: c });
    // Shouting while it charges, a tight line otherwise.
    g.strokeStyle = INK;
    g.lineWidth = r * 0.05;
    if (c > 0) {
      g.fillStyle = '#7f1d1d';
      g.beginPath();
      g.ellipse(0, r * 0.5, r * 0.12, r * (0.06 + c * 0.1), 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else {
      g.beginPath();
      g.moveTo(-r * 0.12, r * 0.48);
      g.quadraticCurveTo(0, r * 0.44, r * 0.12, r * 0.48);
      g.stroke();
    }
    // Front hair.
    icon(
      g,
      r,
      '#e2e8f0',
      () => {
        g.moveTo(-r * 0.97, -r * 0.1);
        g.quadraticCurveTo(-r * 0.9, -r * 1.0, 0, -r * 1.0);
        g.quadraticCurveTo(r * 0.9, -r * 1.0, r * 0.97, -r * 0.1);
        g.lineTo(r * 0.55, -r * 0.45);
        g.lineTo(r * 0.2, -r * 0.3);
        g.lineTo(0, -r * 0.55);
        g.lineTo(-r * 0.2, -r * 0.3);
        g.lineTo(-r * 0.55, -r * 0.45);
        g.closePath();
      },
      0.05,
    );
    // Headband.
    g.save();
    circle(g, 0, 0, r * 1.02);
    g.clip();
    g.fillStyle = '#1d4ed8';
    g.fillRect(-r, -r * 0.6, r * 2, r * 0.15);
    g.restore();
    dot(g, 0, -r * 0.53, r * 0.08, '#fde047');
    finish(g, r);
  },
  barrier(g, r, s) {
    // A mecha pilot in a round helmet: glowing visor slit, little antennae, cheek vents.
    const up = s.shielded;
    glow(g, r, '#22d3ee', up ? 1.2 : 0.3);
    for (const sx of [-1, 1]) {
      g.strokeStyle = INK;
      g.lineWidth = r * 0.06;
      g.beginPath();
      g.moveTo(sx * r * 0.45, -r * 0.8);
      g.lineTo(sx * r * 0.65, -r * 1.3);
      g.stroke();
      dot(g, sx * r * 0.65, -r * 1.3, r * 0.1, up ? '#67e8f9' : '#f97316');
    }
    body(g, r, '#e0f2fe', '#94a3b8', '#334155');
    // Panel lines.
    inside(g, r, () => {
      g.strokeStyle = 'rgba(30,41,59,0.45)';
      g.lineWidth = r * 0.04;
      g.beginPath();
      g.moveTo(0, -r);
      g.lineTo(0, -r * 0.4);
      g.moveTo(-r, r * 0.45);
      g.lineTo(r, r * 0.45);
      g.stroke();
      g.fillStyle = '#0ea5e9';
      g.fillRect(-r, r * 0.5, r * 2, r * 0.12);
    });
    // Visor with a scanning light.
    icon(g, r, '#0f172a', () => g.roundRect(-r * 0.72, -r * 0.3, r * 1.44, r * 0.5, r * 0.25), 0.05);
    const scan = Math.sin(s.t * 3) * r * 0.45 + Math.cos(s.facing) * r * 0.1;
    const vis = g.createLinearGradient(scan - r * 0.3, 0, scan + r * 0.3, 0);
    vis.addColorStop(0, 'rgba(34,211,238,0)');
    vis.addColorStop(0.5, up ? 'rgba(165,243,252,1)' : 'rgba(34,211,238,0.9)');
    vis.addColorStop(1, 'rgba(34,211,238,0)');
    g.fillStyle = vis;
    g.fillRect(-r * 0.66, -r * 0.13, r * 1.32, r * 0.16);
    // Cheek vents.
    g.strokeStyle = INK;
    g.lineWidth = r * 0.04;
    for (const sx of [-1, 1])
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(sx * r * 0.55, r * (0.28 + i * 0.07));
        g.lineTo(sx * r * 0.75, r * (0.28 + i * 0.07));
        g.stroke();
      }
    finish(g, r);
  },
  spider(g, r, s) {
    // Eight bent legs, four a side, twitching as it scuttles.
    g.strokeStyle = INK;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const sx of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const a = -0.9 + i * 0.6 + Math.sin(s.t * 14 + i * 1.7 + sx) * 0.08;
        const kx = sx * Math.cos(a) * r * 1.35;
        const ky = Math.sin(a) * r * 1.1 - r * 0.35;
        g.lineWidth = r * 0.14;
        g.beginPath();
        g.moveTo(sx * r * 0.6, Math.sin(a) * r * 0.4);
        g.lineTo(kx, ky);
        g.lineTo(sx * Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.3 + r * 0.35);
        g.stroke();
      }
    g.lineCap = 'butt';
    body(g, r, '#6b7280', '#1f2937', '#030712');
    // Red hourglass on the back.
    icon(
      g,
      r,
      '#dc2626',
      () => {
        g.moveTo(-r * 0.22, r * 0.05);
        g.lineTo(r * 0.22, r * 0.05);
        g.lineTo(0, r * 0.32);
        g.lineTo(r * 0.22, r * 0.6);
        g.lineTo(-r * 0.22, r * 0.6);
        g.lineTo(0, r * 0.32);
        g.closePath();
      },
      0.04,
    );
    // A cluster of shiny eyes.
    for (const [x, y, k] of [
      [-0.2, -0.38, 0.11],
      [0.2, -0.38, 0.11],
      [-0.42, -0.25, 0.07],
      [0.42, -0.25, 0.07],
    ]) {
      dot(g, r * x!, r * y!, r * k!, '#ef4444');
      dot(g, r * x! - r * 0.03, r * y! - r * 0.03, r * k! * 0.35, '#fff');
    }
    finish(g, r, { shine: 0.7 });
  },
  octopus(g, r, s) {
    // Wavy tentacles trailing behind.
    const back = s.facing + Math.PI;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = back + (i - 2.5) * 0.32;
      g.strokeStyle = INK;
      g.lineWidth = r * 0.26;
      g.beginPath();
      for (let k = 0; k <= 6; k++) {
        const d = r * (0.6 + k * 0.17);
        const wob = Math.sin(s.t * 8 + i + k * 0.9) * r * 0.12 * (k / 6);
        const x = Math.cos(a) * d - Math.sin(a) * wob;
        const y = Math.sin(a) * d + Math.cos(a) * wob;
        if (k === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.strokeStyle = '#c084fc';
      g.lineWidth = r * 0.16;
      g.stroke();
    }
    g.lineCap = 'butt';
    body(g, r, '#e9d5ff', '#a855f7', '#581c87');
    inside(g, r, () => {
      for (const [x, y] of [
        [-0.5, -0.45],
        [0.45, -0.5],
        [0.1, -0.7],
      ])
        dot(g, r * x!, r * y!, r * 0.08, 'rgba(88,28,135,0.45)');
    });
    eyes(g, r, s.facing, false, 0.05);
    g.strokeStyle = INK;
    g.lineWidth = r * 0.06;
    g.beginPath();
    g.ellipse(0, r * 0.42, r * 0.08, r * 0.06, 0, 0, Math.PI * 2);
    g.stroke();
    finish(g, r);
  },
  kangaroo(g, r, s) {
    // Tall ears, swept back a little mid-leap.
    const sweep = s.jump > 0 ? Math.sin(s.jump * Math.PI) * 0.35 : 0;
    for (const sx of [-1, 1]) {
      g.save();
      g.translate(sx * r * 0.4, -r * 0.75);
      g.rotate(sx * (0.25 + sweep));
      icon(g, r, '#c2410c', () => g.ellipse(0, -r * 0.35, r * 0.17, r * 0.45, 0, 0, Math.PI * 2));
      icon(g, r, '#fdba74', () => g.ellipse(0, -r * 0.32, r * 0.08, r * 0.3, 0, 0, Math.PI * 2), 0.03);
      g.restore();
    }
    body(g, r, '#fed7aa', '#ea580c', '#7c2d12');
    // The pouch, with a joey peeking out.
    inside(g, r, () => {
      g.fillStyle = '#fdba74';
      g.beginPath();
      g.ellipse(0, r * 0.62, r * 0.55, r * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(124,45,18,0.6)';
      g.lineWidth = r * 0.05;
      g.beginPath();
      g.ellipse(0, r * 0.42, r * 0.4, r * 0.1, 0, 0, Math.PI);
      g.stroke();
      dot(g, 0, r * 0.36, r * 0.13, '#ea580c');
      dot(g, -r * 0.05, r * 0.33, r * 0.03, INK);
      dot(g, r * 0.05, r * 0.33, r * 0.03, INK);
    });
    eyes(g, r, s.facing, false, -0.15);
    finish(g, r);
  },
  dice(g, r, s) {
    // A rounded white die face showing what it rolled.
    if (s.face >= 5) glow(g, r, '#fde047', 0.6);
    if (s.face === 1) glow(g, r, '#ef4444', 0.6);
    body(g, r, '#ffffff', '#e2e8f0', '#94a3b8');
    inside(g, r, () => {
      g.strokeStyle = 'rgba(100,116,139,0.35)';
      g.lineWidth = r * 0.06;
      g.beginPath();
      g.roundRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24, r * 0.28);
      g.stroke();
    });
    const face = s.face || 1 + (Math.floor(s.t * 8) % 6);
    const P: Record<number, [number, number][]> = {
      1: [[0, 0]],
      2: [
        [-1, -1],
        [1, 1],
      ],
      3: [
        [-1, -1],
        [0, 0],
        [1, 1],
      ],
      4: [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ],
      5: [
        [-1, -1],
        [1, -1],
        [0, 0],
        [-1, 1],
        [1, 1],
      ],
      6: [
        [-1, -1],
        [1, -1],
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ],
    };
    const pip = face === 1 ? '#dc2626' : INK;
    for (const [x, y] of P[face] ?? [])
      dot(g, x * r * 0.36, y * r * 0.36, r * (face === 1 ? 0.2 : 0.13), s.face ? pip : 'rgba(29,21,55,0.35)');
    finish(g, r);
  },
  coin(g, r, s) {
    glow(g, r, '#facc15', 0.5);
    body(g, r, '#fef9c3', '#eab308', '#854d0e');
    g.strokeStyle = 'rgba(133,77,14,0.7)';
    g.lineWidth = r * 0.07;
    circle(g, 0, 0, r * 0.74);
    g.stroke();
    // Heads: a crown. Tails: a moon.
    if (s.coin === 'tails')
      icon(g, r, '#fde68a', () => {
        g.arc(0, 0, r * 0.4, Math.PI * 0.25, Math.PI * 1.75);
        g.arc(r * 0.16, 0, r * 0.3, Math.PI * 1.6, Math.PI * 0.4, true);
        g.closePath();
      });
    else
      icon(g, r, '#fde68a', () => {
        g.moveTo(-r * 0.42, r * 0.25);
        g.lineTo(-r * 0.42, -r * 0.25);
        g.lineTo(-r * 0.2, 0);
        g.lineTo(0, -r * 0.35);
        g.lineTo(r * 0.2, 0);
        g.lineTo(r * 0.42, -r * 0.25);
        g.lineTo(r * 0.42, r * 0.25);
        g.closePath();
      });
    finish(g, r, { shine: 1.3 });
  },
  sniper(g, r, s) {
    if (s.aiming > 0) glow(g, r, '#ef4444', 0.4 + s.aiming);
    body(g, r, '#86efac', '#166534', '#052e16');
    // Camo blotches.
    inside(g, r, () => {
      for (const [x, y, k] of [
        [-0.5, 0.4, 0.3],
        [0.55, -0.35, 0.25],
        [0.3, 0.6, 0.22],
      ])
        dot(g, r * x!, r * y!, r * k!, 'rgba(20,83,45,0.8)');
    });
    // The scope: crosshair in a lens that turns red while aiming.
    const lens = s.aiming > 0 ? `rgba(239,68,68,${0.5 + s.aiming * 0.5})` : '#bae6fd';
    icon(g, r, lens, () => circle(g, 0, 0, r * 0.42), 0.08);
    g.strokeStyle = INK;
    g.lineWidth = r * 0.06;
    for (const [x1, y1, x2, y2] of [
      [-0.42, 0, -0.12, 0],
      [0.12, 0, 0.42, 0],
      [0, -0.42, 0, -0.12],
      [0, 0.12, 0, 0.42],
    ]) {
      g.beginPath();
      g.moveTo(r * x1!, r * y1!);
      g.lineTo(r * x2!, r * y2!);
      g.stroke();
    }
    dot(g, 0, 0, r * 0.05, s.aiming > 0 ? '#fff' : '#ef4444');
    finish(g, r);
  },
  hedgehog(g, r, s) {
    // Quills all round the back half, standing up straight after a knock.
    const back = s.facing + Math.PI;
    g.fillStyle = '#d97706';
    g.strokeStyle = INK;
    g.lineWidth = r * 0.05;
    for (let i = 0; i < 11; i++) {
      const a = back + (i - 5) * 0.27;
      const len = r * (1.45 + (i % 2) * 0.12);
      g.beginPath();
      g.moveTo(Math.cos(a - 0.12) * r * 0.85, Math.sin(a - 0.12) * r * 0.85);
      g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      g.lineTo(Math.cos(a + 0.12) * r * 0.85, Math.sin(a + 0.12) * r * 0.85);
      g.closePath();
      g.fill();
      g.stroke();
    }
    body(g, r, '#fde68a', '#b45309', '#451a03');
    inside(g, r, () => {
      // Light face patch towards where it is going.
      g.fillStyle = '#fef3c7';
      g.beginPath();
      g.ellipse(
        Math.cos(s.facing) * r * 0.25,
        Math.sin(s.facing) * r * 0.25,
        r * 0.62,
        r * 0.55,
        0,
        0,
        Math.PI * 2,
      );
      g.fill();
    });
    eyes(g, r, s.facing, false, -0.08);
    dot(g, Math.cos(s.facing) * r * 0.62, Math.sin(s.facing) * r * 0.62 + r * 0.1, r * 0.1, INK);
    finish(g, r);
  },
  snake(g, r, s) {
    body(g, r, '#bbf7d0', '#16a34a', '#14532d');
    inside(g, r, () => {
      // Diamond scales.
      g.fillStyle = 'rgba(20,83,45,0.45)';
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
          const x = i * r * 0.42 + (j % 2 ? r * 0.21 : 0);
          const y = j * r * 0.36;
          g.beginPath();
          g.moveTo(x, y - r * 0.12);
          g.lineTo(x + r * 0.1, y);
          g.lineTo(x, y + r * 0.12);
          g.lineTo(x - r * 0.1, y);
          g.closePath();
          g.fill();
        }
    });
    eyes(g, r, s.facing, true, -0.1);
    // Flicking forked tongue.
    if (Math.sin(s.t * 9) > 0) {
      const a = s.facing;
      g.strokeStyle = '#dc2626';
      g.lineWidth = r * 0.07;
      g.lineCap = 'round';
      const bx = Math.cos(a) * r * 0.9;
      const by = Math.sin(a) * r * 0.9;
      const tx = Math.cos(a) * r * 1.35;
      const ty = Math.sin(a) * r * 1.35;
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(tx, ty);
      g.lineTo(tx + Math.cos(a + 0.5) * r * 0.2, ty + Math.sin(a + 0.5) * r * 0.2);
      g.moveTo(tx, ty);
      g.lineTo(tx + Math.cos(a - 0.5) * r * 0.2, ty + Math.sin(a - 0.5) * r * 0.2);
      g.stroke();
      g.lineCap = 'butt';
    }
    finish(g, r);
  },
  firecracker(g, r, s) {
    body(g, r, '#fca5a5', '#dc2626', '#7f1d1d');
    // Gold bands round the cracker.
    inside(g, r, () => {
      g.fillStyle = '#facc15';
      g.fillRect(-r, -r * 0.5, r * 2, r * 0.14);
      g.fillRect(-r, r * 0.36, r * 2, r * 0.14);
    });
    icon(
      g,
      r,
      '#fde68a',
      () => {
        g.rect(-r * 0.2, -r * 0.2, r * 0.4, r * 0.4);
      },
      0.05,
    );
    // Fuse on top with a crackling spark.
    g.strokeStyle = '#78350f';
    g.lineWidth = r * 0.09;
    g.beginPath();
    g.moveTo(0, -r * 0.95);
    g.quadraticCurveTo(r * 0.3, -r * 1.25, r * 0.15, -r * 1.45);
    g.stroke();
    const flick = 0.7 + Math.sin(s.t * 30) * 0.3;
    starPath(g, r * 0.15, -r * 1.45, r * 0.28 * flick, 0.4, 6);
    g.fillStyle = '#fde047';
    g.fill();
    finish(g, r);
  },
  watermelon(g, r, s) {
    if (s.split) {
      // Burst open: red flesh, black seeds.
      body(g, r, '#fecaca', '#ef4444', '#991b1b');
      for (const [x, y] of [
        [-0.35, -0.2],
        [0.3, -0.3],
        [0, 0.15],
        [-0.3, 0.42],
        [0.38, 0.35],
      ]) {
        g.fillStyle = INK;
        g.beginPath();
        g.ellipse(r * x!, r * y!, r * 0.07, r * 0.12, 0.4, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = '#16a34a';
      g.lineWidth = r * 0.16;
      circle(g, 0, 0, r * 0.9);
      g.stroke();
      finish(g, r);
      return;
    }
    body(g, r, '#86efac', '#16a34a', '#14532d');
    inside(g, r, () => {
      g.strokeStyle = '#14532d';
      g.lineWidth = r * 0.16;
      for (let i = -2; i <= 2; i++) {
        g.beginPath();
        g.moveTo(i * r * 0.42, -r);
        g.bezierCurveTo(i * r * 0.42 + r * 0.18, -r * 0.3, i * r * 0.42 - r * 0.18, r * 0.3, i * r * 0.42, r);
        g.stroke();
      }
    });
    finish(g, r);
  },
  snail(g, r, s) {
    body(g, r, '#fde68a', '#ca8a04', '#713f12');
    // Spiral shell.
    g.strokeStyle = '#713f12';
    g.lineWidth = r * 0.1;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = i * 0.36 + s.t * 0.4;
      const rr = r * 0.06 + i * r * 0.017;
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.stroke();
    g.lineCap = 'butt';
    // Eye stalks poking out the front.
    for (const sx of [-1, 1]) {
      const a = s.facing + sx * 0.35;
      const x = Math.cos(a) * r * 1.3;
      const y = Math.sin(a) * r * 1.3;
      g.strokeStyle = '#a3a3a3';
      g.lineWidth = r * 0.08;
      g.beginPath();
      g.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      g.lineTo(x, y);
      g.stroke();
      dot(g, x, y, r * 0.13, '#fff');
      dot(g, x, y, r * 0.06, INK);
    }
    finish(g, r);
  },
  voodoo(g, r, s) {
    glow(g, r, '#a855f7', 0.35 + Math.sin(s.t * 3) * 0.15);
    body(g, r, '#e7c9a9', '#c08457', '#6b3f1d');
    // Stitches, button eyes, and a pin stuck in.
    g.strokeStyle = INK;
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.moveTo(-r * 0.7, r * 0.35);
    g.lineTo(r * 0.7, r * 0.35);
    g.stroke();
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(i * r * 0.2, r * 0.25);
      g.lineTo(i * r * 0.2, r * 0.45);
      g.stroke();
    }
    for (const sx of [-1, 1]) {
      icon(g, r, '#1f2937', () => circle(g, sx * r * 0.3, -r * 0.15, r * 0.17), 0.04);
      g.strokeStyle = '#9ca3af';
      g.lineWidth = r * 0.04;
      g.beginPath();
      g.moveTo(sx * r * 0.3 - r * 0.08, -r * 0.23);
      g.lineTo(sx * r * 0.3 + r * 0.08, -r * 0.07);
      g.moveTo(sx * r * 0.3 + r * 0.08, -r * 0.23);
      g.lineTo(sx * r * 0.3 - r * 0.08, -r * 0.07);
      g.stroke();
    }
    g.strokeStyle = '#d1d5db';
    g.lineWidth = r * 0.06;
    g.beginPath();
    g.moveTo(r * 0.2, -r * 0.55);
    g.lineTo(r * 0.85, -r * 1.15);
    g.stroke();
    dot(g, r * 0.88, -r * 1.18, r * 0.12, '#ef4444');
    finish(g, r, { shine: 0.6 });
  },
  portal(g, r, s) {
    glow(g, r, '#8b5cf6', 0.8);
    body(g, r, '#c4b5fd', '#6d28d9', '#1e1b4b');
    // A swirl turning inwards.
    inside(g, r, () => {
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = k % 2 ? 'rgba(196,181,253,0.8)' : 'rgba(240,171,252,0.7)';
        g.lineWidth = r * 0.1;
        g.beginPath();
        for (let i = 0; i <= 30; i++) {
          const a = -s.t * 4 + k * 2.1 + i * 0.22;
          const rr = r * 0.9 * (1 - i / 32);
          if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.stroke();
      }
      dot(g, 0, 0, r * 0.18, '#0b0420');
    });
    finish(g, r);
  },
};

export function drawBallArt(g: G, id: BallId, r: number, look: BallLook) {
  g.save();
  ART[id](g, r, look);
  g.restore();
}
