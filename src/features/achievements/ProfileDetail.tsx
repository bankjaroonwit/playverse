import { useId, useState } from 'react';
import { registry } from '@/app/registry';
import { useI18n } from '@/core/i18n';
import { colorById } from '@/core/players';
import type { Profile } from '@/core/storage';
import { Avatar, Button, Sheet, cx } from '@/ui';
import { ACHIEVEMENTS, profileStats, unlockedAchievements, type ProgressData } from './achievements';

/** Player Profiles detail (docs/UX_SPECIFICATION.md §2 #9): stats, achievements, high scores, history. */
export function ProfileDetail({
  profile,
  data,
  onEdit,
  onClose,
}: {
  profile: Profile | null;
  data: ProgressData | null;
  onEdit: (p: Profile) => void;
  onClose: () => void;
}) {
  const { t, l } = useI18n();
  const titleId = useId();
  const [picked, setPicked] = useState<string | null>(null);
  if (!profile || !data) return null;
  const s = profileStats(profile.id, data);
  const got = new Set(unlockedAchievements(profile.id, data));
  const ranks = data.highScores
    .map((table) => ({
      gameId: table.gameId,
      rank: table.entries.findIndex((e) => e.profileId === profile.id),
    }))
    .filter((r) => r.rank >= 0)
    .sort((a, b) => a.rank - b.rank);
  const recent = data.history
    .filter((h) => h.players.some((p) => p.profileId === profile.id))
    .sort((a, b) => b.playedAt - a.playedAt)
    .slice(0, 8);

  return (
    <Sheet open onClose={onClose} labelledBy={titleId} className="max-h-[88dvh] overflow-y-auto">
      <div className="flex items-center gap-3">
        <Avatar id={profile.avatarId} color={colorById(profile.colorId).hex} size={64} />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="truncate text-2xl">
            {profile.name}
          </h2>
          <p className="text-sm text-ink-soft">
            {t.profile.gamesPlayed(s.games)} · {t.profile.wins(s.wins)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-soft">
        <span>{t.profiles.tournamentsWon(s.tournamentsWon)}</span>
        <span>{t.profiles.dailyDays(s.dailyDays)}</span>
      </div>

      <h3 className="mt-4 mb-2 text-lg">{t.profiles.achievements(got.size, ACHIEVEMENTS.length)}</h3>
      <ul className="grid grid-cols-4 gap-2">
        {ACHIEVEMENTS.map((a) => {
          const on = got.has(a.id);
          return (
            <li key={a.id}>
              <button
                type="button"
                aria-pressed={picked === a.id}
                onClick={() => setPicked(picked === a.id ? null : a.id)}
                className={cx(
                  'flex w-full flex-col items-center gap-0.5 rounded-xl border-2 p-1.5 text-center',
                  on ? 'border-pop bg-pop/10' : 'border-line bg-surface-2',
                  picked === a.id && 'ring-2 ring-pop',
                )}
              >
                <span className={cx('text-2xl', !on && 'opacity-40 grayscale')}>{a.emoji}</span>
                <span className={cx('text-[10px] leading-tight', !on && 'text-ink-soft')}>{l(a.name)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {picked && (
        <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
          {ACHIEVEMENTS.find((a) => a.id === picked)?.emoji}{' '}
          <b>{l(ACHIEVEMENTS.find((a) => a.id === picked)!.name)}</b> —{' '}
          {l(ACHIEVEMENTS.find((a) => a.id === picked)!.description)}
          {got.has(picked) ? ' ✅' : ''}
        </p>
      )}

      <h3 className="mt-4 mb-2 text-lg">{t.profiles.highScores}</h3>
      {ranks.length === 0 && <p className="text-sm text-ink-soft">{t.profiles.noHighScores}</p>}
      <ul className="flex flex-col gap-1 text-sm">
        {ranks.slice(0, 6).map((r) => {
          const g = registry.get(r.gameId);
          return (
            <li key={r.gameId}>
              {g?.emoji} {t.profiles.rankIn(r.rank + 1, g ? l(g.name) : r.gameId)}
            </li>
          );
        })}
      </ul>

      <h3 className="mt-4 mb-2 text-lg">{t.profiles.history}</h3>
      {recent.length === 0 && <p className="text-sm text-ink-soft">{t.profiles.noHistory}</p>}
      <ul className="flex flex-col gap-1 text-sm">
        {recent.map((h) => {
          const g = registry.get(h.gameId);
          const me = h.players.find((p) => p.profileId === profile.id)!;
          const place = h.result.rankings.find((r) => r.playerId === me.id)?.placement;
          return (
            <li key={h.id} className="flex items-center gap-2">
              <span>{g?.emoji ?? '🎮'}</span>
              <span className="flex-1 truncate">{g ? l(g.name) : h.gameId}</span>
              {h.players.length > 1 && place !== undefined && (
                <span className="font-display">{t.results.place(place)}</span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => onEdit(profile)}>
          {t.profile.edit}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          {t.profiles.close}
        </Button>
      </div>
    </Sheet>
  );
}
