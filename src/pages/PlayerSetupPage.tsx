import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { registry } from '@/app/registry';
import { playerRange } from '@/core/game/registry';
import { useI18n } from '@/core/i18n';
import { getOrientation } from '@/core/orientation';
import { canAddPlayer, colorById, NAME_MAX_LENGTH, type RosterPlayer } from '@/core/players';
import { fitsPlayerCount } from '@/core/session';
import { AvatarPicker, ColorPicker } from '@/features/players/pickers';
import { ProfileEditor } from '@/features/players/ProfileEditor';
import { useRosterPlayers } from '@/features/players/useRosterPlayers';
import { pickQuickGame, quickSession } from '@/features/quickplay/quickStart';
import { usePlayers } from '@/stores/players';
import { useSession } from '@/stores/session';
import { Avatar, Button, Card, Chip, Icon, IconButton, Shape, Sheet } from '@/ui';
import { PageHeader } from './PageHeader';

/**
 * Player Setup (docs/UX_SPECIFICATION.md §2): build the roster for a game (/setup/:id),
 * for Quick Play (/setup?quick=1) or on its own (/setup).
 */
export default function PlayerSetupPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const quick = params.get('quick') === '1';
  const game = id ? registry.get(id) : undefined;
  const navigate = useNavigate();
  const { t, l } = useI18n();
  const players = useRosterPlayers();
  const { profiles, roster, addGuest, addProfileToRoster } = usePlayers();
  const choices = useSession((s) => s.choices);
  const startSession = useSession((s) => s.start);
  const [editing, setEditing] = useState<RosterPlayer | null>(null);
  const [creating, setCreating] = useState(false);

  const available = profiles.filter((p) => !roster.some((e) => e.kind === 'profile' && e.profileId === p.id));
  const full = !canAddPlayer(roster);
  const fits = game ? fitsPlayerCount(game, players.length) : players.length > 0;
  const range = game ? playerRange(game) : null;

  const next = () => {
    if (game) return navigate(`/configure/${game.id}`);
    if (quick) {
      const pick = pickQuickGame(registry.list(), players.length, getOrientation());
      const session = pick && quickSession(pick, players, choices[pick.id]);
      if (pick && session) {
        startSession(session);
        return navigate(`/play/${pick.id}`, { replace: true });
      }
      return navigate('/library');
    }
    navigate(-1);
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t.setup.title} back />
      {game && (
        <p className="-mt-2 text-ink-soft">
          {game.emoji} {l(game.name)} · {t.setup.gameNeeds(t.common.players(range![0], range![1]))}
        </p>
      )}

      {players.length === 0 ? (
        <Card className="border-dashed bg-surface-2 text-center text-ink-soft shadow-none">
          {t.setup.empty}
        </Card>
      ) : (
        <ol className="flex flex-col gap-2">
          {players.map((p, i) => (
            <RosterRow
              key={p.key}
              player={p}
              first={i === 0}
              last={i === players.length - 1}
              onEdit={() => setEditing(p)}
            />
          ))}
        </ol>
      )}

      <Button
        variant="secondary"
        size="lg"
        icon="users"
        disabled={full}
        onClick={() => addGuest(t.player.defaultName(roster.length + 1))}
      >
        {full ? t.setup.max : t.setup.addGuest}
      </Button>

      <section>
        <h2 className="mb-2 text-lg">{t.setup.savedProfiles}</h2>
        <div className="flex flex-wrap gap-2">
          {available.map((p) => (
            <Chip key={p.id} disabled={full} onClick={() => addProfileToRoster(p.id)} className="pl-1">
              <Avatar id={p.avatarId} color={colorById(p.colorId).hex} size={28} />
              {p.name}
            </Chip>
          ))}
          <Chip onClick={() => setCreating(true)}>+ {t.setup.newProfile}</Chip>
        </div>
      </section>

      <div className="sticky bottom-24 mt-2 flex items-center gap-3 rounded-card border-2 border-ink bg-surface p-3 shadow-pop">
        <span className="flex-1 font-display text-lg">{t.setup.count(players.length)}</span>
        <Button size="lg" disabled={!fits} onClick={next}>
          {game || quick ? t.setup.next : t.setup.done}
          <Icon name="back" className="rotate-180" />
        </Button>
      </div>

      {editing && <GuestEditor player={editing} onClose={() => setEditing(null)} />}
      <ProfileEditor
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(p) => addProfileToRoster(p.id)}
      />
    </div>
  );
}

