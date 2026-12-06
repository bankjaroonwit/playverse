import { SPECS, type Scene, type SideKind, type TimeOfDay, type Vehicle, type World } from './logic';

/**
 * Draws the camera view: a perspective projection of the road from a pole-mounted
 * camera, the roadside scenery for each camera, vehicles as little 3D boxes, the
 * night / rain / dusk look and the CCTV overlay. Everything is in logical pixels:
 * the view is 300 wide and as tall as the screen's aspect needs.
 */

type Pt = [number, number];
type Ctx = CanvasRenderingContext2D;

const LW = 300;

export interface HudState {
  /** Show the live count (off in the "count it yourself" twist). */
  showCount: boolean;
  /** Counting time left in seconds, or null while not counting. */
  remaining: number | null;
  total: number;
  /** Banner line under the counter, e.g. "Preview". */
  tag?: string;
}

/** Tiny seeded generator for cosmetic layout, so a camera looks the same after a resize. */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, Math.round(v * k)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const SKY: Record<TimeOfDay, string> = {
  day: '#c7d1d6',
  dusk: '#e8b48c',
  night: '#2a3247',
  rain: '#9ea8b0',
};
const HAZE: Record<TimeOfDay, string> = {
  day: '205,214,219',
  dusk: '236,186,146',
  night: '40,48,70',
  rain: '160,170,178',
};
const CLOCK: Record<TimeOfDay, number> = { day: 14, dusk: 18, night: 22, rain: 16 };

const COLORS: Record<string, string[]> = {
  bike: ['#d33333', '#222222', '#2b5fb8', '#e9e9e9', '#2f9a48', '#f2b01e'],
  rider: ['#18b05a', '#f26b1d'],
  car: ['#f4f4f2', '#c92a2a', '#1f3c6e', '#8d949b', '#f0c330', '#2b2b2b', '#5aa6d6'],
  taxi: ['#ff5fa2', '#3cbf5a', '#f6d23a'],
  tuk: ['#1d6fd1', '#d62f2f', '#f0a020'],
  bus: ['#e9e4d8', '#e9e4d8', '#f4c542'],
  police: ['#f4f4f4'],
};
const SHIRTS = ['#333344', '#cc4444', '#eeeeee', '#33aa66', '#ff9900', '#6a4bc4'];
const HELMETS = ['#111111', '#cc2222', '#eeeeee', '#2277cc'];
const pickOf = <T>(list: T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))]!;

const LABEL: Record<string, string> = {
  bike: 'MOTO',
  rider: 'RIDER',
  car: 'CAR',
  taxi: 'TAXI',
  tuk: 'TUK-TUK',
  bus: 'BUS',
  police: 'POLICE ×3',
};

interface LitWindow {
  xf: number;
  z: number;
  y: number;
}
interface Lamp {
  x: number;
  z: number;
  y: number;
}
interface Popup {
  x: number;
  y: number;
  life: number;
  text: string;
  big: boolean;
}

export class CamRenderer {
  private bg: HTMLCanvasElement | null = null;
  private dark: HTMLCanvasElement | null = null;
  private key = '';
  private lit: LitWindow[] = [];
  private lamps: Lamp[] = [];
  private popups: Popup[] = [];
  private flash = 0;
  private drops: { x: number; y: number; v: number; l: number }[] = [];
  private ripples: { X: number; Z: number; r: number; a: number }[] = [];
  private lh = 560;

  constructor(
    private readonly scene: Scene,
    private readonly tod: TimeOfDay,
    private readonly seed: number,
  ) {}

  /** Project a world point (m) to logical pixels. */
  P = (X: number, Y: number, Z: number): Pt => {
    const c = this.scene.cam;
    return [LW / 2 + (c.f * (X - c.cx)) / Z, c.hor + (c.f * (c.h - Y)) / Z];
  };

  /** Screen y of the count line in CSS pixels, for DOM overlays. */
  lineY(cssWidth: number): number {
    return this.P(0, 0, this.scene.lineZ)[1] * (cssWidth / LW);
  }

  draw(g: Ctx, w: number, h: number, world: World, hud: HudState, dtSec: number): void {
    const s = w / LW;
    const lh = h / s;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const key = `${w}x${h}@${dpr}`;
    if (key !== this.key || !this.bg) {
      this.key = key;
      this.lh = lh;
      this.bg = this.buildBackground(w, h, dpr, s, lh);
      this.dark = document.createElement('canvas');
      this.dark.width = Math.max(1, Math.round(w * dpr));
      this.dark.height = Math.max(1, Math.round(h * dpr));
    }
    for (const c of world.crossings) {
      const spec = SPECS[c.kind];
      const p = this.P(c.x, spec.ht, this.scene.lineZ);
      this.popups.push({ x: p[0], y: p[1], life: 1, text: `+${c.value}`, big: c.value > 1 });
      this.flash = 0.15;
    }
    this.flash -= dtSec;

    g.save();
    g.scale(s, s);
    g.drawImage(this.bg, 0, 0, LW, lh);
    const cars = [...world.vehicles].sort((a, b) => b.z - a.z);
    for (const v of cars) this.vehicle(g, v);
    const hz = g.createLinearGradient(0, this.scene.cam.hor, 0, this.scene.cam.hor + 70);
    hz.addColorStop(0, `rgba(${HAZE[this.tod]},.5)`);
    hz.addColorStop(1, `rgba(${HAZE[this.tod]},0)`);
    g.fillStyle = hz;
    g.fillRect(0, Math.max(0, this.scene.cam.hor), LW, 70);
    if (this.tod === 'night') this.night(g, cars, s, dpr, 0.8);
    if (this.tod === 'dusk') this.dusk(g, cars, s, dpr);
    if (this.tod === 'rain') this.rain(g, cars, dtSec);
    for (const v of cars) this.box(g, v);
    this.drawPopups(g, dtSec);
    this.cctv(g);
    this.hud(g, world, hud);
    g.restore();
  }

  // ---------------------------------------------------------------- background

