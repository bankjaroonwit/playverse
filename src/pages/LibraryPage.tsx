import { useSearchParams } from 'react-router';
import { registry } from '@/app/registry';
import { CATEGORIES, type Category } from '@/core/game/contract';
import { useI18n } from '@/core/i18n';
import { fitsPlayerCount } from '@/core/session';
import { GameCard } from '@/features/library/GameCard';
import { useRosterPlayers } from '@/features/players/useRosterPlayers';
import { CATEGORY_STYLE, Chip } from '@/ui';
import { PageHeader } from './PageHeader';

/** Game Library: filter by category (?cat=) and by what the current group can play (?fit=1). */
export default function LibraryPage() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const roster = useRosterPlayers();
  const cat = params.get('cat');
  const category: Category | 'all' = CATEGORIES.includes(cat as Category) ? (cat as Category) : 'all';
  const fit = params.get('fit') === '1' && roster.length > 0;

  const update = (patch: { cat?: Category | 'all'; fit?: boolean }) => {
    const next = new URLSearchParams(params);
    const c = patch.cat ?? category;
    const f = patch.fit ?? fit;
    if (c === 'all') next.delete('cat');
    else next.set('cat', c);
    if (f) next.set('fit', '1');
    else next.delete('fit');
    setParams(next, { replace: true });
  };

  const games = registry
    .list()
    .filter((g) => category === 'all' || g.category === category)
    .filter((g) => !fit || fitsPlayerCount(g, roster.length));

  return (
    <div>
      <PageHeader title={t.library.title} />
      <div className="scrollbar-none -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
        <Chip active={category === 'all'} onClick={() => update({ cat: 'all' })}>
          {t.library.all}
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c} active={category === c} onClick={() => update({ cat: c })}>
            {CATEGORY_STYLE[c].emoji} {t.category[c]}
          </Chip>
        ))}
      </div>
      <div className="mb-4 flex items-center justify-between gap-2">
        {roster.length > 0 ? (
          <Chip active={fit} onClick={() => update({ fit: !fit })}>
            👥 {t.library.fitsGroup(roster.length)}
          </Chip>
        ) : (
          <span />
        )}
        <span className="text-sm text-ink-soft">{t.library.count(games.length)}</span>
      </div>
      {games.length === 0 ? (
        <p className="py-10 text-center text-ink-soft">{t.library.empty}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {games.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      )}
    </div>
  );
}