function RosterRow({
  player,
  first,
  last,
  onEdit,
}: {
  player: RosterPlayer;
  first: boolean;
  last: boolean;
  onEdit: () => void;
}) {
  const { t } = useI18n();
  const { moveInRoster, removeFromRoster } = usePlayers();
  return (
    <li className="flex items-center gap-2 rounded-2xl border-2 border-ink bg-surface p-2">
      <button
        type="button"
        onClick={onEdit}
        aria-label={t.setup.changeAvatar}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <Avatar id={player.avatarId} color={player.color.hex} size={44} />
        <span className="min-w-0">
          <span className="block truncate font-display text-lg">{player.name}</span>
          <span className="flex items-center gap-1 text-xs text-ink-soft">
            <Shape shape={player.color.shape} color={player.color.hex} size={12} />
            {player.kind === 'guest' ? t.setup.guest : '★'}
          </span>
        </span>
      </button>
      <IconButton
        icon="back"
        className="rotate-90"
        label={t.setup.moveUp}
        disabled={first}
        onClick={() => moveInRoster(player.key, -1)}
      />
      <IconButton
        icon="back"
        className="-rotate-90"
        label={t.setup.moveDown}
        disabled={last}
        onClick={() => moveInRoster(player.key, 1)}
      />
      <IconButton icon="exit" label={t.setup.remove} onClick={() => removeFromRoster(player.key)} />
    </li>
  );
}

/** Edit a roster entry: colour for everyone, name and avatar for guests. */
function GuestEditor({ player, onClose }: { player: RosterPlayer; onClose: () => void }) {
  const { t } = useI18n();
  const { roster, updateGuest, setColor } = usePlayers();
  const entry = roster.find((e) => e.key === player.key);
  if (!entry) return null;
  const color = colorById(entry.colorId);
  const name = entry.kind === 'guest' ? entry.name : player.name;
  const avatarId = entry.kind === 'guest' ? entry.avatarId : player.avatarId;
  return (
    <Sheet open onClose={onClose} className="max-h-[90dvh] max-w-md overflow-y-auto">
      <div className="flex items-center gap-3">
        <Avatar id={avatarId} color={color.hex} size={64} />
        {entry.kind === 'guest' ? (
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm text-ink-soft">{t.setup.nameLabel}</span>
            <input
              defaultValue={name}
              maxLength={NAME_MAX_LENGTH}
              onBlur={(e) => updateGuest(entry.key, { name: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              className="min-h-11 rounded-2xl border-2 border-ink bg-surface px-3 text-lg outline-none focus:border-sky"
            />
          </label>
        ) : (
          <span className="font-display text-2xl">{name}</span>
        )}
      </div>
      <h3 className="mt-5 mb-2 text-base">{t.setup.changeColor}</h3>
      <ColorPicker
        value={entry.colorId}
        taken={roster.filter((e) => e.key !== entry.key).map((e) => e.colorId)}
        onChange={(c) => setColor(entry.key, c)}
      />
      {entry.kind === 'guest' && (
        <>
          <h3 className="mt-5 mb-2 text-base">{t.setup.changeAvatar}</h3>
          <AvatarPicker
            value={avatarId}
            color={color.hex}
            onChange={(a) => updateGuest(entry.key, { avatarId: a })}
          />
        </>
      )}
      <Button block className="mt-6" onClick={onClose}>
        {t.setup.done}
      </Button>
    </Sheet>
  );
}
