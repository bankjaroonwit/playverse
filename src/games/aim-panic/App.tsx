import { useEffect, useRef, useState } from 'react';
import { makeAttemptsApp, type PlayProps } from '../_shared/AttemptRunner';
import type { GameAppProps } from '../_shared/react';
import { useLatest } from '../_shared/hooks';
import { DISPLAY, INK } from '../_shared/ui';
import {
  CLOCK_BONUS_MS,
  EXPIRE_PENALTY,
  MISS_PENALTY,
  comboMultiplier,
  hitPoints,
  makeTarget,
  spawnGap,
  type TargetSpec,
} from './logic';

interface Target extends TargetSpec {
  id: number;
  born: number;
}
interface Pop {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  at: number;
}

const STYLE: Record<TargetSpec['kind'], { ring: string[]; mark: string }> = {
  normal: { ring: ['#ff4d8d', '#fff', '#ff4d8d'], mark: '' },
  golden: { ring: ['#ffc93c', '#fff6c2', '#ffb000'], mark: '★' },
  bomb: { ring: ['#231942', '#4a3f6b', '#231942'], mark: '💣' },
  clock: { ring: ['#2a9de0', '#e6f5ff', '#2a9de0'], mark: '⏱' },
};

function Play({ ctx, running, onScore, onEnd }: PlayProps) {
  const limit = Number(ctx.settings.time ?? '30') * 1000;
  const opts = {
    decoys: ctx.modifiers.includes('decoys'),
    tiny: ctx.modifiers.includes('tiny'),
    moving: ctx.modifiers.includes('moving'),
  };
  const arena = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ targets: [] as Target[], pops: [] as Pop[], combo: 0, now: 0 });
  const [shake, setShake] = useState(false);
  const game = useRef({
    targets: [] as Target[],
    pops: [] as Pop[],
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    elapsed: 0,
    deadline: limit,
    nextSpawn: 300,
    nextId: 1,
    over: false,
  });
  const endRef = useLatest(onEnd);
  const scoreRef = useLatest(onScore);

  useEffect(() => {
    const g = game.current;
    const off = ctx.onFrame((dt, now) => {
      if (g.over) return;
      g.elapsed += dt;
      const sec = dt / 1000;
      if (g.elapsed >= g.nextSpawn) {
        g.targets.push({ ...makeTarget(ctx.rng, g.elapsed, opts), id: g.nextId++, born: now });
        g.nextSpawn = g.elapsed + spawnGap(g.elapsed);
      }
      for (const t of g.targets) {
        t.x += t.vx * sec;
        t.y += t.vy * sec;
        if (t.x < 0.08 || t.x > 0.92) t.vx *= -1;
        if (t.y < 0.1 || t.y > 0.9) t.vy *= -1;
      }
      // Expired targets break the combo (bombs and clocks just vanish).
      const before = g.targets.length;
      g.targets = g.targets.filter((t) => {
        const alive = now - t.born < t.lifeMs;
        if (!alive && (t.kind === 'normal' || t.kind === 'golden')) {
          g.combo = 0;
          g.score = Math.max(0, g.score - EXPIRE_PENALTY);
          g.pops.push({
            id: g.nextId++,
            x: t.x,
            y: t.y,
            text: `−${EXPIRE_PENALTY}`,
            color: '#8d86a8',
            at: now,
          });
          scoreRef.current(g.score);
        }
        return alive;
      });
      if (before !== g.targets.length) ctx.audio.play('tick');
      g.pops = g.pops.filter((p) => now - p.at < 700);
      const left = g.deadline - g.elapsed;
      ctx.hud.setTimer(Math.max(0, left));
      if (left <= 0) {
        g.over = true;
        ctx.hud.setTimer(null);
        endRef.current(g.score, { bestCombo: g.bestCombo, hits: g.hits });
      }
      setView({ targets: [...g.targets], pops: [...g.pops], combo: g.combo, now });
    });
    return () => {
      off();
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop per run
  }, []);

  const tap = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const g = game.current;
    const el = arena.current;
    if (!running || g.over || !el) return;
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const unit = Math.min(rect.width, rect.height);
    // Topmost (newest) target under the finger, with a little forgiveness.
    let hit: Target | null = null;
    let ratio = 1;
    for (let i = g.targets.length - 1; i >= 0; i--) {
      const t = g.targets[i]!;
      const d = Math.hypot(px - t.x * rect.width, py - t.y * rect.height) / (t.r * unit);
      if (d <= 1.05) {
        hit = t;
        ratio = Math.min(1, d);
        break;
      }
    }
    const pop = (text: string, color: string, x: number, y: number) =>
      g.pops.push({ id: g.nextId++, x, y, text, color, at: ctx.timer.now() });
    const fx = px / rect.width;
    const fy = py / rect.height;
    if (!hit) {
      g.combo = 0;
      g.score = Math.max(0, g.score - MISS_PENALTY);
      pop(`−${MISS_PENALTY}`, '#8d86a8', fx, fy);
      ctx.audio.play('miss');
    } else {
      g.targets = g.targets.filter((t) => t !== hit);
      if (hit.kind === 'bomb') {
        g.combo = 0;
        g.score = Math.max(0, g.score + hitPoints('bomb', ratio, 0));
        pop('💥 −100', '#ff4d8d', hit.x, hit.y);
        ctx.audio.play('miss');
        ctx.haptics.vibrate('heavy');
        setShake(true);
        ctx.timer.after(250, () => setShake(false));
      } else if (hit.kind === 'clock') {
        g.deadline += CLOCK_BONUS_MS;
        pop('+2s', '#2a9de0', hit.x, hit.y);
        ctx.audio.play('score');
      } else {
        const pts = hitPoints(hit.kind, ratio, g.combo);
        g.combo += 1;
        g.hits += 1;
        g.bestCombo = Math.max(g.bestCombo, g.combo);
        g.score += pts;
        pop(`+${pts}`, hit.kind === 'golden' ? '#e09a00' : '#231942', hit.x, hit.y);
        ctx.audio.play(ratio <= 0.3 ? 'score' : 'tap');
        ctx.haptics.vibrate('light');
      }
    }
    scoreRef.current(g.score);
  };

  const { now } = view;
  const mult = comboMultiplier(view.combo);

  return (
    <div
      ref={arena}
      onPointerDown={tap}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        touchAction: 'none',
        userSelect: 'none',
        containerType: 'size',
        background: 'radial-gradient(circle at 50% 40%, #fffaf0, #ffe9cc)',
        transform: shake ? 'translate(4px, -3px)' : undefined,
      }}
    >
      {view.combo >= 2 && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            right: 12,
            fontFamily: DISPLAY,
            fontSize: 20,
            color: mult > 1 ? '#ff4d8d' : INK,
            pointerEvents: 'none',
          }}
        >
          🔥 {view.combo} {mult > 1 ? `×${mult}` : ''}
        </div>
      )}
      {view.targets.map((t) => {
        const k = Math.min(1, (now - t.born) / t.lifeMs);
        const grow = Math.min(1, (now - t.born) / 120);
        const scale = grow * (1 - k * 0.45);
        const s = STYLE[t.kind];
        const size = `${t.r * 200}cqmin`;
        return (
          <div
            key={t.id}
            style={{
              position: 'absolute',
              left: `${t.x * 100}%`,
              top: `${t.y * 100}%`,
              width: size,
              height: size,
              transform: `translate(-50%, -50%) scale(${scale})`,
              borderRadius: '50%',
              border: `3px solid ${INK}`,
              background: `radial-gradient(circle, ${s.ring[2]} 0 18%, ${s.ring[1]} 18% 36%, ${s.ring[0]} 36% 58%, ${s.ring[1]} 58% 76%, ${s.ring[0]} 76%)`,
              display: 'grid',
              placeItems: 'center',
              fontSize: `${t.r * 90}cqmin`,
              color: '#fff',
              pointerEvents: 'none',
              opacity: 1 - Math.max(0, k - 0.8) * 4,
              boxShadow: t.kind === 'golden' ? '0 0 18px 4px #ffd75e' : `0 3px 0 ${INK}`,
            }}
          >
            {s.mark}
          </div>
        );
      })}
      {view.pops.map((p) => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            left: `${p.x * 100}%`,
            top: `${p.y * 100}%`,
            transform: `translate(-50%, ${-60 - (now - p.at) / 12}%)`,
            fontFamily: DISPLAY,
            fontSize: 22,
            color: p.color,
            textShadow: '0 2px 0 #fff',
            opacity: 1 - (now - p.at) / 700,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {p.text}
        </div>
      ))}
    </div>
  );
}

const Runner = makeAttemptsApp({
  icon: '🎯',
  howTo: {
    th: 'แตะเป้าให้โดนกลางที่สุดก่อนมันหด! ต่อคอมโบได้แต้มคูณ เป้าทอง ×3 นาฬิกา +2 วิ ห้ามแตะระเบิด!',
    en: 'Tap targets dead-centre before they shrink! Combos multiply, gold ×3, clocks +2 s — never tap a bomb!',
  },
  unit: 'points',
  Play,
});

export function AimPanic(props: GameAppProps) {
  return <Runner {...props} />;
}
