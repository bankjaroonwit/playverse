import type { BallId } from './balls';

/**
 * Hand-drawn (canvas) look of every ball, drawn at the origin with radius `r`.
 * The same code draws the balls in the arena and on the pick cards, so a ball looks
 * the same everywhere. `s` carries live state (heat, shell, facing…) where it exists.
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
};

type G = CanvasRenderingContext2D;

function dot(g: G, x: number, y: number, r: number) {
  circle(g, x, y, r);
  g.fill();
}

function circle(g: G, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

/** Glossy sphere fill from a base colour. */
function sphere(g: G, r: number, base: string, light: string, dark: string) {
  const grad = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  grad.addColorStop(0, light);
  grad.addColorStop(0.55, base);
  grad.addColorStop(1, dark);
  g.fillStyle = grad;
  circle(g, 0, 0, r);
  g.fill();
}

function outline(g: G, r: number, color = '#1f1a3a', w = 0.11) {
  g.strokeStyle = color;
  g.lineWidth = r * w;
  circle(g, 0, 0, r);
  g.stroke();
}

function gloss(g: G, r: number, a = 0.55) {
  g.fillStyle = `rgba(255,255,255,${a})`;
  g.beginPath();
  g.ellipse(-r * 0.36, -r * 0.46, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = `rgba(255,255,255,${a * 0.6})`;
  circle(g, -r * 0.62, -r * 0.18, r * 0.07);
  g.fill();
}

function eyes(g: G, r: number, look: number, angry = false) {
  const ex = Math.cos(look) * r * 0.08;
  const ey = Math.sin(look) * r * 0.08;
  for (const sx of [-1, 1]) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(sx * r * 0.28, -r * 0.05, r * 0.17, r * 0.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1f1a3a';
    circle(g, sx * r * 0.28 + ex, -r * 0.03 + ey, r * 0.09);
    g.fill();
    if (angry) {
      g.strokeStyle = '#1f1a3a';
      g.lineWidth = r * 0.08;
      g.beginPath();
      g.moveTo(sx * r * 0.45, -r * 0.32);
      g.lineTo(sx * r * 0.12, -r * 0.22);
      g.stroke();
    }
  }
}

const ART: Record<BallId, (g: G, r: number, s: BallLook) => void> = {
  chili(g, r, s) {
    const hot = Math.min(1, s.heat / 4);
    if (hot > 0) {
      g.shadowColor = '#ff5a1f';
      g.shadowBlur = r * (0.4 + hot * 1.4);
    }
    sphere(g, r, hot > 0.5 ? '#ff2d2d' : '#e63946', '#ff9a8a', '#8f1020');
    g.shadowBlur = 0;
    // A chili-pepper sheen and a green stem cap.
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = r * 0.12;
    g.beginPath();
    g.arc(r * 0.15, r * 0.1, r * 0.6, Math.PI * 0.75, Math.PI * 1.35);
    g.stroke();
    g.fillStyle = '#2a9d55';
    g.beginPath();
    g.ellipse(0, -r * 0.88, r * 0.42, r * 0.18, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1f6b3a';
    g.lineWidth = r * 0.13;
    g.beginPath();
    g.moveTo(0, -r * 0.92);
    g.quadraticCurveTo(r * 0.15, -r * 1.25, r * 0.4, -r * 1.2);
    g.stroke();
    eyes(g, r, s.facing, true);
    outline(g, r);
    gloss(g, r);
  },
  dagger(g, r, s) {
    // Orbiting blades first (they sit outside the ball).
    for (let i = 0; i < 3; i++) {
      const a = s.bladeAngle + (i * Math.PI * 2) / 3;
      g.save();
      g.rotate(a);
      g.fillStyle = '#e9eef5';
      g.strokeStyle = '#1f1a3a';
      g.lineWidth = r * 0.07;
      g.beginPath();
      g.moveTo(r * 0.85, -r * 0.16);
      g.lineTo(r * 1.65, 0);
      g.lineTo(r * 0.85, r * 0.16);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#6b4f2a';
      g.fillRect(r * 0.7, -r * 0.12, r * 0.2, r * 0.24);
      g.restore();
    }
    sphere(g, r, '#8d99ae', '#e3e8ef', '#3c4454');
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = r * 0.06;
    for (const k of [-0.35, 0.05, 0.45]) {
      g.beginPath();
      g.moveTo(-r * 0.6, r * k);
      g.lineTo(r * 0.6, r * (k - 0.25));
      g.stroke();
    }
    eyes(g, r, s.facing, true);
    outline(g, r);
    gloss(g, r);
  },
  rocket(g, r, s) {
    g.save();
    g.rotate(s.facing + Math.PI / 2);
    if (s.dashing) {
      const fl = g.createLinearGradient(0, r * 0.6, 0, r * 2.2);
      fl.addColorStop(0, '#fff3a0');
      fl.addColorStop(0.4, '#ffb13d');
      fl.addColorStop(1, 'rgba(255,80,30,0)');
      g.fillStyle = fl;
      g.beginPath();
      g.moveTo(-r * 0.45, r * 0.7);
      g.quadraticCurveTo(0, r * (2.4 + Math.sin(s.t * 40) * 0.2), r * 0.45, r * 0.7);
      g.fill();
    }
    // Fins.
    g.fillStyle = '#ff5470';
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.08;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * r * 0.6, r * 0.3);
      g.lineTo(sx * r * 1.25, r * 1.05);
      g.lineTo(sx * r * 0.35, r * 0.85);
      g.closePath();
      g.fill();
      g.stroke();
    }
    sphere(g, r, '#7c5cff', '#c8b8ff', '#3a2490');
    // Nose stripe and porthole.
    g.fillStyle = '#ff5470';
    g.beginPath();
    g.arc(0, 0, r, Math.PI * 1.2, Math.PI * 1.8);
    g.lineTo(0, -r * 0.55);
    g.closePath();
    g.fill();
    g.fillStyle = '#bff0ff';
    g.strokeStyle = '#e9ecf2';
    g.lineWidth = r * 0.12;
    circle(g, 0, r * 0.05, r * 0.32);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    circle(g, -r * 0.1, -r * 0.05, r * 0.09);
    g.fill();
    g.restore();
    outline(g, r);
    gloss(g, r, 0.4);
  },
  coconut(g, r, s) {
    const cracked = s.shell <= 0;
    if (cracked) {
      sphere(g, r, '#fdfbf3', '#ffffff', '#d9d2bf');
      g.strokeStyle = '#7a4a2c';
      g.lineWidth = r * 0.16;
      circle(g, 0, 0, r * 0.92);
      g.stroke();
    } else {
      sphere(g, r, '#8d5a3b', '#c48a5e', '#4a2a17');
      // Husk fibres.
      g.strokeStyle = 'rgba(40,20,8,0.45)';
      g.lineWidth = r * 0.045;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
        g.lineTo(Math.cos(a + 0.25) * r * 0.95, Math.sin(a + 0.25) * r * 0.95);
        g.stroke();
      }
      // Three coconut "eyes".
      g.fillStyle = '#2b170b';
      for (const [x, y] of [
        [-0.22, -0.25],
        [0.22, -0.25],
        [0, 0.05],
      ])
        dot(g, r * x!, r * y!, r * 0.11);
      if (s.shell < 20) {
        g.strokeStyle = '#f3e3c8';
        g.lineWidth = r * 0.07;
        g.beginPath();
        g.moveTo(-r * 0.7, -r * 0.4);
        g.lineTo(-r * 0.25, 0);
        g.lineTo(-r * 0.45, r * 0.4);
        g.lineTo(-r * 0.1, r * 0.7);
        g.stroke();
      }
    }
    outline(g, r);
    gloss(g, r, 0.35);
  },
  turtle(g, r, s) {
    if (!s.hiding) {
      // Little head and feet peeking out.
      g.fillStyle = '#8fd694';
      g.strokeStyle = '#1f1a3a';
      g.lineWidth = r * 0.08;
      const hx = Math.cos(s.facing) * r * 1.05;
      const hy = Math.sin(s.facing) * r * 1.05;
      circle(g, hx, hy, r * 0.32);
      g.fill();
      g.stroke();
      g.fillStyle = '#1f1a3a';
      circle(g, hx + Math.cos(s.facing) * r * 0.12, hy + Math.sin(s.facing) * r * 0.12, r * 0.06);
      g.fill();
      for (const k of [0.75, -0.75, 2.4, -2.4]) {
        g.fillStyle = '#8fd694';
        circle(g, Math.cos(s.facing + k) * r * 0.95, Math.sin(s.facing + k) * r * 0.95, r * 0.2);
        g.fill();
        g.stroke();
      }
    }
    sphere(g, r, s.hiding ? '#1f7a44' : '#2a9d55', '#7fd69a', '#145c31');
    // Shell plates.
    g.strokeStyle = s.hiding ? '#d6ffe4' : 'rgba(10,50,25,0.6)';
    g.lineWidth = r * 0.07;
    const hex = (cx: number, cy: number, rr: number) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.stroke();
    };
    hex(0, 0, r * 0.35);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      hex(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.3);
    }
    if (s.hiding) {
      g.strokeStyle = 'rgba(214,255,228,0.9)';
      g.lineWidth = r * 0.12;
      circle(g, 0, 0, r * 1.12);
      g.stroke();
      if (s.stored > 0) {
        g.fillStyle = '#fff';
        g.font = `bold ${r * 0.75}px 'Chakra Petch', Kanit, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(Math.round(s.stored)), 0, r * 0.05);
      }
    }
    outline(g, r);
    gloss(g, r, 0.35);
  },
  brick(g, r) {
    g.save();
    g.beginPath();
    const k = r * 0.95;
    g.roundRect(-k, -k, k * 2, k * 2, r * 0.42);
    g.clip();
    const grad = g.createLinearGradient(-k, -k, k, k);
    grad.addColorStop(0, '#d97a4f');
    grad.addColorStop(1, '#8a3a1c');
    g.fillStyle = grad;
    g.fillRect(-k, -k, k * 2, k * 2);
    // Mortar lines.
    g.strokeStyle = '#f1dcc5';
    g.lineWidth = r * 0.1;
    for (let row = 0; row < 4; row++) {
      const y = -k + (row * k * 2) / 4;
      g.beginPath();
      g.moveTo(-k, y);
      g.lineTo(k, y);
      g.stroke();
      for (let c = 0; c < 3; c++) {
        const x = -k + ((c + (row % 2 ? 0.5 : 0)) * k * 2) / 2.2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + (k * 2) / 4);
        g.stroke();
      }
    }
    g.restore();
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.11;
    g.beginPath();
    g.roundRect(-k, -k, k * 2, k * 2, r * 0.42);
    g.stroke();
    eyes(g, r, 0, true);
  },
  math(g, r, s) {
    sphere(g, r, '#1d6fe0', '#8fc2ff', '#0b3b8f');
    g.save();
    g.rotate(s.t * 0.8);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = `bold ${r * 0.42}px 'Chakra Petch', Kanit, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['+', '−', '×', '÷'].forEach((sym, i) => {
      const a = (i / 4) * Math.PI * 2;
      g.fillText(sym, Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66);
    });
    g.restore();
    g.fillStyle = '#ffd23f';
    g.font = `bold ${r * 0.7}px 'Chakra Petch', Kanit, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 0, r * 0.05);
    outline(g, r);
    gloss(g, r);
  },
  mirror(g, r, s) {
    const grad = g.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#f6f9ff');
    grad.addColorStop(0.45, '#aebdd4');
    grad.addColorStop(0.55, '#e9f0fb');
    grad.addColorStop(1, '#7d8aa3');
    g.fillStyle = grad;
    circle(g, 0, 0, r);
    g.fill();
    // Moving shine streak.
    g.save();
    circle(g, 0, 0, r);
    g.clip();
    const x = ((s.t * 0.6) % 2) * r * 3 - r * 2;
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.beginPath();
    g.moveTo(x, -r);
    g.lineTo(x + r * 0.35, -r);
    g.lineTo(x - r * 0.35, r);
    g.lineTo(x - r * 0.7, r);
    g.closePath();
    g.fill();
    g.restore();
    g.strokeStyle = '#c9a227';
    g.lineWidth = r * 0.16;
    circle(g, 0, 0, r * 0.92);
    g.stroke();
    outline(g, r);
  },
  blackhole(g, r, s) {
    // Accretion swirl.
    g.save();
    g.rotate(s.t * 2.5);
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = ['#b388ff', '#7c5cff', '#ff6fa5'][i]!;
      g.globalAlpha = 0.85;
      g.lineWidth = r * 0.14;
      g.beginPath();
      g.arc(0, 0, r * (1.05 + i * 0.12), i * 2.1, i * 2.1 + Math.PI * 1.1);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.restore();
    const grad = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#000');
    grad.addColorStop(0.6, '#140a2e');
    grad.addColorStop(1, '#5b2bbf');
    g.fillStyle = grad;
    circle(g, 0, 0, r);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 5; i++) {
      const a = s.t * 1.5 + i * 1.3;
      circle(g, Math.cos(a) * r * (0.3 + i * 0.1), Math.sin(a) * r * (0.3 + i * 0.1), r * 0.04);
      g.fill();
    }
    outline(g, r, '#1f1a3a');
  },
  hook(g, r, s) {
    sphere(g, r, '#f4a261', '#ffd2a8', '#b5602a');
    // Fishing reel.
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.08;
    g.fillStyle = '#e9ecf2';
    circle(g, 0, r * 0.05, r * 0.45);
    g.fill();
    g.stroke();
    g.save();
    g.rotate(s.t * 3);
    g.strokeStyle = '#8d99ae';
    for (let i = 0; i < 3; i++) {
      g.rotate((Math.PI * 2) / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, r * 0.4);
      g.stroke();
    }
    g.restore();
    // Hook dangling at the top.
    g.strokeStyle = '#e9ecf2';
    g.lineWidth = r * 0.12;
    g.beginPath();
    g.moveTo(r * 0.55, -r * 0.6);
    g.lineTo(r * 0.55, -r * 1.05);
    g.arc(r * 0.35, -r * 1.05, r * 0.2, 0, Math.PI, true);
    g.stroke();
    outline(g, r);
    gloss(g, r);
  },
  crossbow(g, r, s) {
    sphere(g, r, '#a0522d', '#d9935f', '#5a2b12');
    g.strokeStyle = 'rgba(60,28,10,0.5)';
    g.lineWidth = r * 0.05;
    for (const k of [-0.5, -0.1, 0.3, 0.7]) {
      g.beginPath();
      g.moveTo(-r, r * k);
      g.quadraticCurveTo(0, r * (k - 0.15), r, r * k);
      g.stroke();
    }
    // Crossbow pointing at the target.
    g.save();
    g.rotate(s.facing);
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.16;
    g.beginPath();
    g.arc(r * 0.2, 0, r * 0.75, -1.1, 1.1);
    g.stroke();
    g.strokeStyle = '#f1f1f1';
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.moveTo(r * 0.2 + Math.cos(-1.1) * r * 0.75, Math.sin(-1.1) * r * 0.75);
    g.lineTo(-r * 0.2, 0);
    g.lineTo(r * 0.2 + Math.cos(1.1) * r * 0.75, Math.sin(1.1) * r * 0.75);
    g.stroke();
    g.strokeStyle = '#ffd23f';
    g.lineWidth = r * 0.1;
    g.beginPath();
    g.moveTo(-r * 0.3, 0);
    g.lineTo(r * 1.15, 0);
    g.stroke();
    g.restore();
    outline(g, r);
    gloss(g, r, 0.35);
  },
  bubble(g, r, s) {
    const grad = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.6, 'rgba(127,216,245,0.55)');
    grad.addColorStop(1, 'rgba(90,150,255,0.85)');
    g.fillStyle = grad;
    circle(g, 0, 0, r);
    g.fill();
    // Rainbow sheen.
    g.save();
    g.rotate(s.t * 0.7);
    const sheen = g.createLinearGradient(-r, 0, r, 0);
    sheen.addColorStop(0, 'rgba(255,111,165,0.5)');
    sheen.addColorStop(0.5, 'rgba(255,210,63,0.4)');
    sheen.addColorStop(1, 'rgba(61,220,151,0.5)');
    g.strokeStyle = sheen;
    g.lineWidth = r * 0.18;
    circle(g, 0, 0, r * 0.82);
    g.stroke();
    g.restore();
    eyes(g, r, s.facing);
    outline(g, r, '#2b5da8', 0.08);
    gloss(g, r, 0.8);
  },
  mosquito(g, r, s) {
    // Flapping wings.
    const flap = Math.sin(s.t * 40) * 0.35;
    g.save();
    g.rotate(s.facing + Math.PI / 2);
    g.fillStyle = 'rgba(220,240,255,0.65)';
    g.strokeStyle = 'rgba(31,26,58,0.6)';
    g.lineWidth = r * 0.05;
    for (const sx of [-1, 1]) {
      g.save();
      g.rotate(sx * (0.5 + flap));
      g.beginPath();
      g.ellipse(sx * r * 0.9, r * 0.1, r * 0.75, r * 0.32, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }
    // Proboscis.
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.09;
    g.beginPath();
    g.moveTo(0, -r * 0.9);
    g.lineTo(0, -r * 1.55);
    g.stroke();
    g.restore();
    sphere(g, r, '#4a4e69', '#9a9fc0', '#22243a');
    // Striped body (Aedes pattern).
    g.save();
    circle(g, 0, 0, r);
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = r * 0.14;
    for (const k of [-0.45, 0, 0.45]) {
      g.beginPath();
      g.moveTo(-r, r * k + r * 0.25);
      g.lineTo(r, r * k - r * 0.25);
      g.stroke();
    }
    g.restore();
    g.fillStyle = '#ff3d5a';
    circle(g, -r * 0.3, -r * 0.2, r * 0.13);
    circle(g, r * 0.3, -r * 0.2, r * 0.13);
    g.fill();
    outline(g, r);
    gloss(g, r, 0.4);
  },
  mushroom(g, r) {
    // Stem (lower half) and spotted cap (upper).
    g.fillStyle = '#f6ead4';
    circle(g, 0, 0, r);
    g.fill();
    g.save();
    circle(g, 0, 0, r);
    g.clip();
    const cap = g.createRadialGradient(-r * 0.3, -r * 0.6, r * 0.1, 0, -r * 0.2, r * 1.1);
    cap.addColorStop(0, '#ff7a85');
    cap.addColorStop(1, '#a5101f');
    g.fillStyle = cap;
    g.beginPath();
    g.ellipse(0, -r * 0.15, r * 1.2, r * 0.85, 0, Math.PI, Math.PI * 2);
    g.lineTo(r, r * 0.05);
    g.quadraticCurveTo(0, r * 0.35, -r, r * 0.05);
    g.closePath();
    g.fill();
    g.fillStyle = '#fff';
    for (const [x, y, k] of [
      [-0.45, -0.45, 0.17],
      [0.15, -0.65, 0.14],
      [0.55, -0.25, 0.15],
      [-0.1, -0.1, 0.11],
    ])
      dot(g, r * x!, r * y!, r * k!);
    g.restore();
    g.fillStyle = '#1f1a3a';
    circle(g, -r * 0.2, r * 0.5, r * 0.07);
    circle(g, r * 0.2, r * 0.5, r * 0.07);
    g.fill();
    outline(g, r);
    gloss(g, r, 0.4);
  },
  ice(g, r, s) {
    const grad = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#a9e6fb');
    grad.addColorStop(1, '#3a9fd0');
    g.fillStyle = grad;
    circle(g, 0, 0, r);
    g.fill();
    // Crystal facets.
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = r * 0.06;
    const pts = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      return [Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95] as const;
    });
    for (const [x, y] of pts) {
      g.beginPath();
      g.moveTo(r * 0.1, -r * 0.1);
      g.lineTo(x, y);
      g.stroke();
    }
    // Twinkle.
    const tw = (Math.sin(s.t * 4) + 1) / 2;
    g.fillStyle = `rgba(255,255,255,${0.4 + tw * 0.6})`;
    g.save();
    g.translate(r * 0.4, -r * 0.45);
    g.rotate(Math.PI / 4);
    g.fillRect(-r * 0.04, -r * 0.22, r * 0.08, r * 0.44);
    g.fillRect(-r * 0.22, -r * 0.04, r * 0.44, r * 0.08);
    g.restore();
    outline(g, r, '#1d5f8a');
  },
  gacha(g, r, s) {
    // Capsule: two halves, a band, and the current roll's icon.
    g.save();
    g.rotate(Math.sin(s.t * 2) * 0.15);
    g.fillStyle = '#ff6fa5';
    g.beginPath();
    g.arc(0, 0, r, Math.PI, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fdfbff';
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI);
    g.fill();
    g.fillStyle = '#1f1a3a';
    g.fillRect(-r, -r * 0.08, r * 2, r * 0.16);
    g.restore();
    g.fillStyle = '#ffd23f';
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.07;
    circle(g, 0, 0, r * 0.36);
    g.fill();
    g.stroke();
    const icon: Record<string, string> = { dash: '💨', heal: '💚', freeze: '❄', bolt: '➶', blast: '💥' };
    g.font = `${r * 0.42}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#1f1a3a';
    g.fillText(s.gacha ? (icon[s.gacha] ?? '?') : '?', 0, r * 0.03);
    outline(g, r);
    gloss(g, r);
  },
  cat(g, r, s) {
    // Ears.
    g.fillStyle = '#f4a259';
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.08;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * r * 0.25, -r * 0.85);
      g.lineTo(sx * r * 0.8, -r * 1.2);
      g.lineTo(sx * r * 0.8, -r * 0.45);
      g.closePath();
      g.fill();
      g.stroke();
    }
    sphere(g, r, '#f4a259', '#ffd7a8', '#b8651f');
    // Stripes.
    g.strokeStyle = 'rgba(160,80,20,0.6)';
    g.lineWidth = r * 0.1;
    for (const k of [-0.2, 0, 0.2]) {
      g.beginPath();
      g.moveTo(r * k * 2, -r * 0.95);
      g.lineTo(r * k * 2.2, -r * 0.65);
      g.stroke();
    }
    eyes(g, r, s.facing);
    g.fillStyle = '#ff7a9c';
    g.beginPath();
    g.moveTo(-r * 0.08, r * 0.2);
    g.lineTo(r * 0.08, r * 0.2);
    g.lineTo(0, r * 0.3);
    g.fill();
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.04;
    for (const sx of [-1, 1])
      for (const k of [-0.05, 0.1]) {
        g.beginPath();
        g.moveTo(sx * r * 0.2, r * (0.3 + k));
        g.lineTo(sx * r * 0.75, r * (0.22 + k * 2));
        g.stroke();
      }
    outline(g, r);
    gloss(g, r, 0.4);
    // Lives left as little hearts.
    g.font = `${r * 0.38}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < s.lives; i++) g.fillText('❤', (i - (s.lives - 1) / 2) * r * 0.45, r * 0.72);
  },
  egg(g, r, s) {
    if (s.hatched) {
      // Little dinosaur: spikes, snout, teeth.
      g.fillStyle = '#ffd23f';
      g.strokeStyle = '#1f1a3a';
      g.lineWidth = r * 0.07;
      for (let i = -2; i <= 2; i++) {
        const a = -Math.PI / 2 + i * 0.4;
        g.beginPath();
        g.moveTo(Math.cos(a - 0.16) * r * 0.95, Math.sin(a - 0.16) * r * 0.95);
        g.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
        g.lineTo(Math.cos(a + 0.16) * r * 0.95, Math.sin(a + 0.16) * r * 0.95);
        g.closePath();
        g.fill();
        g.stroke();
      }
      sphere(g, r, '#3ddc97', '#a8f5cf', '#158a55');
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (const [x, y] of [
        [-0.5, 0.3],
        [0.55, 0.35],
        [0.1, 0.6],
      ])
        dot(g, r * x!, r * y!, r * 0.13);
      eyes(g, r, s.facing, true);
      g.fillStyle = '#fff';
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(sx * r * 0.25, r * 0.3);
        g.lineTo(sx * r * 0.15, r * 0.45);
        g.lineTo(sx * r * 0.05, r * 0.3);
        g.fill();
      }
      outline(g, r);
      gloss(g, r, 0.4);
      return;
    }
    // Egg: a slightly tall oval with spots, cracking as hatching nears.
    g.save();
    g.scale(0.9, 1.08);
    sphere(g, r, '#f6ecd3', '#ffffff', '#cdbb93');
    g.fillStyle = '#7fbf6a';
    for (const [x, y, k] of [
      [-0.4, -0.3, 0.16],
      [0.35, -0.5, 0.12],
      [0.45, 0.3, 0.17],
      [-0.2, 0.45, 0.11],
    ])
      dot(g, r * x!, r * y!, r * k!);
    const crack = Math.min(1, s.t / 8);
    if (crack > 0.35) {
      g.strokeStyle = '#5a4a2a';
      g.lineWidth = r * 0.06;
      g.beginPath();
      g.moveTo(-r * 0.8, -r * 0.05);
      const n = Math.ceil(crack * 6);
      for (let i = 1; i <= n; i++) g.lineTo(-r * 0.8 + i * r * 0.27, (i % 2 ? -1 : 1) * r * 0.15);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = '#1f1a3a';
    g.lineWidth = r * 0.1;
    g.beginPath();
    g.ellipse(0, 0, r * 0.9, r * 1.08, 0, 0, Math.PI * 2);
    g.stroke();
    gloss(g, r, 0.5);
  },
};

export function drawBallArt(g: G, id: BallId, r: number, look: BallLook) {
  ART[id](g, r, look);
}
