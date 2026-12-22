import type { CSSProperties, ReactNode } from 'react';
import { Face } from './Face';
import type { Case } from './logic';
import type { Text } from './text';

const PAPER = ['#ffd60a', '#ff4d8d', '#4ade80', '#38bdf8', '#fff'];

/** The reveal: who it really was, what was won, and the lie or disguise explained. */
export function Verdict({
  t,
  file,
  title,
  pick,
  points,
  notes,
  footer,
  ready,
  last,
  onNext,
}: {
  t: Text;
  file: Case;
  title: string;
  /** The accused, or null when nobody was. */
  pick: number | null;
  points: number;
  notes: string[];
  footer: ReactNode;
  ready: boolean;
  last: boolean;
  onNext(): void;
}) {
  const bad = file.suspects[file.culprit]!;
  const right = pick === file.culprit;
  const lie = file.clues.find((c) => c.lie);
  const info = [
    ...notes,
    lie && `🤥 ${t.lie(t.clue(lie))}`,
    file.changed.length > 0 &&
      `🥸 ${t.changed(file.changed.map((k) => (bad[k] === 'yes' ? t.puton : t.tookoff)[k]!))}`,
  ].filter((x): x is string => !!x);
  return (
    <div className={`wd-over done ${right ? 'right' : 'wrong'} shake`}>
      <div className="wd-flash" />
      <div className="wd-big">{title}</div>
      {right ? (
        <>
          <div className="wd-ring" />
          <div className="wd-mug">
            <Face s={bad} mood="cry" />
            <div className="wd-bars">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="wd-pair" style={{ marginTop: 18 }}>
          {pick !== null && (
            <figure>
              <div className="wd-say">{t.notMe}</div>
              <div className="wd-mug">
                <Face s={file.suspects[pick]!} mood="cry" />
              </div>
              <figcaption>#{pick + 1}</figcaption>
            </figure>
          )}
          <figure className="wd-laugh">
            <div className="wd-say">{t.haha}</div>
            <div className="wd-mug">
              <Face s={bad} mood="laugh" />
            </div>
            <figcaption>{t.real(file.culprit + 1)}</figcaption>
          </figure>
        </div>
      )}
      <div className="wd-pts">+{points}</div>
      <div className="wd-info">
        {info.map((x, i) => (
          <span key={x} style={{ animationDelay: `${800 + i * 120}ms` }}>
            {x}
          </span>
        ))}
        {footer}
      </div>
      <div className="wd-acts">
        <button type="button" className="wd-btn ok" disabled={!ready} onClick={onNext}>
          {last ? `🏆 ${t.finish}` : `📁 ${t.next}`}
        </button>
      </div>
      {right ? (
        <Confetti />
      ) : (
        <div className="wd-run">
          💨<span>🏃</span>
        </div>
      )}
    </div>
  );
}

function Confetti() {
  return (
    <div className="wd-paper">
      {Array.from({ length: 44 }, (_, i) => {
        const a = (i / 44) * Math.PI * 2;
        const d = 80 + ((i * 47) % 150);
        return (
          <i
            key={i}
            style={
              {
                '--dx': `${Math.cos(a) * d}px`,
                '--dy': `${Math.sin(a) * d - 90}px`,
                '--r': `${(i % 2 ? 1 : -1) * (300 + i * 20)}deg`,
                background: PAPER[i % PAPER.length],
                animationDelay: `${550 + (i % 6) * 40}ms`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
