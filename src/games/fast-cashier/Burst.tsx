import type { CSSProperties } from 'react';

const PAPER_COLORS = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

export function Burst({ n, kind }: { n: number; kind: 'confetti' | 'coins' | 'smoke' }) {
  return (
    <div className={`fc-burst ${kind}`}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + (i % 3) * 0.2;
        const d = 70 + ((i * 37) % 90);
        return (
          <i
            key={i}
            style={
              {
                '--dx': `${Math.cos(a) * d}px`,
                '--dy': `${Math.sin(a) * d - 40}px`,
                background: kind === 'confetti' ? PAPER_COLORS[i % 5] : undefined,
                animationDelay: `${(i % 5) * 25}ms`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
