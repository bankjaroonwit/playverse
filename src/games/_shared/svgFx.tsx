/* eslint-disable react-refresh/only-export-components -- the hook and the layer that draws it belong together */
import { useRef, useState, type CSSProperties } from 'react';
import type { GameContext } from '@/core/game/contract';

/** Short-lived effects drawn inside a game's SVG (styles come with puzzleRounds' CSS). */
type Kind = 'ring' | 'burst' | 'confetti' | 'float';
interface Fx {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  color: string;
  text?: string;
  size: number;
}
const MS: Record<Kind, number> = { ring: 460, burst: 720, confetti: 1700, float: 1120 };
const PAPER = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

export function useFx(ctx: GameContext) {
  const [list, setList] = useState<Fx[]>([]);
  const seq = useRef(0);
  const add = (
    kind: Kind,
    x: number,
    y: number,
    o: { color?: string; text?: string; size?: number } = {},
  ) => {
    const id = ++seq.current;
    setList((l) => [...l, { id, kind, x, y, color: o.color ?? '#fff', text: o.text, size: o.size ?? 1 }]);
    ctx.timer.after(MS[kind], () => setList((l) => l.filter((f) => f.id !== id)));
  };
  return { list, add };
}

export function FxLayer({ list }: { list: readonly Fx[] }) {
  return list.map((f) => {
    if (f.kind === 'ring')
      return <circle key={f.id} className="fx-ring" cx={f.x} cy={f.y} r={52 * f.size} stroke={f.color} />;
    if (f.kind === 'float')
      return (
        <text key={f.id} className="fx-float" x={f.x} y={f.y} textAnchor="middle" fill={f.color}>
          {f.text}
        </text>
      );
    const paper = f.kind === 'confetti';
    const n = paper ? 40 : 12;
    const reach = (paper ? 320 : 90) * f.size;
    return (
      <g key={f.id} transform={`translate(${f.x} ${f.y})`} className={`fx ${f.kind}`}>
        {Array.from({ length: n }, (_, k) => {
          const a = (k / n) * Math.PI * 2 + (k % 3) * 0.3;
          const d = reach * (0.45 + ((k * 37) % 55) / 100);
          return (
            <circle
              key={k}
              r={(5 + (k % 4) * 2) * (paper ? 1 : f.size)}
              style={
                {
                  '--dx': `${Math.cos(a) * d}px`,
                  '--dy': `${paper ? -Math.abs(Math.sin(a)) * d - 20 : Math.sin(a) * d}px`,
                  fill: paper ? PAPER[k % 5] : f.color,
                  animationDelay: `${(k % 4) * 22}ms`,
                } as CSSProperties
              }
            />
          );
        })}
      </g>
    );
  });
}
