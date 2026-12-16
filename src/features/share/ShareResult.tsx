import { useEffect, useRef, useState } from 'react';
import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { formatScore } from '@/core/score';
import { createHapticsService, playSound } from '@/core/services';
import { levelFor } from '@/features/achievements/progression';
import { GameArt, hasArt } from '@/features/library/GameArt';
import { coverColor } from '@/features/library/gameColors';
import type { LastResult } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { Avatar, Button, LogoMark, Sheet } from '@/ui';
import { CARD_H, CARD_W, drawResultCard, svgToImage } from './resultCard';

const haptics = createHapticsService(() => useSettings.getState().haptics);

/** Results page: "Share result" makes a picture of the result to share or save. */
export function ShareResult({ last }: { last: LastResult }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" icon="share" onClick={() => setOpen(true)} className="w-full">
        {t.results.share}
      </Button>
      {open && <ShareSheet last={last} onClose={() => setOpen(false)} />}
    </>
  );
}

type State = { kind: 'making' } | { kind: 'ready'; blob: Blob; url: string } | { kind: 'failed' };

function ShareSheet({ last, onClose }: { last: LastResult; onClose: () => void }) {
  const { t, l, locale } = useI18n();
  const art = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>({ kind: 'making' });
  const [saved, setSaved] = useState(false);
  const game = registry.get(last.gameId);
  const gameName = game ? l(game.name) : last.gameId;
  const file = `playverse-${last.gameId}.png`;

  useEffect(() => {
    let alive = true;
    let url = '';
    void (async () => {
      try {
        const root = art.current!;
        const svg = (key: string) => root.querySelector<SVGSVGElement>(`[data-k="${key}"] svg`);
        const avatars = new Map(
          await Promise.all(
            last.players.map(async (p) => [p.id, await svgToImage(svg(p.id), { w: 256, h: 256 })] as const),
          ),
        );
        const [logo, cover] = await Promise.all([
          svgToImage(svg('logo'), { w: 256, h: 256 }),
          svgToImage(svg('art'), { w: 800, h: 480 }),
        ]);
        await Promise.all(
          ['600 40px Mitr', '500 40px Kanit'].map((f) => document.fonts.load(f, 'ภาษาไทย ABC 123')),
        ).catch(() => undefined);

        const ranked = [...last.result.rankings].sort((a, b) => a.placement - b.placement);
        const byId = new Map(last.players.map((p) => [p.id, p]));
        const winners = ranked.filter((r) => r.placement === 1).map((r) => byId.get(r.playerId)!);
        const solo = ranked.length === 1;
        const score = (v: number) => formatScore(v, last.result.scoreUnit);
        const badges: string[] = [];
        if (last.highScoreRank === 0) badges.push(`🏅 ${t.results.newRecord}`);
        else if (last.highScoreRank > 0) badges.push(`🏆 ${t.results.topTen(last.highScoreRank + 1)}`);
        for (const g of last.xp ?? []) {
          const lv = levelFor(g.after).level;
          if (lv > levelFor(g.before).level) badges.push(t.results.cardLevelUp(g.name, lv));
        }
        const ctx = last.context;
        const canvas = document.createElement('canvas');
        canvas.width = CARD_W;
        canvas.height = CARD_H;
        drawResultCard(canvas.getContext('2d')!, {
          gameName,
          cover: game ? coverColor(game) : '#ffc93c',
          art: cover,
          emoji: game?.emoji ?? '🎮',
          logo,
          headline: solo
            ? t.results.soloScore(winners[0]?.name ?? '', '').replace(/\s+$/, '')
            : t.results.winner(winners.map((p) => p.name).join(' & ')),
          bigScore: solo ? score(ranked[0]!.rawScore) : undefined,
          winners: winners.map((p) => ({ avatar: avatars.get(p.id) ?? null, color: p.color.hex })),
          rows: ranked.map((r) => {
            const p = byId.get(r.playerId);
            return {
              placement: r.placement,
              name: p?.name ?? '?',
              score: score(r.rawScore),
              color: p?.color.hex ?? '#ccc',
              avatar: avatars.get(r.playerId) ?? null,
            };
          }),
          context:
            ctx?.kind === 'daily'
              ? t.results.dailyTitle
              : ctx?.kind === 'tournament'
                ? t.results.tournamentMatch(ctx.match + 1, ctx.match + 1).replace(/\/\d+$/, '')
                : undefined,
          badges: badges.slice(0, 3),
          date: new Date().toLocaleDateString(locale === 'th' ? 'th-TH' : 'en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
          footer: t.results.cardFooter(
            `${window.location.host}${import.meta.env.BASE_URL}`.replace(/\/$/, ''),
          ),
          more: t.results.cardMore,
        });
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
        if (!blob) throw new Error('toBlob failed');
        url = URL.createObjectURL(blob);
        if (alive) {
          setState({ kind: 'ready', blob, url });
          if (useSettings.getState().sound) playSound('score');
          haptics.vibrate('light');
        } else URL.revokeObjectURL(url);
      } catch (error) {
        console.error('[PLAYVERSE] share card', error);
        if (alive) setState({ kind: 'failed' });
      }
    })();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // gameName and t follow `locale`; `l` is a new function every render, so it is left out.
  }, [last, game, gameName, t, locale]);

  const pngFile = state.kind === 'ready' ? new File([state.blob], file, { type: 'image/png' }) : null;
  const canShare =
    !!pngFile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [pngFile] });

  const share = async () => {
    if (!pngFile) return;
    try {
      await navigator.share({ files: [pngFile], text: t.results.shareText(gameName) });
    } catch {
      /* cancelled by the user */
    }
  };
  const save = () => {
    if (state.kind !== 'ready') return;
    const a = document.createElement('a');
    a.href = state.url;
    a.download = file;
    a.click();
    setSaved(true);
    haptics.vibrate('success');
  };

  return (
    <Sheet open onClose={onClose} className="max-h-[92dvh] overflow-y-auto p-4">
      <h2 className="mb-3 text-center text-xl">📸 {t.results.shareTitle}</h2>
      <div className="relative mx-auto aspect-[4/5] w-full max-w-[19rem]">
        {state.kind === 'ready' ? (
          <img
            src={state.url}
            alt={t.results.shareTitle}
            className="h-full w-full rounded-2xl shadow-lift"
            style={{ animation: 'card-drop 650ms cubic-bezier(.2,.9,.3,1.2) both' }}
          />
        ) : (
          <div className="grid h-full w-full place-items-center rounded-2xl bg-surface-2 text-sm text-ink-soft">
            {state.kind === 'making' ? (
              <span className="flex flex-col items-center gap-2">
                <span className="animate-wiggle text-4xl">🎨</span>
                {t.results.making}
              </span>
            ) : (
              t.results.shareFailed
            )}
          </div>
        )}
      </div>
      <div className="mt-4 grid gap-2">
        {canShare && (
          <Button icon="share" onClick={() => void share()}>
            {t.results.shareNow}
          </Button>
        )}
        <Button variant={canShare ? 'secondary' : 'primary'} disabled={state.kind !== 'ready'} onClick={save}>
          {saved ? t.results.saved : `⬇ ${t.results.saveImage}`}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          {t.profiles.close}
        </Button>
      </div>

      {/* Art to draw on the card, rendered off screen and copied as SVG. */}
      <div ref={art} aria-hidden="true" className="pointer-events-none fixed -left-[9999px] top-0 opacity-0">
        <span data-k="logo">
          <LogoMark size={64} />
        </span>
        {game && hasArt(game.id) && (
          <span data-k="art">
            <GameArt id={game.id} emoji={game.emoji} />
          </span>
        )}
        {last.players.map((p) => (
          <span key={p.id} data-k={p.id}>
            <Avatar id={p.avatarId} color={p.color.hex} size={64} />
          </span>
        ))}
      </div>
    </Sheet>
  );
}
