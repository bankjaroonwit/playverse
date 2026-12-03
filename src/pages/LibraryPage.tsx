import { useState } from 'react';
import { registry } from '@/app/registry';
import { CATEGORIES, type Category } from '@/core/game/contract';
import { useI18n } from '@/core/i18n';
import { GameCard } from '@/features/library/GameCard';
import { CATEGORY_STYLE, Chip } from '@/ui';
import { PageHeader } from './PageHeader';

export default function LibraryPage() {
  const { t } = useI18n();
  const [category, setCategory] = useState<Category | 'all'>('all');
  const games = registry.list().filter((g) => category === 'all' || g.category === category);

  return (
    <div>
      <PageHeader title={t.library.title} />
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={category === 'all'} onClick={() => setCategory('all')}>
          {t.library.all}
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
            {CATEGORY_STYLE[c].emoji} {t.category[c]}
          </Chip>
        ))}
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
