import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { registry } from '@/app/registry';
import { MODES, type GameManifest, type Mode } from '@/core/game/contract';
import { useI18n } from '@/core/i18n';
import { createRng, randomSeed } from '@/core/services';
import { buildSession, defaultMode, resolveSettings } from '@/core/session';
import { useRosterPlayers } from '@/features/players/useRosterPlayers';
import { usePlayers } from '@/stores/players';
import { useSession } from '@/stores/session';
import { Avatar, Button, ButtonLink, Card, Chip, Icon, cx } from '@/ui';
import { PageHeader } from './PageHeader';

/**
 * Game Configuration: choose who plays, the mode and options. Only combinations the
 * game declares in its manifest can be started (docs/GAME_CONTRACT.md §1).
 */
export default function GameConfigPage() {
  const { id = '' } = useParams();
  const game = registry.get(id);
  const loaded = usePlayers((s) => s.profilesLoaded);
  if (!game) return <Navigate to="/library" replace />;
  // Wait for saved profiles so the roster (and the default selection) is complete.
  if (!loaded) return null;
  return <Config game={game} />;
}

function Config({ game }: { game: GameManifest }) {
  const { t, l } = useI18n();
  const navigate = useNavigate();
  const roster = useRosterPlayers();
  const saved = useSession((s) => s.choices[game.id]);
  const startSession = useSession((s) => s.start);

  const maxForGame = Math.max(...Object.values(game.modes).map((m) => m.maxPlayers));
  const minForGame = Math.min(...Object.values(game.modes).map((m) => m.minPlayers));
  const [selected, setSelected] = useState<string[]>(() => roster.slice(0, maxForGame).map((p) => p.key));
  const players = roster.filter((p) => selected.includes(p.key));

  const initialMode = saved?.mode && game.modes[saved.mode] ? saved.mode : null;
  const [modeChoice, setModeChoice] = useState<Mode | null>(initialMode);
  const [settings, setSettings] = useState(() => resolveSettings(game, saved?.settings));
  const [modifiers, setModifiers] = useState<string[]>(saved?.modifiers ?? []);

  // Fall back to a valid mode whenever the player selection changes.
  const mode = useMemo(() => {
    const fits = (m: Mode) => {
      const s = game.modes[m];
      return !!s && players.length >= s.minPlayers && players.length <= s.maxPlayers;
    };
    if (modeChoice && fits(modeChoice)) return modeChoice;
    return defaultMode(game, players.length);
  }, [game, modeChoice, players.length]);

  if (roster.length === 0) return <Navigate to={`/setup/${game.id}`} replace />;

  const start = () => {
    if (!mode) return;
    const built = buildSession({ game, players, mode, settings, modifiers });
    if (!built.ok) return;
    startSession({
      gameId: game.id,
      config: built.config,
      profileIds: Object.fromEntries(players.map((p) => [p.id, p.profileId])),
    });
    navigate(`/play/${game.id}`);
  };

  const toggle = (key: string) =>
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t.configure.title} back />
      <p className="-mt-3 font-display text-xl">
        {game.emoji} {l(game.name)}
      </p>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg">{roster.length > 1 ? t.configure.whoPlays : t.configure.players}</h2>
          <ButtonLink to={`/setup/${game.id}`} variant="ghost" className="min-h-9 px-2 text-sm">
            {t.configure.editPlayers}
          </ButtonLink>
        </div>
        <div className="flex flex-wrap gap-2">
          {roster.map((p) => {
            const on = selected.includes(p.key);
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(p.key)}
                className={cx(
                  'flex items-center gap-1.5 rounded-pill border-2 py-1 pr-3 pl-1 transition-opacity',
                  on ? 'border-ink bg-surface' : 'border-line bg-surface-2 opacity-50',
                )}
              >
                <Avatar id={p.avatarId} color={p.color.hex} size={30} />
                <span className="text-sm">{p.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-lg">{t.configure.mode}</h2>
        <div className="grid gap-2">
          {MODES.filter((m) => game.modes[m]).map((m) => {
            const s = game.modes[m]!;
            const fits = players.length >= s.minPlayers && players.length <= s.maxPlayers;
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                disabled={!fits}
                aria-pressed={active}
                onClick={() => setModeChoice(m)}
                className={cx(
                  'flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left',
                  active ? 'border-ink bg-sun shadow-pop-sm' : 'border-line bg-surface',
                  !fits && 'opacity-50',
                )}
              >
                <span className="font-display text-lg">{t.mode[m]}</span>
                <span className="text-sm text-ink-soft">
                  {fits
                    ? t.common.players(s.minPlayers, s.maxPlayers)
                    : t.configure.modeNeeds(t.common.players(s.minPlayers, s.maxPlayers))}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {(game.settings?.length ?? 0) > 0 && (
        <section>
          <h2 className="mb-2 text-lg">{t.configure.settings}</h2>
          <Card className="grid gap-4 shadow-none">
            {game.settings!.map((s) => (
              <div key={s.id}>
                <h3 className="mb-1.5 text-sm text-ink-soft">{l(s.label)}</h3>
                <div className="flex flex-wrap gap-2">
                  {s.options.map((o) => (
                    <Chip
                      key={o.value}
                      active={settings[s.id] === o.value}
                      onClick={() => setSettings((cur) => ({ ...cur, [s.id]: o.value }))}
                    >
                      {l(o.label)}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </Card>
        </section>
      )}

      {(game.modifiers?.length ?? 0) > 0 && (
        <section>
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 className="text-lg">{t.configure.modifiers}</h2>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                icon="dice"
                className="min-h-9 px-2 text-sm"
                onClick={() => {
                  const rng = createRng(randomSeed());
                  const all = rng.shuffle(game.modifiers!.map((m) => m.id));
                  setModifiers(all.slice(0, rng.int(1, Math.min(2, all.length))));
                }}
              >
                {t.configure.randomModifiers}
              </Button>
              {modifiers.length > 0 && (
                <Button variant="ghost" className="min-h-9 px-2 text-sm" onClick={() => setModifiers([])}>
                  {t.configure.clearModifiers}
                </Button>
              )}
            </div>
          </div>
          <p className="mb-2 text-sm text-ink-soft">{t.configure.modifiersHint}</p>
          <div className="grid gap-2">
            {game.modifiers!.map((m) => {
              const on = modifiers.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setModifiers((cur) => (on ? cur.filter((x) => x !== m.id) : [...cur, m.id]))}
                  className={cx(
                    'flex items-start gap-3 rounded-2xl border-2 px-3 py-2 text-left',
                    on ? 'border-ink bg-sun shadow-pop-sm' : 'border-line bg-surface',
                  )}
                >
                  <span className="mt-0.5 text-xl">{on ? '🌀' : '○'}</span>
                  <span>
                    <span className="block font-display">{l(m.name)}</span>
                    <span className="block text-sm text-ink-soft">{l(m.description)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Always reachable: the start button sticks above the bottom navigation. */}
      <div className="sticky bottom-[calc(3.625rem+max(env(safe-area-inset-bottom),0.75rem))] z-10 -mx-4 bg-canvas/95 px-4 pt-2 pb-3 backdrop-blur">
        <Button size="lg" block disabled={!mode} onClick={start}>
          <Icon name="play" />
          {mode ? t.configure.start : t.configure.modeNeeds(t.common.players(minForGame, maxForGame))}
        </Button>
      </div>
    </div>
  );
}
