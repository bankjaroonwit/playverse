import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useI18n } from '@/core/i18n';
import { useSettings } from '@/stores/settings';
import { Button, IconButton, PLAYER_COLORS } from '@/ui';

/**
 * Device capability detection (docs/LOCAL_MULTIPLAYER.md §3): count how many touches
 * this phone really tracks at once. The result caps same-screen options.
 */
export default function TouchTestPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const save = useSettings((s) => s.setMeasuredTouchPoints);
  const surface = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<Map<number, { x: number; y: number; slot: number }>>(new Map());
  const [max, setMax] = useState(0);

  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    const active = new Map<number, { x: number; y: number; slot: number }>();
    let next = 0;
    const update = () => {
      setPoints(new Map(active));
      setMax((m) => Math.max(m, active.size));
    };
    const pos = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e: PointerEvent) => {
      e.preventDefault();
      active.set(e.pointerId, { ...pos(e), slot: next++ });
      update();
    };
    const move = (e: PointerEvent) => {
      const cur = active.get(e.pointerId);
      if (!cur) return;
      active.set(e.pointerId, { ...pos(e), slot: cur.slot });
      update();
    };
    const up = (e: PointerEvent) => {
      active.delete(e.pointerId);
      if (active.size === 0) next = 0;
      update();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, []);

  return (
    <div className="fixed inset-0 flex flex-col bg-canvas">
      <header className="pt-safe px-safe flex items-center gap-3 pb-2">
        <IconButton icon="back" label={t.common.back} onClick={() => navigate(-1)} />
        <h1 className="flex-1 text-xl">{t.touch.title}</h1>
      </header>
      <div
        ref={surface}
        className="play-surface relative mx-4 flex-1 overflow-hidden rounded-card border-2 border-ink bg-surface"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="font-display text-7xl tabular-nums">{points.size}</p>
          <p className="text-ink-soft">{t.touch.hint}</p>
        </div>
        {[...points].map(([id, p]) => {
          const c = PLAYER_COLORS[p.slot % PLAYER_COLORS.length]!;
          return (
            <span
              key={id}
              className="pointer-events-none absolute size-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-ink"
              style={{ left: p.x, top: p.y, backgroundColor: c.hex }}
            />
          );
        })}
      </div>
      <footer className="px-safe pb-safe flex items-center gap-3 pt-3">
        <span className="flex-1 font-display text-lg">{t.touch.max(max)}</span>
        <Button variant="secondary" onClick={() => setMax(points.size)}>
          {t.touch.reset}
        </Button>
        <Button
          disabled={max === 0}
          onClick={() => {
            save(max);
            navigate(-1);
          }}
        >
          {t.touch.save}
        </Button>
      </footer>
    </div>
  );
}
