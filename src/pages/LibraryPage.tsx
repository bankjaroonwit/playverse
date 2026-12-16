import { useSearchParams } from 'react-router';
import { registry } from '@/app/registry';
import { CATEGORIES, type Category } from '@/core/game/contract';
import { useI18n } from '@/core/i18n';
import { useGamePlayStats } from '@/features/history/useHistory';
import { PLAYER_CHIPS, SORTS, browse, type Sort } from '@/features/library/browse';
import { GameCard } from '@/features/library/GameCard';
import { useRosterPlayers } from '@/features/players/useRosterPlayers';
import { useSettings } from '@/stores/settings';
import { CATEGORY_STYLE, Chip, Icon, cx } from '@/ui';
import { PageHeader } from './PageHeader';

/**
 * Game Library. Everything lives in the URL so Back keeps the view:
 * ?q= search, ?cat= category, ?p= player count (?fit=1 = the current group), ?fav=1, ?sort=.
 */
export default function LibraryPage() {
  const { t, l, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const roster = useRosterPlayers();
  const favorites = useSettings((s) => s.favorites);
  const stats = useGamePlayStats();

  const text = params.get('q') ?? '';
  const cat = params.get('cat');
  const category: Category | 'all' = CATEGORIES.includes(cat as Category) ? (cat as Category) : 'all';
  const rawP = Number(params.get('p'));
  const players: number | null =
    params.get('fit') === '1' && roster.length > 0
      ? Math.min(roster.length, 6)
      : PLAYER_CHIPS.includes(rawP as (typeof PLAYER_CHIPS)[number])
        ? rawP
        : null;
  const favoritesOnly = params.get('fav') === '1';
  const sortParam = params.get('sort') as Sort | null;
  const sort: Sort = sortParam && SORTS.includes(sortParam) ? sortParam : 'picked';
  const group = roster.length > 0 ? Math.min(roster.length, 6) : null;

  const update = (patch: {
    q?: string;
    cat?: Category | 'all';
    p?: number | null;
    fav?: boolean;
    sort?: Sort;
  }) => {
    const next = new URLSearchParams(params);
    const set = (key: string, value: string | null) => (value ? next.set(key, value) : next.delete(key));
    next.delete('fit');
    if ('q' in patch) set('q', patch.q?.trim() ? (patch.q ?? '') : null);
    const c = patch.cat ?? category;
    set('cat', c === 'all' ? null : c);
    const p = 'p' in patch ? patch.p : players;
    set('p', p ? String(p) : null);
    set('fav', (patch.fav ?? favoritesOnly) ? '1' : null);
    const s = patch.sort ?? sort;
    set('sort', s === 'picked' ? null : s);
    setParams(next, { replace: true });
  };

  const all = registry.list();
  const games = browse(
    all,
    { text, category, players, favoritesOnly, sort },
    { favorites, stats, name: (g) => l(g.name), locale },
  );
  const filtered = !!text || category !== 'all' || players !== null || favoritesOnly;

  return (
    <div>
      <PageHeader title={t.library.title} />

      <div className="mb-3 flex gap-2">
        <label className="relative flex min-w-0 flex-1 items-center">
          <Icon name="search" size={20} className="pointer-events-none absolute left-3.5 text-ink-soft" />
          <input
            type="search"
            value={text}
            placeholder={t.library.search}
            aria-label={t.library.search}
            enterKeyHint="search"
            onChange={(e) => update({ q: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            className="min-h-11 w-full rounded-pill border-2 border-line bg-surface pr-10 pl-11 text-base outline-none placeholder:text-ink-soft/70 focus:border-sky [&::-webkit-search-cancel-button]:hidden"
          />
          {text && (
            <button
              type="button"
              aria-label={t.library.clearSearch}
              onClick={() => update({ q: '' })}
              className="absolute right-2 grid size-8 place-items-center rounded-full text-ink-soft active:scale-90"
            >
              <Icon name="close" size={18} />
            </button>
          )}
        </label>
        <select
          value={sort}
          aria-label={t.library.sortLabel}
          onChange={(e) => update({ sort: e.target.value as Sort })}
          className="min-h-11 shrink-0 rounded-pill border-2 border-line bg-surface px-3 text-sm font-medium outline-none focus:border-sky"
        >
          {SORTS.map((s) => (
            <option key={s} value={s}>
              ↕ {t.library.sort[s]}
            </option>
          ))}
        </select>
      </div>

      <div className="scrollbar-none -mx-4 mb-2 flex gap-2 overflow-x-auto px-4">
        <Chip active={category === 'all'} onClick={() => update({ cat: 'all' })}>
          {t.library.all}
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c} active={category === c} onClick={() => update({ cat: c })}>
            {CATEGORY_STYLE[c].emoji} {t.category[c]}
          </Chip>
        ))}
      </div>

      <div className="scrollbar-none -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
        <Chip
          active={favoritesOnly}
          onClick={() => update({ fav: !favoritesOnly })}
          className={cx(favoritesOnly && 'border-[#f43f5e] bg-[#f43f5e]')}
        >
          <Icon name="heart" size={16} fill={favoritesOnly ? 'currentColor' : 'none'} />
          {t.library.favorites(favorites.length)}
        </Chip>
        <span className="w-px shrink-0 bg-line" aria-hidden="true" />
        <Chip active={players === null} onClick={() => update({ p: null })}>
          <Icon name="users" size={16} /> {t.library.anyPlayers}
        </Chip>
        {PLAYER_CHIPS.map((n) => (
          <Chip key={n} active={players === n} onClick={() => update({ p: players === n ? null : n })}>
            {t.library.players(n)}
            {group === n && (
              <span
                className={cx(
                  'rounded-pill px-1.5 text-[0.7rem]',
                  players === n ? 'bg-white/20' : 'bg-sun/50',
                )}
              >
                {t.library.yourGroup}
              </span>
            )}
          </Chip>
        ))}
      </div>

      <div className="mb-3 flex items-center justify-between gap-2 text-sm text-ink-soft">
        <span>{t.library.count(games.length)}</span>
        {filtered && (
          <button
            type="button"
            className="font-medium text-pop-ink"
            onClick={() => setParams(sort === 'picked' ? {} : { sort }, { replace: true })}
          >
            {t.library.clearFilters}
          </button>
        )}
      </div>

      {games.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center text-ink-soft">
          <span className="text-5xl">{favoritesOnly && !favorites.length ? '💔' : '🔍'}</span>
          <p>
            {favoritesOnly && !favorites.length
              ? t.library.noFavorites
              : text
                ? t.library.noMatch(text)
                : t.library.empty}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {games.map((g, i) => (
            <div
              key={g.id}
              className="flex animate-pop-in flex-col *:flex-1"
              style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
            >
              <GameCard game={g} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
