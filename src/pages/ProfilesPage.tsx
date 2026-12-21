import { useEffect, useMemo, useState } from 'react';
import { colorById } from '@/core/players';
import type { Profile } from '@/core/storage';
import { useI18n } from '@/core/i18n';
import { overallPoints, profileStats, type ProgressData } from '@/features/achievements/achievements';
import { LevelBadge, XpBar } from '@/features/achievements/LevelBadge';
import { ProfileDetail } from '@/features/achievements/ProfileDetail';
import { loadProgress } from '@/features/achievements/progress';
import { ProfileEditor } from '@/features/players/ProfileEditor';
import { useAdmin } from '@/stores/admin';
import { usePlayers } from '@/stores/players';
import { Avatar, Button, Card, cx } from '@/ui';
import { PageHeader } from './PageHeader';

/** Player Profiles: saved players with stats from match history. */
export default function ProfilesPage() {
  const { t } = useI18n();
  const profiles = usePlayers((s) => s.profiles);
  // Recompute when the admin console grants XP or achievements.
  const grants = useAdmin((s) => s.grants);
  const [data, setData] = useState<ProgressData | null>(null);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [viewing, setViewing] = useState<Profile | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadProgress()
      .then((d) => alive && setData(d))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [profiles, grants]);

  const stats = useMemo(
    () =>
      new Map(profiles.map((p) => [p.id, data ? profileStats(p.id, data) : { games: 0, wins: 0, xp: 0 }])),
    [profiles, data],
  );
  const overall = useMemo(() => {
    const pts = overallPoints(data?.history ?? []);
    return profiles
      .filter((p) => pts.has(p.id))
      .map((p) => ({ profile: p, points: pts.get(p.id)! }))
      .sort((a, b) => b.points - a.points);
  }, [profiles, data]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t.profiles.title}
        action={
          <Button icon="user" onClick={() => setCreating(true)}>
            {t.profile.create}
          </Button>
        }
      />
      {profiles.length === 0 && (
        <Card className="border-2 border-dashed border-line bg-surface-2 text-center text-ink-soft shadow-none">
          {t.profiles.empty}
        </Card>
      )}
      {overall.length > 0 && (
        <section>
          <h2 className="text-xl">{t.profiles.overall}</h2>
          <p className="mb-2 text-sm text-ink-soft">{t.profiles.overallHint}</p>
          <ol className="flex flex-col gap-1.5">
            {overall.map(({ profile: p, points }, i) => (
              <li
                key={p.id}
                className={cx(
                  'flex items-center gap-3 rounded-2xl px-3 py-1.5 shadow-pop-sm',
                  i === 0 ? 'bg-sun' : 'bg-surface',
                )}
              >
                <span className="w-6 font-display text-ink-soft">{i + 1}</span>
                <Avatar id={p.avatarId} color={colorById(p.colorId).hex} size={30} />
                <span className="flex-1 truncate">{p.name}</span>
                <span className="font-display tabular-nums">{t.tournament.points(points)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {profiles.map((p) => {
          const s = stats.get(p.id) ?? { games: 0, wins: 0, xp: 0 };
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setViewing(p)}
                className="flex w-full flex-col items-center gap-1 rounded-card bg-surface p-4 shadow-pop transition-transform active:scale-[0.97]"
              >
                <span className="relative">
                  <Avatar id={p.avatarId} color={colorById(p.colorId).hex} size={72} />
                  <LevelBadge
                    xp={s.xp}
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 shadow-pop-sm"
                  />
                </span>
                <span className="mt-1 w-full truncate text-center font-display text-lg">{p.name}</span>
                <XpBar xp={s.xp} thin className="w-full" />
                <span className="text-xs text-ink-soft">
                  {t.profile.gamesPlayed(s.games)} · {t.profile.wins(s.wins)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <ProfileDetail
        profile={viewing}
        data={data}
        onClose={() => setViewing(null)}
        onEdit={(p) => {
          setViewing(null);
          setEditing(p);
        }}
      />
      <ProfileEditor open={creating} onClose={() => setCreating(false)} />
      <ProfileEditor open={!!editing} profile={editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  );
}
