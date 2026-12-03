import { fadeAlpha } from './logic';

/**
 * Drawing surface: strokes are kept in normalised coordinates (0–1) so the picture
 * survives resizes, and can be undone or faded. One drawing finger at a time —
 * extra pointers (a resting palm) are ignored.
 */
export const ERASER = 'eraser';

export interface Stroke {
  /** A colour, or ERASER (paints the background colour). */
  color: string;
  /** Background fill instead of a line (undoable like a stroke, never fades). */
  fill?: boolean;
  /** Width as a fraction of the canvas width. */
  size: number;
  points: number[];
  at: number;
}

export class DrawPad {
  strokes: Stroke[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private activePointer: number | null = null;
  private dpr = 1;

  constructor(
    private readonly now: () => number,
    private readonly fadeMs: number | null,
  ) {}

  private observer: ResizeObserver | null = null;

  /** Use as a React callback ref: attaches, keeps the bitmap sized, detaches on null. */
  attach(canvas: HTMLCanvasElement | null): void {
    if (canvas === this.canvas) return;
    this.observer?.disconnect();
    this.observer = null;
    this.canvas = canvas;
    this.activePointer = null;
    if (canvas && typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(canvas);
    }
    this.resize();
  }

  resize(): void {
    const c = this.canvas;
    if (!c) return;
    const r = c.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.max(1, Math.round(r.width * this.dpr));
    c.height = Math.max(1, Math.round(r.height * this.dpr));
    this.redraw();
  }

  private norm(e: PointerEvent): [number, number] {
    const r = this.canvas!.getBoundingClientRect();
    return [(e.clientX - r.left) / (r.width || 1), (e.clientY - r.top) / (r.height || 1)];
  }

  down(e: PointerEvent, color: string, size: number): void {
    if (!this.canvas || this.activePointer !== null) return;
    this.activePointer = e.pointerId;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events */
    }
    const [x, y] = this.norm(e);
    this.strokes.push({ color, size, points: [x, y], at: this.now() });
    this.redraw();
  }

  move(e: PointerEvent): void {
    if (e.pointerId !== this.activePointer) return;
    const s = this.strokes[this.strokes.length - 1];
    if (!s) return;
    // Coalesced events give smooth lines on fast strokes.
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    for (const ev of events.length ? events : [e]) s.points.push(...this.norm(ev));
    s.at = this.now();
    this.redraw();
  }

  up(e: PointerEvent): void {
    if (e.pointerId === this.activePointer) this.activePointer = null;
  }

  undo(): void {
    this.strokes.pop();
    this.redraw();
  }

  /** Paint the background under the drawing. */
  fillBackground(color: string): void {
    this.strokes.push({ color, size: 0, points: [], at: this.now(), fill: true });
    this.redraw();
  }

  clear(): void {
    this.strokes = [];
    this.redraw();
  }

  redraw(): void {
    const c = this.canvas;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const w = c.width;
    const h = c.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const now = this.now();
    if (this.fadeMs)
      this.strokes = this.strokes.filter((s) => s.fill || fadeAlpha(now - s.at, this.fadeMs!) > 0);
    const bg = this.strokes.findLast((s) => s.fill)?.color ?? '#ffffff';
    g.globalAlpha = 1;
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const s of this.strokes) {
      if (s.fill) continue;
      g.globalAlpha = this.fadeMs ? fadeAlpha(now - s.at, this.fadeMs) : 1;
      const color = s.color === ERASER ? bg : s.color;
      g.strokeStyle = color;
      g.fillStyle = color;
      g.lineWidth = s.size * w;
      const p = s.points;
      if (p.length === 2) {
        g.beginPath();
        g.arc(p[0]! * w, p[1]! * h, (s.size * w) / 2, 0, Math.PI * 2);
        g.fill();
        continue;
      }
      g.beginPath();
      g.moveTo(p[0]! * w, p[1]! * h);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]! * w, p[i + 1]! * h);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
}
