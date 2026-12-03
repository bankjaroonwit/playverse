import { useMemo, useState } from 'react';
import { colorById } from '@/core/players';
import type { Profile } from '@/core/storage';
import { useI18n } from '@/core/i18n';
import { useAllHistory } from '@/features/history/useHistory';
import { ProfileEditor } from '@/features/players/ProfileEditor';
import { usePlayers } from '@/stores/players';
import { Avatar, Button, Card } from '@/ui';
import { PageHeader } from './PageHeader';

/** Player Profiles: saved players with stats from match history. */
export default function ProfilesPage() {
  const { t } = useI18n();
  const profiles = usePlayers((s) => s.profiles);
  const history = useAllHistory();
  const [editing, setEditing] = useState<Profile | null>(null);
  const [creating, setCreating] = useState(false);

  const stats = useMemo(() => {
    const out = new Map<string, { games: number; wins: number }>();
    for (const h of history ?? []) {
      for (const p of h.players) {
        if (!p.profileId) continue;
        const s = out.get(p.profileId) ?? { games: 0, wins: 0 };
        s.games += 1;
        if (h.players.length > 1 && h.result.rankings.some((r) => r.playerId === p.id && r.placement === 1))
          s.wins += 1;
        out.set(p.profileId, s);
      }
    }
    return out;
  }, [history]);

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
        <Card className="border-dashed bg-surface-2 text-center text-ink-soft shadow-none">
          {t.profiles.empty}
        </Card>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {profiles.map((p) => {
          const s = stats.get(p.id) ?? { games: 0, wins: 0 };
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setEditing(p)}
                className="flex w-full flex-col items-center gap-1 rounded-card border-2 border-ink bg-surface p-4 shadow-pop active:translate-y-[3px] active:shadow-none"
              >
                <Avatar id={p.avatarId} color={colorById(p.colorId).hex} size={72} />
                <span className="w-full truncate text-center font-display text-lg">{p.name}</span>
                <span className="text-xs text-ink-soft">
                  {t.profile.gamesPlayed(s.games)} · {t.profile.wins(s.wins)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <ProfileEditor open={creating} onClose={() => setCreating(false)} />
      <ProfileEditor open={!!editing} profile={editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  );
}
