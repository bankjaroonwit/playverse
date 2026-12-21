import { registry } from '@/app/registry';
import { dailyRepo, highScoresRepo, historyRepo, tournamentsRepo } from '@/core/storage';
import { useAdmin } from '@/stores/admin';
import type { ProgressData } from './achievements';

/** Everything achievements are computed from, read from local storage. */
export async function loadProgress(): Promise<ProgressData> {
  const games = registry.list().filter((g) => !g.dev);
  const [history, tournaments, daily, highScores] = await Promise.all([
    historyRepo.all(),
    tournamentsRepo.all(),
    dailyRepo.all(),
    Promise.all(games.map((g) => highScoresRepo.get(g.id))).then((t) => t.filter((x) => !!x)),
  ]);
  return {
    history,
    tournaments,
    daily,
    highScores,
    categories: Object.fromEntries(games.map((g) => [g.id, g.category])),
    admin: useAdmin.getState().grants,
  };
}