  private buildBackground(w: number, h: number, dpr: number, s: number, lh: number): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    const g = cv.getContext('2d');
    if (!g) return cv;
    g.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    const rnd = mulberry(this.seed);
    const r = (a: number, b: number) => a + rnd() * (b - a);
    const { P } = this;
    const sc = this.scene;
    const quad = (a: Pt, b: Pt, c: Pt, d: Pt, col: string) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.lineTo(c[0], c[1]);
      g.lineTo(d[0], d[1]);
      g.closePath();
      g.fill();
    };
    const ground = (x0: number, x1: number, z0: number, z1: number, col: string) =>
      quad(P(x0, 0, z0), P(x1, 0, z0), P(x1, 0, z1), P(x0, 0, z1), col);
    const wall = (xf: number, z0: number, z1: number, y0: number, y1: number, col: string) =>
      quad(P(xf, y0, z0), P(xf, y1, z0), P(xf, y1, z1), P(xf, y0, z1), col);
    this.lit = [];
    this.lamps = [];

    g.fillStyle = SKY[this.tod];
    g.fillRect(0, 0, LW, lh);
    const Z0 = 1.5;
    const ZF = 260;

    // Ground on each side.
    const sideGround: Record<SideKind, string> = {
      shops: '#7d7a70',
      offices: '#8a8a86',
      river: '#4d7487',
      beach: '#e3cf9e',
      park: '#5f9448',
    };
    ground(-200, -sc.road, Z0, ZF, sideGround[sc.left]);
    ground(sc.road, 200, Z0, ZF, sideGround[sc.right]);

    // Asphalt with grain, patches and oil stains.
    ground(-sc.road, sc.road, Z0, ZF, this.tod === 'rain' ? '#3a3d42' : '#45484c');
    for (let i = 0; i < 2200; i++) {
      const z = r(2.5, sc.far);
      const p = P(r(-sc.road, sc.road), 0, z);
      const sz = Math.max(0.6, (sc.cam.f * 0.05) / z);
      const v = (55 + rnd() * 45) | 0;
      g.fillStyle = `rgba(${v},${v},${v + 4},.45)`;
      g.fillRect(p[0], p[1], sz, sz * 0.5);
    }
    for (let i = 0; i < 6; i++) {
      const z = r(5, 60);
      const X = r(-sc.road + 0.5, sc.road - 2);
      ground(X, X + r(0.8, 2), z, z + r(2, 6), 'rgba(28,30,33,.35)');
    }
    for (const l of sc.lanes)
      for (let z = 3; z < 120; z += r(3, 7)) ground(l - 0.25, l + 0.25, z, z + r(1, 3), 'rgba(20,20,22,.22)');
    // Lane dashes between lanes, solid edge lines.
    for (let i = 0; i < sc.lanes.length - 1; i++) {
      const lx = (sc.lanes[i]! + sc.lanes[i + 1]!) / 2;
      for (let z = 2; z < 180; z += 9) ground(lx - 0.08, lx + 0.08, z, z + 3.5, '#e8e6dc');
    }
    ground(-sc.road + 0.15, -sc.road + 0.3, Z0, ZF, '#e8e6dc');
    ground(sc.road - 0.3, sc.road - 0.15, Z0, ZF, '#e8e6dc');
    // Zebra crossing.
    const zc = sc.lineZ + 16;
    for (let x0 = -sc.road + 0.4; x0 < sc.road - 0.5; x0 += 1.05)
      ground(x0, x0 + 0.55, zc, zc + 4, '#e3e1d6');
    // Manhole.
    {
      const p = P(sc.lanes[0]! + 1.2, 0, sc.lineZ + 30);
      g.fillStyle = '#55585c';
      g.beginPath();
      g.ellipse(p[0], p[1], (sc.cam.f * 0.4) / (sc.lineZ + 30), (sc.cam.f * 0.15) / (sc.lineZ + 30), 0, 0, 7);
      g.fill();
    }

    // Kerbs and sidewalks.
    for (const side of [-1, 1] as const) {
      const kind = side < 0 ? sc.left : sc.right;
      const k0 = side * sc.road;
      const k1 = side * (sc.road + 0.2);
      const walkEnd = side * sc.edge;
      ground(Math.min(k1, walkEnd), Math.max(k1, walkEnd), Z0, ZF, kind === 'beach' ? '#cfc6b0' : '#b6b0a1');
      for (let z = 2; z < 180; z += 2) {
        if (side < 0 && kind === 'shops') {
          ground(Math.min(k0, k1), Math.max(k0, k1), z, z + 1, '#e6c84a');
          ground(Math.min(k0, k1), Math.max(k0, k1), z + 1, z + 2, '#f2f2f2');
        } else ground(Math.min(k0, k1), Math.max(k0, k1), z, z + 2, '#d9d5c8');
      }
      g.strokeStyle = 'rgba(120,110,95,.35)';
      g.lineWidth = 0.6;
      g.beginPath();
      for (let z = 3; z < 100; z += 1.5) {
        const a = P(k1, 0, z);
        const b = P(walkEnd, 0, z);
        g.moveTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
      }
      g.stroke();
    }

    // Roadside: buildings, water, sand.
    interface Item {
      z: number;
      draw: () => void;
    }
    const items: Item[] = [];
    const pal = ['#d8cdb8', '#c9a27e', '#a9b7b9', '#e2d6c0', '#b98a6a', '#9fa79a', '#d6c7a3', '#c4b3a0'];
    const signs = ['#d62f2f', '#1d6fd1', '#f0a020', '#2f9a48', '#e2507a', '#ffffff'];
    const glass = ['#5d7d93', '#6b8aa0', '#4f6b80', '#7f97a8', '#8aa0a8'];

    const tree = (x: number, z: number, size = 1) => {
      items.push({
        z,
        draw: () => {
          const f = sc.cam.f;
          const tb = P(x, 0, z);
          const tt = P(x, 3 * size, z);
          const tw = Math.max(1, (f * 0.25 * size) / z);
          g.fillStyle = 'rgba(0,0,0,.25)';
          g.beginPath();
          g.ellipse(tb[0] + (f * 0.8) / z, tb[1], (f * 1.6 * size) / z, (f * 0.5 * size) / z, 0, 0, 7);
          g.fill();
          g.fillStyle = '#5a4532';
          g.fillRect(tb[0] - tw / 2, tt[1], tw, tb[1] - tt[1]);
          const cs = ['#2e5e2a', '#3d7a34', '#4f9442', '#6bb055'];
          cs.forEach((col, i) => {
            g.fillStyle = col;
            for (let k = 0; k < 5; k++) {
              const a = k * 1.26 + i;
              const p = P(
                x + Math.cos(a) * 0.9 * size * (1 - i * 0.2),
                (4.4 + Math.sin(a) * 0.8 * (1 - i * 0.2) + i * 0.25) * size,
                z,
              );
              g.beginPath();
              g.arc(p[0], p[1], (f * (1.3 - i * 0.25) * size) / z, 0, 7);
              g.fill();
            }
          });
        },
      });
    };
    const palm = (x: number, z: number) => {
      items.push({
        z,
        draw: () => {
          const f = sc.cam.f;
          const lean = r(-0.6, 0.6);
          const b = P(x, 0, z);
          const t = P(x + lean, 6.5, z);
          g.strokeStyle = '#8a6a48';
          g.lineWidth = Math.max(1, (f * 0.3) / z);
          g.beginPath();
          g.moveTo(b[0], b[1]);
          g.quadraticCurveTo(b[0], (b[1] + t[1]) / 2, t[0], t[1]);
          g.stroke();
          g.strokeStyle = '#3f8a3a';
          g.lineWidth = Math.max(1, (f * 0.28) / z);
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2;
            const e = P(x + lean + Math.cos(a) * 2.2, 6.1 + Math.sin(a) * 0.6 - 0.6, z + Math.sin(a) * 0.8);
            g.beginPath();
            g.moveTo(t[0], t[1]);
            g.quadraticCurveTo((t[0] + e[0]) / 2, t[1] - (f * 0.6) / z, e[0], e[1]);
            g.stroke();
          }
          g.fillStyle = '#6b4f2a';
          g.beginPath();
          g.arc(t[0], t[1], Math.max(1, (f * 0.25) / z), 0, 7);
          g.fill();
        },
      });
    };
    const pole = (x: number, z: number, arm: number | null) => {
      items.push({
        z,
        draw: () => {
          const f = sc.cam.f;
          const b = P(x, 0, z);
          const t = P(x, 9, z);
          const pw = Math.max(1, (f * 0.28) / z);
          g.fillStyle = '#8e8c86';
          g.fillRect(b[0] - pw / 2, t[1], pw, b[1] - t[1]);
          g.fillStyle = '#6f6d68';
          g.fillRect(b[0] - pw / 2, t[1], pw * 0.35, b[1] - t[1]);
          if (arm !== null) {
            const a1 = P(x, 7.6, z);
            const a2 = P(arm, 7.6, z);
            g.strokeStyle = '#6c6e72';
            g.lineWidth = Math.max(1, (f * 0.12) / z);
            g.beginPath();
            g.moveTo(a1[0], a1[1]);
            g.lineTo(a2[0], a2[1]);
            g.stroke();
            g.fillStyle = '#e4e4d8';
            g.fillRect(a2[0] - (f * 0.35) / z, a2[1], (f * 0.7) / z, (f * 0.18) / z);
          }
        },
      });
      if (arm !== null) this.lamps.push({ x: arm, z, y: 7.5 });
    };

    const shopRow = (side: number, from: number) => {
      const xf = side * from;
      const xb = side * (from + 9);
      let z = 3;
      const segs: { za: number; zb: number; h: number; col: string; sc: string; aw: string }[] = [];
      while (z < sc.far + 50) {
        const len = r(6, 12);
        segs.push({
          za: z,
          zb: z + len,
          h: r(7, 17),
          col: pickOf(pal, rnd()),
          sc: pickOf(signs, rnd()),
          aw: pickOf(signs, rnd()),
        });
        z += len;
      }
      for (const s2 of segs.reverse()) {
        if (s2.h < sc.cam.h)
          quad(
            P(xf, s2.h, s2.za),
            P(xf, s2.h, s2.zb),
            P(xb, s2.h, s2.zb),
            P(xb, s2.h, s2.za),
            shade(s2.col, 0.8),
          );
        quad(P(xf, 0, s2.za), P(xf, s2.h, s2.za), P(xb, s2.h, s2.za), P(xb, 0, s2.za), shade(s2.col, 0.72));
        wall(xf, s2.za, s2.zb, 0, s2.h, s2.col);
        wall(xf, s2.za, s2.zb, s2.h - 0.4, s2.h, shade(s2.col, 0.85));
        wall(xf, s2.za + 0.2, s2.zb - 0.2, 0, 2.6, '#8f8e88');
        for (let y = 0.3; y < 2.5; y += 0.35)
          wall(xf, s2.za + 0.2, s2.zb - 0.2, y, y + 0.06, 'rgba(60,60,60,.35)');
        wall(xf, s2.za + 0.1, s2.zb - 0.1, 2.6, 3.0, s2.aw);
        wall(xf, s2.za + 0.1, s2.zb - 0.1, 2.6, 2.68, 'rgba(255,255,255,.4)');
        wall(xf, s2.za + 0.6, s2.zb - 0.6, 3.2, 4.0, s2.sc);
        wall(
          xf,
          s2.za + 1,
          s2.za + (s2.zb - s2.za) * 0.55,
          3.45,
          3.75,
          s2.sc === '#ffffff' ? '#d62f2f' : 'rgba(255,255,255,.85)',
        );
        for (let y = 4.6; y < s2.h - 1.2; y += 3)
          for (let wz = s2.za + 0.8; wz < s2.zb - 1.4; wz += 2.4) {
            wall(xf, wz, wz + 1.2, y, y + 1.5, rnd() < 0.45 ? '#7f97aa' : '#3d4c5a');
            wall(xf, wz, wz + 1.2, y - 0.12, y, 'rgba(255,255,255,.35)');
            if (rnd() < 0.3) wall(xf, wz + 0.1, wz + 0.55, y + 0.1, y + 0.5, '#d9d9d4');
            if (rnd() < 0.5) this.lit.push({ xf, z: wz, y });
          }
      }
    };

    const officeRow = (side: number, from: number) => {
      const xf = side * from;
      const xb = side * (from + 14);
      let z = 4;
      const segs: { za: number; zb: number; h: number; col: string }[] = [];
      while (z < sc.far + 80) {
        const len = r(12, 22);
        segs.push({ za: z, zb: z + len, h: r(22, 48), col: pickOf(glass, rnd()) });
        z += len + r(1, 4);
      }
      for (const s2 of segs.reverse()) {
        quad(P(xf, 0, s2.za), P(xf, s2.h, s2.za), P(xb, s2.h, s2.za), P(xb, 0, s2.za), shade(s2.col, 0.7));
        wall(xf, s2.za, s2.zb, 0, s2.h, s2.col);
        wall(xf, s2.za, s2.zb, 0, 4, '#cfcac0');
        wall(xf, s2.za + 1, s2.zb - 1, 0.3, 3.4, '#3b4a56');
        for (let y = 5; y < s2.h - 1; y += 3.4) {
          wall(xf, s2.za, s2.zb, y, y + 0.35, 'rgba(255,255,255,.28)');
          for (let wz = s2.za + 0.6; wz < s2.zb - 1; wz += 3)
            if (rnd() < 0.4) this.lit.push({ xf, z: wz, y: y + 0.6 });
        }
        for (let wz = s2.za + 3; wz < s2.zb; wz += 3) wall(xf, wz, wz + 0.25, 4, s2.h, 'rgba(30,40,50,.25)');
      }
    };

    for (const side of [-1, 1] as const) {
      const kind = side < 0 ? sc.left : sc.right;
      const kerb = side * (sc.road + 0.5);
      if (kind === 'shops') {
        shopRow(side, sc.edge);
        for (let z = 6; z < sc.far + 30; z += 22)
          pole(kerb, z + (side > 0 ? 11 : 0), side > 0 ? side * (sc.road - 1.6) : null);
        for (let z = 10; z < sc.far; z += r(22, 36)) tree(side * (sc.edge - 1.2), z);
      } else if (kind === 'offices') {
        officeRow(side, sc.edge);
        for (let z = 8; z < sc.far + 30; z += 26) pole(kerb, z + (side > 0 ? 13 : 0), side * (sc.road - 2));
        for (let z = 6; z < sc.far + 20; z += 12) tree(side * (sc.edge - 1.4), z, 0.8);
      } else if (kind === 'river') {
        const rx = side * sc.edge;
        // Water with ripples and the far bank's skyline.
        for (let i = 0; i < 260; i++) {
          const z = r(3, 200);
          const X = side * r(sc.edge + 0.5, 70);
          const p = P(X, 0, z);
          g.fillStyle = 'rgba(255,255,255,.18)';
          g.fillRect(p[0], p[1], Math.max(1, (sc.cam.f * 1.4) / z), Math.max(0.5, (sc.cam.f * 0.05) / z));
        }
        for (let z = 40; z < 260; z += r(8, 18)) {
          const hb = r(8, 40);
          wall(
            side * 75,
            z,
            z + r(6, 14),
            0,
            hb,
            pickOf(['#b9b2a4', '#9aa4ac', '#c9c0b0', '#8d97a0'], rnd()),
          );
        }
        // Railing posts and rail.
        for (let z = 2; z < sc.far + 20; z += 1.6) {
          const a = P(rx, 0, z);
          const b = P(rx, 1.1, z);
          g.strokeStyle = '#e8e8e0';
          g.lineWidth = Math.max(0.6, (sc.cam.f * 0.08) / z);
          g.beginPath();
          g.moveTo(a[0], a[1]);
          g.lineTo(b[0], b[1]);
          g.stroke();
        }
        wall(rx, 2, sc.far + 20, 1.0, 1.15, '#f2f2ea');
        // A long-tail boat.
        const bz = r(25, 45);
        ground(side * (sc.edge + 6), side * (sc.edge + 8), bz, bz + 7, '#8a4b2a');
        ground(side * (sc.edge + 6.3), side * (sc.edge + 7.7), bz + 1, bz + 5, '#d9b26a');
        for (let z = 12; z < sc.far; z += 30) pole(side * (sc.road + 0.5), z, side * (sc.road - 1.2));
      } else if (kind === 'beach') {
        const sea = side * (sc.edge + 9);
        ground(Math.min(sea, side * 200), Math.max(sea, side * 200), 1.5, 260, '#3c9cc0');
        ground(Math.min(sea, sea + side * 1.2), Math.max(sea, sea + side * 1.2), 1.5, 260, '#e9f4f2');
        for (let i = 0; i < 200; i++) {
          const z = r(3, 200);
          const p = P(side * r(sc.edge + 11, 80), 0, z);
          g.fillStyle = 'rgba(255,255,255,.25)';
          g.fillRect(p[0], p[1], Math.max(1, (sc.cam.f * 1.2) / z), Math.max(0.5, (sc.cam.f * 0.06) / z));
        }
        for (let z = 7; z < sc.far; z += r(6, 11)) {
          const ux = side * r(sc.edge + 2.5, sc.edge + 7.5);
          const col = pickOf(['#e5383b', '#ffc93c', '#3a86ff', '#2ec27e', '#ff4d8d'], rnd());
          items.push({
            z,
            draw: () => {
              const f = sc.cam.f;
              const b = P(ux, 0, z);
              const t = P(ux, 2.2, z);
              g.strokeStyle = '#eee';
              g.lineWidth = Math.max(0.6, (f * 0.06) / z);
              g.beginPath();
              g.moveTo(b[0], b[1]);
              g.lineTo(t[0], t[1]);
              g.stroke();
              g.fillStyle = col;
              g.beginPath();
              g.ellipse(t[0], t[1], (f * 1.1) / z, (f * 0.45) / z, 0, Math.PI, 0);
              g.fill();
            },
          });
        }
        for (let z = 6; z < sc.far + 20; z += r(10, 16)) palm(side * (sc.edge + 1.2), z);
      } else {
        // Park: grass, trees, a low fence, condos far behind.
        for (let z = 30; z < 260; z += r(14, 26)) {
          const hb = r(25, 60);
          const xf = side * r(30, 45);
          wall(xf, z, z + r(10, 16), 0, hb, pickOf(['#e6e1d6', '#d0d4d6', '#c8c0b4'], rnd()));
          for (let y = 3; y < hb - 2; y += 3) wall(xf, z, z + 12, y, y + 0.4, 'rgba(60,70,80,.35)');
        }
        for (let z = 2; z < sc.far + 20; z += 2) {
          const a = P(side * sc.edge, 0, z);
          const b = P(side * sc.edge, 0.8, z);
          g.strokeStyle = '#4a4a44';
          g.lineWidth = Math.max(0.5, (sc.cam.f * 0.05) / z);
          g.beginPath();
          g.moveTo(a[0], a[1]);
          g.lineTo(b[0], b[1]);
          g.stroke();
        }
        for (let z = 6; z < sc.far + 20; z += r(6, 11))
          tree(side * r(sc.edge + 2, sc.edge + 12), z, r(0.9, 1.3));
        for (let z = 14; z < sc.far; z += 28) pole(side * (sc.road + 0.5), z, side * (sc.road - 1.2));
      }
    }

    items.sort((a, b) => b.z - a.z).forEach((it) => it.draw());

    // Overhead wires between poles on shop sides.
    for (const side of [-1, 1] as const) {
      if ((side < 0 ? sc.left : sc.right) !== 'shops') continue;
      const x = side * (sc.road + 0.5);
      const zs: number[] = [];
      for (let z = 6 + (side > 0 ? 11 : 0); z < sc.far + 30; z += 22) zs.push(z);
      [8.6, 8.2, 7.9, 7.5, 7.2].forEach((hh, wi) => {
        if (side > 0 && wi > 2) return;
        g.strokeStyle = wi % 2 ? '#2a2a2a' : '#3a3a3a';
        g.lineWidth = 0.9;
        g.beginPath();
        for (let i = 0; i < zs.length - 1; i++) {
          const a = P(x, hh, zs[i]!);
          const b = P(x, hh, zs[i + 1]!);
          const m = P(x, hh - 0.9 - wi * 0.15, (zs[i]! + zs[i + 1]!) / 2);
          g.moveTo(a[0], a[1]);
          g.quadraticCurveTo(m[0], m[1], b[0], b[1]);
        }
        g.stroke();
      });
    }

    // Distance haze.
    const top = sc.cam.hor - 90;
    const hz = g.createLinearGradient(0, top, 0, sc.cam.hor + 110);
    hz.addColorStop(0, `rgba(${HAZE[this.tod]},.85)`);
    hz.addColorStop(0.45, `rgba(${HAZE[this.tod]},.35)`);
    hz.addColorStop(1, `rgba(${HAZE[this.tod]},0)`);
    g.fillStyle = hz;
    g.fillRect(0, 0, LW, sc.cam.hor + 110);
    return cv;
  }

  // ---------------------------------------------------------------- vehicles

  private quad(g: Ctx, a: Pt, b: Pt, c: Pt, d: Pt) {
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.lineTo(c[0], c[1]);
    g.lineTo(d[0], d[1]);
    g.closePath();
    g.fill();
  }

  /** Rectangle on the vertical plane at distance z (facing the camera). */
  private front(g: Ctx, x0: number, x1: number, y0: number, y1: number, z: number, col: string) {
    const a = this.P(x0, y1, z);
    const b = this.P(x1, y0, z);
    g.fillStyle = col;
    g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  }

  /** Axis-aligned box: the side facing the camera, the top, then the front. */
  private box3(
    g: Ctx,
    X: number,
    w: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    cf: string,
    ct: string,
    cs: string,
  ) {
    const { P } = this;
    const xl = X - w / 2;
    const xr = X + w / 2;
    const cx = this.scene.cam.cx;
    g.fillStyle = cs;
    if (xr < cx) this.quad(g, P(xr, y0, z0), P(xr, y1, z0), P(xr, y1, z1), P(xr, y0, z1));
    else if (xl > cx) this.quad(g, P(xl, y0, z0), P(xl, y1, z0), P(xl, y1, z1), P(xl, y0, z1));
    if (y1 < this.scene.cam.h) {
      g.fillStyle = ct;
      this.quad(g, P(xl, y1, z0), P(xr, y1, z0), P(xr, y1, z1), P(xl, y1, z1));
    }
    this.front(g, xl, xr, y0, y1, z0, cf);
  }

  private shadow(g: Ctx, X: number, w: number, z: number, L: number) {
    const { P } = this;
    g.fillStyle = this.tod === 'day' ? 'rgba(0,0,0,.32)' : 'rgba(0,0,0,.22)';
    this.quad(
      g,
      P(X - w / 2 + 0.25, 0, z - 0.1),
      P(X + w / 2 + 0.45, 0, z - 0.1),
      P(X + w / 2 + 0.45, 0, z + L + 0.5),
      P(X - w / 2 + 0.25, 0, z + L + 0.5),
    );
  }

  private vehicle(g: Ctx, v: Vehicle) {
    if (v.z < 1.3) return;
    const col = pickOf(COLORS[v.kind]!, v.look);
    switch (v.kind) {
      case 'bus':
        return this.bus(g, v, col);
      case 'tuk':
        return this.tuk(g, v, col);
      case 'bike':
      case 'rider':
        return this.bike(g, v, col);
      default:
        return this.car(g, v, col);
    }
  }

  private car(g: Ctx, o: Vehicle, col: string) {
    const X = o.x;
    const z = o.z;
    const w = 1.75;
    const L = 4.3;
    this.shadow(g, X, w, z, L);
    this.front(g, X - w / 2 + 0.08, X - w / 2 + 0.36, 0, 0.4, z + 0.6, '#141414');
    this.front(g, X + w / 2 - 0.36, X + w / 2 - 0.08, 0, 0.4, z + 0.6, '#141414');
    this.box3(g, X, w, 0.25, 0.95, z, z + L, col, shade(col, 1.12), shade(col, 0.68));
    if (o.kind === 'police') this.box3(g, X, w + 0.01, 0.25, 0.55, z, z + L, '#1d2a4a', '#24345a', '#18233d');
    this.box3(g, X, w * 0.86, 0.95, 1.48, z + 1.2, z + 3.4, '#1b2533', shade(col, 1.2), '#2b3746');
    const a = this.P(X - w * 0.43, 1.48, z + 1.2);
    const b = this.P(X + w * 0.43, 0.95, z + 1.2);
    g.fillStyle = 'rgba(170,200,230,.22)';
    g.beginPath();
    g.moveTo(a[0] + (b[0] - a[0]) * 0.15, a[1]);
    g.lineTo(a[0] + (b[0] - a[0]) * 0.38, a[1]);
    g.lineTo(a[0] + (b[0] - a[0]) * 0.22, b[1]);
    g.lineTo(a[0], b[1]);
    g.fill();
    this.front(g, X - w / 2, X + w / 2, 0.25, 0.33, z, shade(col, 0.55));
    this.front(g, X - 0.36, X + 0.36, 0.42, 0.62, z, '#1a1a1a');
    this.front(g, X - 0.22, X + 0.22, 0.3, 0.41, z, '#eeeeea');
    this.front(g, X - w / 2 + 0.1, X - w / 2 + 0.44, 0.62, 0.78, z, '#fff5cc');
    this.front(g, X + w / 2 - 0.44, X + w / 2 - 0.1, 0.62, 0.78, z, '#fff5cc');
    if (o.kind === 'taxi') this.box3(g, X, 0.62, 1.48, 1.72, z + 2, z + 2.4, '#f6d23a', '#ffe066', '#d8b42a');
    if (o.kind === 'police') {
      const on = Math.floor(performance.now() / 140) % 2 === 0;
      this.box3(
        g,
        X - 0.28,
        0.55,
        1.48,
        1.62,
        z + 2,
        z + 2.4,
        on ? '#ff2a2a' : '#5a1010',
        on ? '#ff6a6a' : '#7a2020',
        '#440000',
      );
      this.box3(
        g,
        X + 0.28,
        0.55,
        1.48,
        1.62,
        z + 2,
        z + 2.4,
        on ? '#1a2a6a' : '#2a6aff',
        on ? '#2a3a7a' : '#6a9aff',
        '#001122',
      );
    }
  }

  private bus(g: Ctx, o: Vehicle, col: string) {
    const X = o.x;
    const z = o.z;
    const w = 2.5;
    const L = 11;
    this.shadow(g, X, w, z, L);
    this.front(g, X - w / 2 + 0.1, X - w / 2 + 0.45, 0, 0.6, z + 1.2, '#141414');
    this.front(g, X + w / 2 - 0.45, X + w / 2 - 0.1, 0, 0.6, z + 1.2, '#141414');
    this.box3(g, X, w, 0.35, 3.1, z, z + L, col, shade(col, 0.92), shade(col, 0.86));
    const cx = this.scene.cam.cx;
    const xs = X + w / 2 < cx ? X + w / 2 : X - w / 2 > cx ? X - w / 2 : null;
    if (xs !== null) {
      const { P } = this;
      g.fillStyle = '#2a3644';
      for (let k = 0; k < 7; k++) {
        const za = z + 1.6 + k * 1.3;
        this.quad(g, P(xs, 1.4, za), P(xs, 2.6, za), P(xs, 2.6, za + 1), P(xs, 1.4, za + 1));
      }
      g.fillStyle = '#2f7fc1';
      this.quad(g, P(xs, 0.9, z), P(xs, 1.1, z), P(xs, 1.1, z + L), P(xs, 0.9, z + L));
    }
    this.box3(g, X, 1.4, 3.1, 3.35, z + 3, z + 5.2, '#bdb6a6', '#ccc5b5', '#a9a293');
    this.front(g, X - 1.15, X + 1.15, 1.3, 2.75, z, '#1b2533');
    this.front(g, X - 0.9, X + 0.9, 2.8, 3.02, z, '#ff9a1f');
    this.front(g, X - 0.6, X + 0.2, 2.86, 2.96, z, '#3a2000');
    this.front(g, X - 1.25, X + 1.25, 0.9, 1.1, z, '#2f7fc1');
    this.front(g, X - 1.15, X - 0.8, 0.55, 0.72, z, '#fff5cc');
    this.front(g, X + 0.8, X + 1.15, 0.55, 0.72, z, '#fff5cc');
    const a = this.P(X - 1.15, 2.75, z);
    const b = this.P(X + 1.15, 1.3, z);
    g.fillStyle = 'rgba(170,200,230,.18)';
    g.fillRect(a[0] + (b[0] - a[0]) * 0.1, a[1], (b[0] - a[0]) * 0.12, b[1] - a[1]);
  }

  private tuk(g: Ctx, o: Vehicle, col: string) {
    const X = o.x;
    const z = o.z;
    const f = this.scene.cam.f;
    this.shadow(g, X, 1.3, z, 2.7);
    this.front(g, X - 0.1, X + 0.1, 0, 0.35, z + 0.2, '#111111');
    this.box3(g, X, 1.3, 0.3, 1.0, z + 0.3, z + 2.7, col, shade(col, 1.15), shade(col, 0.7));
    const hp = this.P(X, 1.32, z + 0.9);
    g.fillStyle = '#e0b48e';
    g.beginPath();
    g.arc(hp[0], hp[1], (f * 0.13) / z, 0, 7);
    g.fill();
    this.front(g, X - 0.68, X - 0.6, 1.0, 1.65, z + 0.3, '#cfcfcf');
    this.front(g, X + 0.6, X + 0.68, 1.0, 1.65, z + 0.3, '#cfcfcf');
    this.box3(g, X, 1.45, 1.65, 1.82, z + 0.3, z + 2.7, shade(col, 0.9), '#e9e2c9', '#c9c2a8');
    this.front(g, X - 0.72, X + 0.72, 1.65, 1.82, z + 0.3, col);
    this.box3(g, X, 0.55, 0.3, 0.75, z, z + 0.5, shade(col, 0.9), shade(col, 1.1), shade(col, 0.6));
    const hl = this.P(X, 0.62, z);
    g.fillStyle = '#fff5cc';
    g.beginPath();
    g.arc(hl[0], hl[1], Math.max(1, (f * 0.09) / z), 0, 7);
    g.fill();
  }

  private bike(g: Ctx, o: Vehicle, col: string) {
    const X = o.x;
    const z = o.z;
    const f = this.scene.cam.f;
    const rider = o.kind === 'rider';
    this.shadow(g, X, 0.5, z, 1.8);
    this.front(g, X - 0.07, X + 0.07, 0, 0.55, z + 0.1, '#111111');
    this.box3(g, X, 0.42, 0.35, 0.85, z + 0.25, z + 1.7, col, shade(col, 1.15), shade(col, 0.68));
    this.front(g, X - 0.38, X + 0.38, 1.0, 1.06, z + 0.45, '#8a8a8a');
    const shirt = rider ? col : pickOf(SHIRTS, (o.look * 7.3) % 1);
    this.box3(g, X, 0.48, 0.85, 1.42, z + 0.72, z + 1.05, shirt, shade(shirt, 1.12), shade(shirt, 0.7));
    this.front(g, X - 0.3, X - 0.18, 1.0, 1.3, z + 0.6, shade(shirt, 0.9));
    this.front(g, X + 0.18, X + 0.3, 1.0, 1.3, z + 0.6, shade(shirt, 0.9));
    if (rider) {
      this.box3(g, X, 0.5, 1.05, 1.5, z + 1.12, z + 1.6, col, shade(col, 1.18), shade(col, 0.7));
      this.front(g, X - 0.2, X + 0.2, 1.2, 1.3, z + 1.12, 'rgba(255,255,255,.8)');
    }
    const hp = this.P(X, 1.6, z + 0.88);
    const hr = Math.max(1.2, (f * 0.15) / z);
    g.fillStyle = rider ? '#f2f2f2' : pickOf(HELMETS, (o.look * 13.7) % 1);
    g.beginPath();
    g.arc(hp[0], hp[1], hr, 0, 7);
    g.fill();
    g.fillStyle = '#16202c';
    g.fillRect(hp[0] - hr * 0.75, hp[1] - hr * 0.1, hr * 1.5, hr * 0.55);
    g.fillStyle = 'rgba(255,255,255,.45)';
    g.beginPath();
    g.arc(hp[0] - hr * 0.35, hp[1] - hr * 0.45, hr * 0.28, 0, 7);
    g.fill();
    const hl = this.P(X, 0.8, z + 0.25);
    g.fillStyle = '#fff5cc';
    g.beginPath();
    g.arc(hl[0], hl[1], Math.max(1, (f * 0.08) / z), 0, 7);
    g.fill();
  }

  /** Headlight positions (logical px) and their distance. */
  private headlights(v: Vehicle): Pt[] {
    const { P } = this;
    const s = SPECS[v.kind];
    if (s.small) return [P(v.x, 0.8, v.z + 0.25)];
    if (v.kind === 'tuk') return [P(v.x, 0.62, v.z)];
    const d = v.kind === 'bus' ? 0.98 : s.w / 2 - 0.27;
    const y = v.kind === 'bus' ? 0.64 : 0.7;
    return [P(v.x - d, y, v.z), P(v.x + d, y, v.z)];
  }

  private bbox(v: Vehicle): [number, number, number, number] {
    const s = SPECS[v.kind];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const X of [v.x - s.w / 2, v.x + s.w / 2])
      for (const Y of [0, s.ht])
        for (const Z of [v.z, v.z + s.L]) {
          const p = this.P(X, Y, Z);
          x0 = Math.min(x0, p[0]);
          y0 = Math.min(y0, p[1]);
          x1 = Math.max(x1, p[0]);
          y1 = Math.max(y1, p[1]);
        }
    return [x0, y0, x1 - x0, y1 - y0];
  }

  /** Detector-style corner brackets with a label and a made-up confidence. */
  private box(g: Ctx, v: Vehicle) {
    if (v.z > 55 || v.z < 1.6) return;
    const [bx, by, bw, bh] = this.bbox(v);
    const col = v.counted ? '#3cff7a' : 'rgba(60,255,122,.55)';
    const L = Math.min(8, bw * 0.3);
    g.strokeStyle = col;
    g.lineWidth = 1.4;
    g.beginPath();
    for (const [a, b, sx, sy] of [
      [bx, by, 1, 1],
      [bx + bw, by, -1, 1],
      [bx, by + bh, 1, -1],
      [bx + bw, by + bh, -1, -1],
    ] as const) {
      g.moveTo(a + sx * L, b);
      g.lineTo(a, b);
      g.lineTo(a, b + sy * L);
    }
    g.stroke();
    if (v.z < 24) {
      const text = `${LABEL[v.kind]} ${(0.86 + (v.look * 13) / 100).toFixed(2)}`;
      g.font = '8px monospace';
      const tw = g.measureText(text).width + 5;
      g.fillStyle = v.counted ? 'rgba(30,140,70,.85)' : 'rgba(0,0,0,.5)';
      g.fillRect(bx, by - 11, tw, 10);
      g.fillStyle = v.counted ? '#fff' : '#3cff7a';
      g.fillText(text, bx + 2.5, by - 3);
    }
  }

  // ---------------------------------------------------------------- lighting & weather

  private darkLayer(s: number, dpr: number): CanvasRenderingContext2D | null {
    if (!this.dark) return null;
    const l = this.dark.getContext('2d');
    if (!l) return null;
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, this.dark.width, this.dark.height);
    l.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    return l;
  }

  private night(g: Ctx, cars: Vehicle[], s: number, dpr: number, strength: number) {
    const { P } = this;
    const f = this.scene.cam.f;
    const l = this.darkLayer(s, dpr);
    if (!l) return;
    l.fillStyle = `rgba(6,10,28,${strength})`;
    l.fillRect(0, 0, LW, this.lh);
    l.globalCompositeOperation = 'destination-out';
    for (const p of this.lamps) {
      const q = P(p.x, 0, p.z);
      const r = (f * 5.5) / p.z;
      l.save();
      l.translate(q[0], q[1]);
      l.scale(1, 0.42);
      const gr = l.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, 'rgba(0,0,0,.85)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = gr;
      l.beginPath();
      l.arc(0, 0, r, 0, 7);
      l.fill();
      l.restore();
    }
    for (const o of cars) {
      const sp = SPECS[o.kind];
      const z0 = o.z;
      const z1 = Math.max(1.2, z0 - 11);
      const wd = sp.w / 2;
      const a = P(o.x - wd, 0, z0);
      const b = P(o.x + wd, 0, z0);
      const c = P(o.x + wd + 1.8, 0, z1);
      const d = P(o.x - wd - 1.8, 0, z1);
      const gr = l.createLinearGradient(0, a[1], 0, c[1]);
      gr.addColorStop(0, 'rgba(0,0,0,.95)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = gr;
      l.beginPath();
      l.moveTo(a[0], a[1]);
      l.lineTo(b[0], b[1]);
      l.lineTo(c[0], c[1]);
      l.lineTo(d[0], d[1]);
      l.fill();
      const [bx, by, bw, bh] = this.bbox(o);
      const rr = Math.max(bw, bh) * 0.7;
      const g2 = l.createRadialGradient(bx + bw / 2, by + bh / 2, 0, bx + bw / 2, by + bh / 2, rr);
      g2.addColorStop(0, 'rgba(0,0,0,.5)');
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g2;
      l.beginPath();
      l.arc(bx + bw / 2, by + bh / 2, rr, 0, 7);
      l.fill();
    }
    g.drawImage(this.dark!, 0, 0, LW, this.lh);
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(255,196,110,.5)';
    for (const w of this.lit) {
      const a = P(w.xf, w.y + 1.5, w.z);
      const b = P(w.xf, w.y, w.z + 1.2);
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], P(w.xf, w.y + 1.5, w.z + 1.2)[1]);
      g.lineTo(b[0], b[1]);
      g.lineTo(a[0], P(w.xf, w.y, w.z)[1]);
      g.fill();
    }
    for (const p of this.lamps) {
      const q = P(p.x, p.y, p.z);
      const r = (f * 2.2) / p.z;
      const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
      gr.addColorStop(0, 'rgba(255,200,110,.7)');
      gr.addColorStop(1, 'rgba(255,200,110,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(q[0], q[1], r, 0, 7);
      g.fill();
    }
    this.glows(g, cars, 1);
    g.globalCompositeOperation = 'source-over';
  }

  /** Headlight glare and police lights (additive). */
  private glows(g: Ctx, cars: Vehicle[], k: number) {
    const f = this.scene.cam.f;
    for (const o of cars) {
      for (const p of this.headlights(o)) {
        const r = Math.max(4, (f * 1.1) / o.z);
        const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
        gr.addColorStop(0, `rgba(255,250,225,${0.95 * k})`);
        gr.addColorStop(0.25, `rgba(255,245,210,${0.45 * k})`);
        gr.addColorStop(1, 'rgba(255,245,210,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(p[0], p[1], r, 0, 7);
        g.fill();
      }
      if (o.kind === 'police') {
        const on = Math.floor(performance.now() / 140) % 2 === 0;
        const cl = on ? '255,40,40' : '40,90,255';
        const q = this.P(o.x, 1.6, o.z + 2.2);
        const r = (f * 4) / o.z;
        const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
        gr.addColorStop(0, `rgba(${cl},${0.6 * k})`);
        gr.addColorStop(1, `rgba(${cl},0)`);
        g.fillStyle = gr;
        g.beginPath();
        g.arc(q[0], q[1], r, 0, 7);
        g.fill();
      }
    }
  }

  private dusk(g: Ctx, cars: Vehicle[], s: number, dpr: number) {
    g.fillStyle = 'rgba(255,120,50,.16)';
    g.fillRect(0, 0, LW, this.lh);
    this.night(g, cars, s, dpr, 0.35);
  }

  private rain(g: Ctx, cars: Vehicle[], dt: number) {
    g.fillStyle = 'rgba(45,62,85,.3)';
    g.fillRect(0, 0, LW, this.lh);
    const f = this.scene.cam.f;
    g.globalCompositeOperation = 'lighter';
    for (const o of cars)
      for (const p of this.headlights(o)) {
        const len = Math.min(120, (f * 3) / o.z);
        const gr = g.createLinearGradient(0, p[1], 0, p[1] + len);
        gr.addColorStop(0, 'rgba(255,245,210,.25)');
        gr.addColorStop(1, 'rgba(255,245,210,0)');
        g.fillStyle = gr;
        g.fillRect(p[0] - Math.max(1, (f * 0.12) / o.z), p[1], Math.max(2, (f * 0.24) / o.z), len);
      }
    this.glows(g, cars, 0.6);
    g.globalCompositeOperation = 'source-over';
    while (this.drops.length < 150)
      this.drops.push({
        x: Math.random() * (LW + 40) - 40,
        y: Math.random() * this.lh * 2 - this.lh,
        v: 550 + Math.random() * 250,
        l: 9 + Math.random() * 9,
      });
    g.strokeStyle = 'rgba(205,218,235,.42)';
    g.lineWidth = 1;
    g.beginPath();
    for (const d of this.drops) {
      d.y += d.v * dt;
      d.x += d.v * dt * 0.15;
      if (d.y > this.lh) {
        d.y = -Math.random() * 60;
        d.x = Math.random() * (LW + 40) - 40;
        if (Math.random() < 0.6)
          this.ripples.push({
            X: (Math.random() * 2 - 1) * this.scene.road,
            Z: 3 + Math.random() * 37,
            r: 0,
            a: 0.7,
          });
      }
      g.moveTo(d.x, d.y);
      g.lineTo(d.x - d.l * 0.15, d.y - d.l);
    }
    g.stroke();
    for (const r of this.ripples) {
      r.r += 0.6 * dt;
      r.a -= dt;
      const p = this.P(r.X, 0, r.Z);
      const rr = (f * r.r) / r.Z;
      g.strokeStyle = `rgba(215,228,242,${Math.max(0, r.a)})`;
      g.beginPath();
      g.ellipse(p[0], p[1], rr, rr * 0.35, 0, 0, 7);
      g.stroke();
    }
    this.ripples = this.ripples.filter((r) => r.a > 0);
  }

  // ---------------------------------------------------------------- overlay

  private drawPopups(g: Ctx, dt: number) {
    for (const p of this.popups) {
      p.y -= 45 * dt;
      p.life -= dt * 1.3;
      const a = Math.max(0, p.life);
      g.fillStyle = p.big ? `rgba(255,210,63,${a})` : `rgba(60,255,122,${a})`;
      g.font = `bold ${p.big ? 20 : 13}px sans-serif`;
      g.fillText(p.text, p.x + 10, p.y);
    }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  private cctv(g: Ctx) {
    g.fillStyle = 'rgba(0,0,0,.07)';
    for (let y = 0; y < this.lh; y += 3) g.fillRect(0, y, LW, 1);
    const v = g.createRadialGradient(LW / 2, this.lh / 2, this.lh * 0.3, LW / 2, this.lh / 2, this.lh * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,.5)');
    g.fillStyle = v;
    g.fillRect(0, 0, LW, this.lh);
    g.fillStyle = 'rgba(255,255,255,.06)';
    for (let i = 0; i < 80; i++) g.fillRect(Math.random() * LW, Math.random() * this.lh, 1, 1);
  }

  private rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  private hud(g: Ctx, world: World, hud: HudState) {
    const sc = this.scene;
    const now = performance.now();
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fillRect(0, 0, LW, 24);
    if (Math.floor(now / 500) % 2 === 0) {
      g.fillStyle = '#ff3b3b';
      g.beginPath();
      g.arc(12, 12, 4, 0, 7);
      g.fill();
    }
    g.fillStyle = '#e8e8e8';
    g.font = '10px monospace';
    g.fillText(`REC  CAM-0${SCENE_NO[sc.id] ?? 1}  ${sc.street}`, 22, 16);
    const secs = Math.floor(world.t);
    const mm = String(12 + Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    g.textAlign = 'right';
    g.fillText(`${CLOCK[this.tod]}:${mm}:${ss}`, LW - 8, 16);
    g.textAlign = 'left';

    // Count line.
    const lineY = this.P(0, 0, sc.lineZ)[1];
    const l0 = Math.max(0, this.P(-sc.road, 0, sc.lineZ)[0]);
    const l1 = Math.min(LW, this.P(sc.road, 0, sc.lineZ)[0]);
    const counting = hud.remaining !== null;
    g.save();
    g.shadowColor = '#3cff7a';
    g.shadowBlur = this.flash > 0 ? 16 : 7;
    g.fillStyle = counting ? '#3cff7a' : 'rgba(60,255,122,.45)';
    g.fillRect(l0, lineY - 1.5, l1 - l0, 3);
    g.restore();
    g.fillStyle = 'rgba(0,0,0,.55)';
    this.rr(g, l1 - 62, lineY - 17, 60, 12, 3);
    g.fill();
    g.fillStyle = '#3cff7a';
    g.font = '8px monospace';
    g.fillText('COUNT LINE', l1 - 59, lineY - 8);

    if (!counting) {
      if (hud.tag) {
        g.fillStyle = 'rgba(8,10,14,.78)';
        this.rr(g, LW - 135, 32, 127, 30, 10);
        g.fill();
        g.fillStyle = '#ffd23f';
        g.font = 'bold 13px Kanit, sans-serif';
        g.textAlign = 'center';
        g.fillText(hud.tag, LW - 71, 52);
        g.textAlign = 'left';
      }
      return;
    }
    const rem = Math.max(0, hud.remaining!);
    g.fillStyle = 'rgba(8,10,14,.78)';
    this.rr(g, LW - 135, 32, 127, 72, 12);
    g.fill();
    g.strokeStyle = 'rgba(255,80,80,.6)';
    g.lineWidth = 1;
    this.rr(g, LW - 135, 32, 127, 72, 12);
    g.stroke();
    g.save();
    g.shadowColor = '#ff3b3b';
    g.shadowBlur = this.flash > 0 ? 24 : 12;
    g.fillStyle = this.flash > 0 && hud.showCount ? '#fff' : '#ff4646';
    g.font = 'bold 44px monospace';
    g.textAlign = 'center';
    g.fillText(hud.showCount ? String(world.count) : '??', LW - 71, 83);
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.15)';
    this.rr(g, LW - 121, 91, 100, 5, 2.5);
    g.fill();
    g.fillStyle = rem < 3 ? '#ffd23f' : '#ff4646';
    this.rr(g, LW - 121, 91, Math.max(5, (100 * rem) / hud.total), 5, 2.5);
    g.fill();
    g.fillStyle = '#dddddd';
    g.font = '10px monospace';
    g.textAlign = 'right';
    g.fillText(`${Math.ceil(rem)}s`, LW - 14, 46);
    g.textAlign = 'left';
    if (rem < 3 && rem > 0) {
      g.save();
      const k = 1 + 0.08 * Math.sin(now / 60);
      g.translate(LW / 2, lineY + 40);
      g.scale(k, k);
      g.fillStyle = '#ffd23f';
      g.font = 'bold 16px Kanit, sans-serif';
      g.textAlign = 'center';
      g.shadowColor = '#000';
      g.shadowBlur = 6;
      g.fillText(hud.tag ?? '', 0, 0);
      g.restore();
    }
  }
}

const SCENE_NO: Record<string, number> = { soi: 3, avenue: 1, river: 7, beach: 5 };
